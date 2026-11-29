# Review 6103355076 on #19

- Reviewed commit: `2e346d1b930bbf7431948712ea34a0912c3ec461`
- Submitted: 2026-11-29T14:43:16Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/19#pullrequestreview-6103355076

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `2e346d1` (the head did not move while I worked).

## Summary

The authorization side holds up. Every policy allows and denies what §6.3 says it should. The boot check catches an unannotated route on any HTTP method, at controller or method level, including the two health routes. The matrix fails on a leaky route or a missing row. The production entry point ignores `x-test-actor`. I found no Blockers.

The weak spots are in the rate limiter and in the tests:
- An IPv6 client gets around every per-IP limit.
- The limiter's key map has no bound, and above 10,000 keys every request scans the whole map.
- Five of my mutations went unnoticed by every test, including "a parameter without a schema passes", "unknown errors return their raw message" and every limit value except sign-in's.
- Malformed JSON returns the V8 parser message.

## Reproduced

I worked in a fresh clone of `2e346d1` with `npm ci`. Postgres ran under its own compose project (`qa-pr19-review`) on `127.0.0.1:55419`, and I removed the container and volume afterwards.

- `npm run lint`, `typecheck`, `test` (API: 22 unit tests) and `build` all pass. `test:int` passes 37 tests, including the matrix. Unit and int together are 59 tests. CI at this head is green on all 7 jobs.
- Live, part 1 (`npm run db:reset`, `test/fixtures/main.ts`, `TRUSTED_PROXY_IPS=127.0.0.1`): requests 1–10 from `198.51.100.1` return 200. The 11th returns `429` with `Content-Type: application/problem+json; charset=utf-8`, `Retry-After: 60` and `code: RATE_LIMITED`. The next request, from `198.51.100.2`, returns 200. **Pass.**
- Live, part 2 (`db:reset`, empty list, alternating `.1` and `.2`): requests 1–10 return 200 and the 11th returns 429. **Pass.**

## What I expected (written from the design before reading the code) and what the code does

| Area | Expected from §6.1 / §6.3 | Observed |
|---|---|---|
| Unknown key, wrong type, nested unknown key, `__proto__` | 400 `VALIDATION_FAILED` with `errors[{path,code}]` | Matches (`a.c` / `unrecognized_keys`, `__proto__` rejected) |
| Malformed JSON | 400, closed code, no internals | 400 `BAD_REQUEST`, but `detail` is the V8 message (SF4) |
| Unknown route | 404 problem+json | `NOT_FOUND`, detail `Cannot GET /api/v1/nope` |
| Prisma error (missing table, bad create) and a thrown `Error('password=… db.internal')` or string | 500 `INTERNAL`, no internals | Matches: generic detail, no stack or SQL in the body, logged with `traceId` |
| Oversized body | 413 | `PAYLOAD_TOO_LARGE` |
| `public` / `authenticated` / `owner` / `admin` / `admin({real})` | anon 401; customer on admin 403; another user's resource 404; sandbox admin on a real-only route 403 `DEMO_READ_ONLY` | Matches (matrix, plus my probes) |
| Client key | trusted peer with header → header; trusted peer without header → shared strictest bucket; untrusted peer → peer; empty list → peer; `X-Forwarded-For` never trusted | Matches, see the client IP section |
| Limits | sign-in 10/min, sandbox creation 5/h, writes 60/min per user | Values match; only sign-in is tested (SF3) |

## Blockers

None.

## Should fix

**SF1. An IPv6 client gets around every per-IP limit by rotating addresses inside its own /64.**
- Evidence: `resolveClientKey` keys on the full address (`apps/api/src/modules/http/client-ip.ts:31-33`). I trusted 127.0.0.1 and sent 15 requests to a `signIn` route, each with a different address in one /64 (`CF-Connecting-IP: 2001:db8:1:2::1` … `::f`). All 15 returned 200, where the 11th should have been refused.
- Why it matters: every IPv6 subscriber holds at least one /64, and Cloudflare forwards the real IPv6 address. Once PR 4b and PR 5 use these limits, anyone on IPv6 gets unlimited sign-in attempts and sandbox creation (up to the cap of 500 live sandboxes). The per-IP AI limit in §9.4 is defeated the same way.
- Fix: key IPv6 clients on their /64 prefix, and canonicalise the address first (`2001:db8::1` and `2001:db8:0:0::1` are separate keys today).

**SF2. The limiter's key map has no bound, and above 10,000 keys every request scans all of it.**
- Evidence: `RateLimiter.hit` calls `sweep` whenever `buckets.size >= 10_000` (`rate-limiter.ts:37,47`), and `sweep` walks every entry (`rate-limiter.ts:60-62`). Keys still inside their window are never dropped. A `sandboxCreate` key lives for an hour. I measured this in-process with a fake clock:
  - each key costs about 143 bytes;
  - with 100,000 live keys, 1,000 hits take 1,030 ms, so every request on any rate-limited route costs about 1 ms of blocked event loop;
  - the cost grows linearly with the number of keys, so filling the map costs O(n²) overall.
