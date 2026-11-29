# Review 6103639915 on #19

- Reviewed commit: `907bb0bea43f1fa0221ef137678387641493f760`
- Submitted: 2026-11-29T15:58:08Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/19#pullrequestreview-6103639915

Independent QA review by a Claude Opus 5.5 agent working for Kane. This is a re-review of commit `907bb0b` (the head did not move while I worked), after my pass with conditions on `2e346d1`.

## Summary

All four Should-fix items are closed, and I verified each one myself on a fresh clone. I reviewed the new code as new work and found no Blockers and no Should-fix items. The Notes below are for later PRs or are small hardening.

## Fresh clone of `907bb0b`

Postgres ran under compose project `qa-pr19-r2` on `127.0.0.1:55420`, exported before every command. I removed the container and volume afterwards.

- `npm ci`, `lint`, `typecheck`, `test` and `build` all exit 0. The API has 33 unit tests and the config package 14 RuleTester cases. `test:int` passes 37 of 37, and I ran it 4 times. CI at this head is green on all 13 jobs; only `qa-review` is pending.
- Live, part 1 (`db:reset`, `TRUSTED_PROXY_IPS=127.0.0.1`): requests 1–10 from `198.51.100.1` return 200. The 11th returns 429 with `application/problem+json`, `Retry-After: 60` and `RATE_LIMITED`. The next request, from `198.51.100.2`, returns 200. **Pass.**
- Live, part 2 (`db:reset`, empty list, alternating headers): requests 1–10 return 200 and the 11th returns 429. **Pass.**
- `x-test-actor`: I booted `AppModule` through `NestFactory.create` the same way as `src/main.ts`, plus a public probe that returns `@CurrentActor()`. With the header set to `realAdmin`, `customerA` or `sandbox1Admin`, the probe returned `{"actor":null}` every time. On the fixture entry, `/fixture/admin` with the header returned 401. `grep` finds no `x-test-actor` or `testActorResolver` in `src/` or `dist/`.
- The gates still fail when broken:
  - Removing `@Policy.public()` from `HealthController` makes `src/main.ts` exit 1 and name `GET /healthz` and `GET /readyz`.
  - An import from `catalog` into `orders` fails lint with `poke/module-boundaries`.
  - A fixture owner route that lets the wrong caller through fails the matrix (see the matrix section).

## The four Should-fix items

| | Result on `907bb0b` |
|---|---|
| SF1 IPv6 /64 | **Closed.** 15 addresses in one /64 share a key, and another /64 gets its own. `2001:db8::1`, `2001:DB8:0:0:0:0:0:1`, `2001:0db8:0000:0000::0001` and `" 2001:db8::1 "` all key to `2001:db8::/64`. `::ffff:198.51.100.1`, `::FFFF:C633:6401` and `0:0:0:0:0:ffff:198.51.100.1` all key to `198.51.100.1`. |
| SF2 bounded limiter | **Closed.** In-process, with a fake clock: filling 100,000 keys takes 98 ms. At the bound, a request with a new key, which evicts one, costs 12.5 µs. A hit on a live key costs about 28 µs. The size stays at 100,000. A window later, the first request drops all 100,000 expired keys in 68 ms, once, and the size falls to 1. The O(n) scan of the old limiter (about 1 ms per request at 100,000 keys) is gone. |
| SF3 surviving mutations | **Closed** for the items I listed. A parameter without a schema, an unknown error's message, and every `RATE_LIMITS` value and window are now pinned, and the boundary rule has RuleTester cases. |
| SF4 parser text | **Closed.** `{"name":`, `null` and `{"a":1,}` each return `"detail":"The request could not be read."`. A 200 kB body returns `The request body is too large.` An unknown route returns `No route matches this request.` A Prisma error, a thrown `Error('password=…')`, a thrown string and an `HttpException(502)` each return 500 `INTERNAL` with the generic detail. `HttpException('…', 418)` now returns 400 `BAD_REQUEST` with the fixed detail. |

## The new code

**The /64 key (`client-ip.ts`).** Every address form I sent through the real resolver, as a header and as a peer:

| Input | Key |
|---|---|
| compressed, upper case, zero-padded, surrounded by spaces | `2001:db8::/64` |
| mapped, in dotted or hex form | the IPv4 address |
| `::ffff:0:c633:6401` (translated), `::198.51.100.1` (compatible), `::1`, `::` | `::/64` (N8) |
| `64:ff9b::198.51.100.1` | `64:ff9b::/64` |
| `198.51.100.1, 198.51.100.2`, `2001:db8::1, 2001:db8::2`, `01.2.3.4`, an empty header, `2001:db8:1:2::1/64` | shared bucket |
| `fe80::1%eth0` (zone id) | **throws `Invalid URL`**, so that request gets 500 `INTERNAL` (N3) |

An attacker with a whole /48 gets 65,536 separate buckets. Over HTTP, 20 different /64s inside `2001:db8:aa::/48` all returned 200 (N1).

Honest users who share one /64 (an office or campus LAN) are now counted together. The design now says /64, and this is the same tradeoff as IPv4 NAT, which §6.1 already accepts (N2).

**The bounded limiter (`rate-limiter.ts`).**

