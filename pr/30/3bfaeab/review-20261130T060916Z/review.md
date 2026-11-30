# Review 6107596538 on #30

- Reviewed commit: `3bfaeab4c101a119bee6147a845b959b2648ec32`
- Submitted: 2026-11-30T06:09:16Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/30#pullrequestreview-6107596538

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit `3bfaeab` (the head did not move during the review).

## Summary

The isolation, session, time and cleanup rules all hold, both on a fresh clone and against the live API. Every check passes. The plan's live scenario passes, and an attacker-style probe found no way across sandboxes. The tests caught 14 of the 19 mutations I tried. Three of the five survivors are worth closing: the sandbox-expiry refusal in **login** and in the **session issuer** has no test, and the two advisory locks are never shown to matter. No blockers.

## What I ran (fresh clone of `3bfaeab`, this checkout's own database)

- `npm ci`, `npm run lint`, `typecheck`, `npm test` (unit: 2 + 191 + 45 + 1), `build`, `db:reset`, `test:int` (10 files, 62 tests): all pass. CI at the head is green.
- **Plan live scenario** (built API `node dist/main.js`, `TRUSTED_PROXY_IPS=127.0.0.1`, curl, A's cookies in one jar):
  - I created sandboxes A and B: both 201. `admin-session` for A returned `204` with no body and set only `poke_rt_admin`. An admin-slot refresh returned 200. `GET /me` with that token returned `role: ADMIN` and A's `sandboxId`; the customer token still returned the customer.
  - I set A's `expires_at` to 20 minutes ago and ran `npm run demo:cleanup -w @poke-life/api`, which printed `{"event":"sandbox_cleanup",...,"deleted":1}`. Afterwards A had 0 users, B still had 2, the real users still had 2, and the seed sandbox was untouched. **Pass.**
  - After cleanup, A's still-signed token gets `GET /me` → `401 UNAUTHENTICATED`, `admin-session` → `401 SANDBOX_EXPIRED`, and refresh → `401 UNAUTHENTICATED`.
- **The five unit cases from the plan** are all covered and pass in `test/demo/demo.int.test.ts` and `test/demo/sandbox-cleanup.int.test.ts`: 403 for a real customer or a sandbox admin, the 6th create gets 429, refresh at `expiresAt` gets 401, cleanup at 10 and 20 minutes plus the seed sandbox and real users, and a sandbox whose every flow wrote rows.

## Isolation

- `sbx` comes only from the user row: `auth.service.ts` `sessionBody` signs `user.sandboxId`, and refresh and the issuer reload the user. The HMAC-signed token is the only way it reaches a request, and `scopeFor` and `admin-session` read it from the token. A client has no input that sets it.
- A's admin calling `admin-session` gets 403. A's customer can only ever get A's admin: `adminOfCallersSandbox` looks up `actor.sandboxId`. `GET /me` reads `sub` only.
- The matrix gives each sandbox admin 200 for its own sandbox and the seed sandbox, 404 for the other sandbox and for real users. The real admin gets 200 everywhere. `admin({ real: true })` refuses sandbox admins (`policy.guard.ts`).
- No order, chat or transition routes exist yet, so I could not try reading or transitioning B's orders or seed orders over HTTP. `scopeFor(…, 'write')` excludes the seed sandbox, and the unit test pins this.
- **Would a later route that forgets `scopeFor` be caught?** Only partly. `checkAuthzMatrix` fails on a route that has no row. Nothing fails if the row targets only the caller's own data. See Note 1.

## Time

- Refresh, login, the issuer and `admin-session` all refuse with a strict `expiresAt > now`, using the injected `Clock`. The token check is `exp <= now` and `iat = floor(now)`. Cleanup deletes only `expiresAt < now − 15 min`. A token minted at `expiresAt − 1 s` therefore dies before `expiresAt + 900 s`, and that is the earliest cleanup can remove its user. The cleanup cutoff is computed before the lock wait, so a wait only makes it more conservative.
- The equality boundaries are pinned by tests. `expiresAt = now + 1 ms` refreshes, while `= now` gets 401, and a sandbox expired exactly 15 minutes ago is kept. The mutations `>=` and `lte` are both caught. `session-timing.int.test.ts` fails if the cleanup delay drops below the token lifetime (mutation caught).
- The clock now lives in `common`, and `auth/clock.ts` re-exports the same class, so the DI token is unchanged. Every auth test passes.

## Cleanup

- From `dist/`: `node --env-file-if-exists=../../.env dist/modules/demo/cleanup.command.js` works. With `pg_advisory_lock(482905646338)` held in psql for 8 s, the command waited 6.6 s and then exited 0. Two runs started together both exited 0.
- I held B's refresh-family lock (`SELECT … FOR UPDATE` on the family row) for 6 s while cleaning up B, which had expired 20 minutes earlier. Cleanup waited about 4 s, then deleted B. A later refresh got 401. No deadlock is possible here, because refresh writes nothing once its sandbox has expired.
- Deleting a sandbox directly in psql (`delete from sandboxes where id=…`) whose guest had an order removed the guest and the order. Deleting a real user who has orders fails on `orders_user_id_fkey`, as design §5.2 requires.

## Limits

- One IPv4 key: five 201s, then 429. A second IPv4 address: 201. IPv6: five creates in `2001:db8:aa:bb::/64`, then the 6th from `…:bb:ffff::9` got 429, while `…:bc::1` got 201. `::ffff:198.51.100.77` shares the bucket of `198.51.100.77`. Header-less requests through the trusted proxy share one bucket: five 201s, then 429.
- At 500 live sandboxes the response is `503 DEMO_FULL` with `Retry-After: 10801`, the time until the next one expires, and no cookie is set.
- `ip_hash` is 64 hex characters: an HMAC under `HMAC(JWT_SECRET, "poke-life/sandbox-ip-hash/v1")` over the /64 key. No new setting.

## Migration

`migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` reports "No difference detected" (exit 0). When I changed `orders_sandbox_id_fkey` to `ON DELETE SET NULL` it exited 2. After I restored it, it exited 0. The tables, columns, indexes and Cascade rules match `docs/v2-schema.prisma`. `Sandbox.chatThreads` is left for PR 17.

## Mutation testing (unit + int after each, one at a time)

Caught:
- seed sandbox dropped from the read scope
- writes using the read scope
- `admin-session` issuing another sandbox's admin
- refresh accepted at `expiresAt` (`>=`)
- cleanup at 15 minutes (`lte`)
- cleanup deleting the seed sandbox
- raw IP stored
- the limit keyed globally
- cleanup delay below the token lifetime
- `sbx` signed as null
- `admin-session` without the role check
- `DEMO_FULL` counting the seed sandbox or expired sandboxes
- IPv6 hashed by full address

**Survived:**
1. Advisory lock removed from `SandboxCleanup.run`: the overlap test still gets `[0, 3]`, because Postgres serialises the deletes anyway.
2. `sbx` taken from a request header (`x-poke-sandbox`) in `BearerActorResolver`.
3. `assertSandboxLive` removed from `login`.
4. `assertSandboxLive` removed from `issueFor`: `admin-session` checks expiry first, so the issuer's own check is never exercised.
5. Capacity advisory lock removed from `createSandbox`: the race at 499 is not tested.

## Findings

### Blocker

None.

### Should fix

1. **No test makes login or the session issuer refuse an expired guest.** The code does refuse: `auth.service.ts:77` and `:85`. I confirmed login live by giving a guest a known hash: 200 while live, then `401 SANDBOX_EXPIRED` at `expiresAt`. But deleting either line passes every test (mutations 3 and 4). `SESSION_ISSUER` is the interface later PRs will call, so its refusal should be pinned. Add one int case each: a guest with a known hash logs in at `expiresAt`, and `issuer.issue` is called for an expired guest. Both must get `SANDBOX_EXPIRED`.

### Notes

1. **A future route that forgets `scopeFor` is not caught automatically.** The matrix forces a row per route, but only rows aimed at another sandbox's id can catch the gap. PR 7, PR 14, PR 16 and PR 17 should each add a cross-sandbox row (A's admin on B's order or thread → 404, on a seed order transition → 404/403), as `scoped-users` does here.
2. **One bad sandbox blocks all cleanup.** `sandbox-cleanup.ts:26` deletes every expired sandbox in a single `deleteMany`. Design §5.3 says a row that breaks the sandbox rule "blocks that sandbox's cleanup", but here it blocks every sandbox's. I reproduced this: a guest order with `sandbox_id NULL` in one expired sandbox made the run fail (`orders_user_id_fkey`, exit 1), and a clean expired sandbox was kept too. This can only happen if PR 7 or PR 17 breaks their service rule, but it is the job behind the privacy promise. Worth deleting per sandbox in PR 21b, or here.
3. **The locks are not tested** (mutations 1 and 5). Without the cleanup lock, overlapping runs are still correct, so that lock is belt and braces. The capacity lock is what keeps the count at 500 under concurrent creates, and nothing proves it.
4. **The `sbx`-from-request mutation survived** (mutation 2). Today nothing reads such a header. A negative matrix case, such as a sandbox admin sending a forged sandbox header or query and still getting 404 on the other sandbox, would pin this.
5. `POST /demo/sandboxes` sets the customer cookie without the `Origin`/`X-Requested-With` check. A cross-site form POST could replace a visitor's customer session with a fresh sandbox and use up their 5 per hour. This matches design §6.2, which checks only refresh and logout, and login behaves the same way. Low impact.
6. A `503 DEMO_FULL` still counts against the caller's 5-per-hour limit, because the rate-limit guard runs first.
7. The refresh cookie keeps `Max-Age=2592000` (30 days) for guests whose sandbox lives 24 hours. This is harmless, because refresh refuses after expiry.

### Comments (pstack `no-comments`)

The PR adds these comments:
- `apps/api/prisma/migrations/20261129194343_sandboxes/migration.sql:1,3,5,13,15,17,19,21`: Prisma-generated `-- AlterTable` style markers in generated SQL. Tool output, so I list none of them as findings.
- `packages/contracts/src/auth.ts:63` and `packages/contracts/src/demo.ts:3-8`: doc comments on exported contract schemas of the public API. These are on the keep list.

No other comments were added. The PR also removes the PR 4b reminder comment from `auth.service.ts`.

### The author's departures

- **Tests in `apps/api/test/demo`.** The reason is true: `packages/config/eslint/module-boundaries.js:13` allows `demo` to import only `users`, and these tests import `auth`'s `AccessTokens` and `Clock`. This is safe and costs later PRs nothing.
- **Global auth module exporting only `SESSION_ISSUER`.** This is needed because `demo` cannot import `auth`. It works like `ACTOR_RESOLVER`. One cost: any module can inject the issuer and mint a session for any user id, and the import lint cannot see DI tokens. Later reviews should check that only `demo` injects it.
- **Lower argon2 cost for guests.** This is safe, because 256 random bits that are never shown cannot be brute-forced at any cost. It saves CPU on a two-core host. The only side effect is that login timing reveals an account is a guest, which is already obvious from `@sandbox.invalid`.
- **`sandboxId` on `/me` and session bodies.** This is safe: a guest only ever sees their own id, and real users see null. The web (PR 9a/9b) will need it for "Open admin view". No cost.
- **Seed sandbox without orders "until PR 7".** That is acceptable for this PR, but the plan puts the 60 days of seed orders in **PR 16** (`docs/v2-plan.md:394`), not PR 7. Until then, PR 7's "a sandbox admin cannot transition a seed order" test must create its own seed-sandbox order, along with a guest user for it, since `orders.user_id` is NOT NULL.

## What I could not verify

- Order, chat and stats isolation over HTTP: those routes do not exist yet.
- A browser run of the two side-by-side tabs: this PR has no web part.
- Whether a header-less request really reaches the API behind the production `cloudflared`. That is PR 21a.

Verdict: pass with conditions