- Over HTTP, 40,000 distinct IPv6 keys sent in 41 s raised the process RSS from 224 MB to 297 MB.
- Combined with SF1, one client can fill the map from a single /64.
- Fix: sweep at most once per interval (or rotate one map per window), and set a hard cap on the number of keys.

**SF3. Five of the mutations the brief listed went unnoticed by every test.** I ran the full unit and int suites after each change, one change at a time:

| Mutation | Result |
|---|---|
| Pipe accepts unknown keys | caught |
| **A `@Param('id') id: string` without a schema passes through** (`zod-validation.pipe.ts:28`, `if (!schema) return value`) | **survived** |
| **The filter returns `error.message` for unknown errors** (`problem.filter.ts:49`) | **survived** |
| `authenticated` lets anonymous callers in | caught |
| `owner` treated as `public` / the fixture compares the wrong id | caught / caught |
| Header trusted whatever the proxy list says | caught |
| `signIn` limit 10→11; `<=` → `<` | caught; caught |
| **`signIn` window 60,000→59,999 ms; `sandboxCreate` 5→6 or window +1 ms; `writes` 60→61 or 61 s window** | **all survived** |
| Limiter keyed globally | caught |
| `admin({real})` ignored; `admin` lets customers in | caught; caught |
| Boot check off, or allows routes with no policy | caught |
| Shared bucket uses the route's rule; mapped IPv6 not normalised | caught; caught |
| Matrix row removed | caught |
| Guard default-allows on missing metadata (`policy.guard.ts:21`) | survived; unreachable because of the boot check, so acceptable |

- The PR body says a parameter without a schema "fails closed". It does at runtime (my probe got 500 `@Param() needs a zodDto type.`), but no test pins it. No test pins the 500 body either.
- Fix: add one test per survivor. Pin `RATE_LIMITS` against the §6.1 table, which is cheap.
- The lint rule has no RuleTester test either. The repo has only `config`, `http` and `prisma`, so if `allowed()` always returned `true`, lint would still pass.

**SF4. Malformed JSON returns the parser's own message.**
- Evidence: `curl -d '{"name":'` returns `"detail":"Unexpected end of JSON input"`, and a body of `null` returns `"detail":"Unexpected token 'n', \"null\" is not valid JSON"`, which echoes the request body back.
- Cause: Nest wraps body-parser errors in a `BadRequestException`, so `toProblem` takes the `HttpException` branch and returns `error.message` (`problem.filter.ts:58-64`). The fixed text `'The request body could not be read.'` is never reached for JSON errors. The 413 response also carries the raw `request entity too large`.
- The existing test checks only `code: 'BAD_REQUEST'` (`http-foundation.test.ts:63`), so it doesn't notice.
- Fix: map the `HttpException` that wraps a parser error (`error.cause` / `getResponse()`) to the fixed detail.

## Client IP (brief §6)

| Case | Result |
|---|---|
| IPv4-mapped peer `::ffff:127.0.0.1` | normalised, trusted (that is how the live run worked) |
| `::ffff:198.51.100.50` and `198.51.100.50` in the header | one bucket: 11th is 429 |
| Peer `::1` or `10.0.0.92`, not in the list, sending a header | header ignored, keyed on the peer: 11th is 429 |
| Two `CF-Connecting-IP` headers | Node joins them to `a, b`, `isIP` fails → shared bucket |
| Empty header | shared bucket |
| `X-Forwarded-For` only, from a trusted peer | ignored → shared bucket (6th is 429) |
| `TRUSTED_PROXY_IPS=127.0.0.1,cloudflared` or `172.30.0.0/24` at boot | `src/main.ts` exits 1: `TRUSTED_PROXY_IPS is invalid (must be a comma-separated list of IPs)` |

- An untrusted peer cannot throttle someone else, because its header is ignored.
- Only a request from the trusted peer that has a missing or unusable header lands in the shared bucket. Cloudflare always sets the header, so in production that would take a misconfiguration.
- Getting around the limits works only through IPv6 (SF1).

## Rate limiter (brief §7)

- Burst across a window edge: with a fake clock, 1 call at t=0, 9 at t=59.999 s and 10 at t=60.000 s are all allowed. That is 19 calls in 1 ms against a 10/min rule. Fixed windows are a tradeoff the PR declares (Note N1).
- Keys and memory: see SF2.
- Shared bucket: 5 per hour for *all* header-less proxied clients, counted per route name (`signIn|shared`, `sandboxCreate|shared`). This is what §6.1 asks for. If the header ever went missing, every honest user behind the proxy would be locked out of sign-in after 5 attempts an hour. That is acceptable as a fail-closed signal, but PR 21b's monitoring should watch for 429s on the shared key.
- 429 response: `application/problem+json`, `Retry-After` in seconds, `RATE_LIMITED`, and no `errors` field. Good.

## Gates (brief §4, §9, §10)