- *At the bound:* when a map is full, a new key evicts the bucket closest to expiry. Eviction can only *lower* a count, so it can never throttle an honest client. Pushing an honest client out resets their count, which costs them nothing.
- *Resetting your own count:* an attacker can do this only by inserting `maxKeys` new keys into the same window's map. I showed it with `maxKeys` 1000: the 11th call is refused, still refused after 999 new keys, and allowed after 1,000 more. Each new key needs its own IPv4 address, /64 or user, so an attacker who has 100,000 keys already has 100,000 buckets. Eviction gives no extra attempts beyond what the keys already give.
- *`signIn` and `writes` share the 60 s map:* the two rules have the same window, so their keys sit in one map. 1,000 `writes|user:*` keys evicted a `signIn` bucket in my test (with `maxKeys` 1000). The same reasoning applies: a lower count only.
- *Window edges:* at t=59.999 s the 11th call is refused with `retryAfter: 1`. At t=60.000 s a new window starts, and 10 of the next 11 calls are allowed. Fixed windows still allow up to twice a limit across a window edge; the PR body states this.
- *One fragility (N4):* the limiter now relies on insertion order matching expiry order, and the `resetAt <= now` check on lookup was removed. I stepped the clock back 5 s. A client then stayed refused, with `Retry-After: 1`, for 5 s past its own window, until the bucket in front of it expired.

**The matrix change (`afad882`).**
- The change waits up to 5 s for `/readyz` to answer 200 before the matrix runs. It does not skip, retry or weaken any row: the `/readyz` row still expects 200 for every caller, so a database that never answers still fails the matrix.
- With the fixture owner route changed to let every caller through, the matrix fails (`authz-matrix.int.test.ts > every route answers every caller as its policy says`).

**The design change (`docs/v2-design.md`).** `git diff 6c9d0a4 907bb0b -- docs` shows one changed line, the "Rate limits" bullet of §6.1. It says the limiter has a bounded number of keys, IPv6 clients are keyed by /64, and an IPv4-mapped address counts as IPv4. That matches the code. Nothing else in §6.1 changed.

**Scope.** Every path outside the plan's list is named by full path under `## Scope`, with a reason: `app.module.ts`, the health controller and its test, the config schema and its test, `contracts/src/index.ts`, `packages/config/package.json` and `docs/v2-design.md`. `plan-scope` is green.

## Mutations on the new code

I ran 13 fresh mutations, one at a time. Each run included API unit, API int and the config RuleTester tests.

| Mutation | Result |
|---|---|
| Key IPv6 by /56 | caught |
| Key IPv6 by the full address | caught |
| Hex-form mapped address not treated as IPv4 | caught |
| Evict the newest bucket instead of the oldest | caught |
| Expired-key loop `break` → `continue` (scan every key) | caught (cost test) |
| Never drop expired keys | caught |
| Bound `>=` → `>` | caught |
| Framework message returned as `detail` | caught |
| Header used raw instead of its /64 key | caught |
| Owner route lets everyone through (matrix after `afad882`) | caught |
| **An unknown 4xx keeps its own status (`status = httpStatus`)** | **survived** (N5) |
| **One map for every window length** | **survived** (N4) |
| **The rule ignores `export { x } from '…'`** | **survived** (N5) |

## `apps/api/src/health/readyz.int.test.ts`, twenty runs

20 of 20 passed, run one after another, with a load average between 6.5 and 7.3 throughout. I did not reproduce the author's flake. This is not a finding against this PR.

## Blockers

None.

## Should fix

None.

## Notes

- **N1. An attacker with a /48 gets 65,536 buckets.** A /48 is free from tunnel brokers. The design accepts /64 keying, and the 500-live-sandbox cap is the backstop for sandbox creation. Suggested follow-ups:
  - PR 4b: a per-account limit on sign-in;
  - PR 5: a /48 aggregate on sandbox creation.
- **N2. Honest users in one /64 share a bucket.** This is the same tradeoff as IPv4 NAT, and the design accepts it.
- **N3. A zone id makes `normalizeIp` throw `Invalid URL`.**
  - In `CF-Connecting-IP` from a trusted peer, it gives that request a 500. Only the proxy can send it, and Cloudflare never sends link-local addresses.
  - In `TRUSTED_PROXY_IPS` it passes the config check (`isIP` accepts it), then boot fails with `TypeError: Invalid URL` instead of the named `TRUSTED_PROXY_IPS is invalid` error.
  - Fix: reject `%` in the config refine and in `ipv6Groups`.
- **N4. Expiry depends on insertion order.** Restoring `if (bucket && bucket.resetAt <= now)` on lookup would make a clock step harmless. It would also catch the "one map for every window length" mutation, which no test catches today. That mutation would block a 60 s client for up to an hour.
- **N5. Two survivors.** No test pins "an unknown 4xx becomes 400" (`problem.filter.ts`). No RuleTester case covers a named re-export (`export { x } from '../orders/…'`). One test case each.
- **N6.** The first request after a mass expiry pays the cleanup once: 68 ms for 100,000 keys.
- **N7.** The PR body still says "1,333 added lines". `git diff --stat 6c9d0a4 907bb0b` now shows 1,666 insertions.
- **N8.** `::1`, `::a.b.c.d`, `::ffff:0:x:y` and `::` all key to `::/64`. These are reachable only as a peer or from the proxy, so this is harmless.

## Not verified

- Behaviour behind a real `cloudflared` container (PR 21a).
- The limiter's cost on the production host rather than this one.
- Real wall-clock steps; I simulated them with a fake clock.

## Verdict

**Pass.** All four Should-fix items from `2e346d1` are closed with evidence. The new code holds up under my probes and mutations, and the Notes need no change before merge.