- **Boot check.** I added a controller to `HealthModule` with an unannotated `@Get @Post @Put @Patch @Delete @Head @Options @All('all') @Search` and `@Get(['x','y'])`. `src/main.ts` exited 1 and listed all 11 routes. Removing `@Policy.public()` from `HealthController` stopped the boot on `GET /healthz` and `GET /readyz`. Declaring both a controller policy and a method policy also fails, and that case is tested.
- **Test-only caller header.** I booted `AppModule` through `NestFactory.create`, the same way as `src/main.ts`, plus a public probe that returns `@CurrentActor()`. With `x-test-actor` set to `realAdmin`, `customerA` or `sandbox1Admin`, it returned `{"actor":null}` every time. On `test/fixtures/main.ts`, the header on `/fixture/admin` and `/fixture/me` returned 401. `grep` finds no `x-test-actor` or `testActorResolver` in `src/` or `dist/`. The only binding of `ACTOR_RESOLVER` is `anonymousActorResolver` (`http.module.ts:21`).
- **Module boundaries.** `catalog → orders` is reported for:
  - a relative import, a deep `../../modules/…` path, and a path that leaves `src` and comes back (`../../../src/modules/…`);
  - an `import type`;
  - a literal dynamic `import()`;
  - `export {…} from` and `export * from`.

  Other cases:
  - `src/common → orders`, `http → prisma` and `users → @poke-life/domain` are reported.
  - A module with no row (`mystery`) is reported. `payments → orders` passes.
  - `typeof import('…')` is caught by `consistent-type-imports`.
  - **Not caught:** a template-literal dynamic import, `` import(`../orders/x.js`) `` (N4).

## The author's departures (brief §11)

- **Four files outside the path list** (`app.module.ts`, the health controller and its test, the config schema and its test, `contracts/index.ts`). Each reason in `## Scope` is true and necessary. Without them there is no global module, health boots without a policy, `TRUSTED_PROXY_IPS` is never parsed, and the schemas aren't exported. They are safe and cost no later PR anything. `.env.example` doesn't mention `TRUSTED_PROXY_IPS` (N5).
- **`/readyz` 503 body.** `grep -rn "unavailable\|readyz"` finds no consumer of the old `{"status":"unavailable"}` body. The plan's PR 3 scenario and PR 21a's `deploy.sh` and `uptime.yml` check only the status code, so the change is safe.
- **Custom lint rule instead of `no-restricted-imports`.** The reason is true. `no-restricted-imports` matches the import string and never resolves it, so `../orders` cannot be told apart reliably from inside `catalog`. The custom rule catches more, as shown above. The cost is drift: design §4 and §6.6 still name `no-restricted-imports` (N3).
- **Shared bucket uses the strictest rule.** This is what §6.1 says. `STRICTEST_RULE` resolves to `sandboxCreate` at 5 per hour, and a test keeps it the minimum rate.
- **1,333 added lines.** 506 are tests and fixtures; 827 are production code, about 120 of them in the lint rule. Each of the seven parts in the plan has its own file. I saw no padding, and splitting it further would leave pieces that don't work alone. Acceptable as declared.

## Notes

- **N1.** Fixed windows allow a burst of up to twice the rule across a window edge (shown above). The PR declares it, and §6.1 doesn't forbid it. A sliding window or a token bucket would stop it.
- **N2.** `toProblem` gives any non-5xx `HttpException` code `BAD_REQUEST` but keeps its own status. `throw new HttpException('…', 418)` returns `status: 418, code: BAD_REQUEST` with the raw message, so code and status disagree with `ERRORS`. No route does this today. Later PRs should throw `AppError`, and the filter could map unknown 4xx statuses to 400.
- **N3.** Design §4 and §6.6 still say `no-restricted-imports`. Update the docs, or record the custom rule as a decision.
- **N4.** Template-literal dynamic imports escape the boundary rule, as do any non-relative paths (no aliases exist today). The rule could also check `TemplateLiteral` sources that have no expressions.
- **N5.** `TRUSTED_PROXY_IPS` is missing from `.env.example`. The empty default is correct for development, but the file is meant to list every variable.
- **N6.** Escape hatches around "no unparsed input reaches a handler": `@Req()`, custom param decorators (`metadata.type === 'custom'`, `zod-validation.pipe.ts:26`) and `@Headers()` all bypass the pipe. Header validation isn't required by §6.1, but a review checklist line for later PRs would help.
- **N7.** The branch is `BEHIND` `main` (6521a2e, docs only) and still mergeable.
- **N8.** Routes registered outside controllers, such as the OpenAPI route `/api/docs` (§6.1) a later PR will add, bypass both the guard and the boot check. That PR should declare them explicitly.

## Not verified

- The web side (nothing in this PR touches it).
- Behaviour behind a real `cloudflared` container on the compose network; that belongs to PR 21a.
- How much SF2 costs on the production host, as opposed to this one.

## Verdict

**Pass with conditions.** The authorization foundation is sound and fit to build on. Before merge, fix SF1–SF4 on this branch: all four are small and inside the PR's own paths. Then re-run the plan's verification and the surviving mutations. If Kane prefers to merge now, SF1 and SF2 must land before PR 4b, the first PR whose routes use the limiter.

