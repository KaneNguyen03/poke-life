# Review 6104036541 on #25

- Reviewed commit: `d7980a400c9654e0bff91c84708bc209883a6688`
- Submitted: 2026-11-29T17:45:25Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/25#pullrequestreview-6104036541

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `d7980a4` (head of `KaneNguyen03/pr4b-auth`). The head did not move while I worked.

I worked in a fresh clone at `d7980a4`, on my own Postgres 17 (compose project `qa25pr25`, `127.0.0.1:55325`), with the built API run natively on port 3125. All containers and volumes I started have been removed.

## Summary

The automated checks are green and the plan's live scenario passes. Token verification, cookies, CSRF, `PATCH /me` and the v1 S2 regression all hold up under attack. There is one real defect in the session logic. **Revoking a family (on logout, or on reuse) does not stop a refresh that is running at the same moment.** The refresh inserts a new token that the revoke never sees, so the family keeps one live token after the API reports it revoked. I reproduced this against the live API many times (numbers below). This is the theft detection that design §6.2 promises, and logout is the v1 S2 surface, so I rank it a Blocker.

## Blocker

### B1. Revoking a family races a concurrent refresh and leaves a live token (logout and reuse detection)

`apps/api/src/modules/auth/auth.service.ts:144-152`: `revokeFamily` runs one `updateMany … where familyId, userId, revokedAt: null`. `refresh` (`auth.service.ts:86-96`) first inserts the new token row, then conditionally marks the old one replaced, all in one transaction. Under Postgres READ COMMITTED, a revoke statement can start after that insert but before the commit. In that case it blocks on the old row's lock, then re-checks and revokes the old row. It never sees the newly inserted row, because that row was not committed when the statement took its snapshot. The refresh then returns 200 with a token that stays live, in a family the API says is revoked.

Reproduced on the live API (script: one login, then the two requests concurrently, then the family read from `refresh_tokens`):

```
refresh racing logout, 200 trials:
 "refresh 401 REFRESH_REUSED / logout 204 / live after 0": 185
 "refresh 200 / logout 204 / live after 0": 2
 "refresh 200 / logout 204 / live after 1": 13      <- logout said 204, family still has a live token
 "leaked token refresh -> 200": 13                  <- and that token keeps rotating

reuse (old token replaced > 10 s ago) racing a refresh of the newest token, 120 trials, reuse lagging 0-11 ms:
 "reuse 401 REFRESH_REUSED / other 401 REFRESH_REUSED / live after 0": 34
 "reuse 401 REFRESH_REUSED / other 200 / live after 0": 47
 "reuse 401 REFRESH_REUSED / other 200 / live after 1 / victim-new-token refresh 200": 39

thief rotating a stolen token in a sequential loop while the victim's stale cookie triggers reuse, 30 trials:
 "victim 401 REFRESH_REUSED / thief loop ended: 401 REFRESH_REUSED": 26
 "victim 401 REFRESH_REUSED / thief loop ended: alive": 4
```

Why it matters:
- **Reuse detection.** Design §6.2 says reuse revokes the whole family. Here an attacker holding a stolen refresh token only has to keep refreshing, and `/auth/refresh` has no rate limit (see N2). Then a reuse event can revoke everything except the attacker's newest token, and the attacker keeps a 30-day session. With a sequential loop that already happened in 4 of 30 trials; a parallel loop would do better.
- **Logout.** The web will refresh on load and when the token expires, so a logout that overlaps a refresh is an ordinary event. The family is left with a live token. Whether the browser keeps it depends on which `Set-Cookie` arrives last.

The tests miss it because they only race refresh against refresh (`auth.int.test.ts:142-159`), never revoke against refresh.

Suggested direction (the author's choice): serialise per family. For example, `SELECT … FOR UPDATE` the family's rows (or one family row) at the start of both the rotation transaction and the revoke. Or, inside the rotation transaction after the conditional update, re-check that no row of the family is revoked and abort if one is. Or re-run the revoke until it updates 0 rows. Add an integration test that races logout against refresh (and reuse against refresh) N times and asserts no live row remains.

## Should fix

### S1. Seven security properties are not pinned by any test (mutation results below)

These all hold in the code today; I checked them by hand. But no test fails if a later PR breaks one, and the authentication surface is what later PRs will be built on:
- The sign-in rate limit on login and register (M18). Every request in `auth.int.test.ts:83` and `matrix.ts` uses a fresh `CF-Connecting-IP`, so the limit is never exercised on these routes.
- Exact `Origin` matching (M12). Only `https://evil.example` is tried (`auth.int.test.ts:287`); add a suffix look-alike and a prefix look-alike.
- `PATCH /me` rejecting `email`, `id` and `sandboxId` (M14). Only `role` is tried (`auth.int.test.ts:335`).
- Argon2 parameters (M15). Only the `$argon2id$` prefix is asserted (`auth.int.test.ts:310`); also assert `m=65536,t=3,p=4` or a floor.
- The dummy verify for unknown emails (M17). A unit test with a spied `verify` would cover it.
- The slot-role check on refresh (M7).
- `x-test-actor` is checked with only one value (M24).

## Notes

- **N1. `sbx` is always `null`.** `auth.service.ts:175` signs `sandboxId: null` for every user. That is correct today, because `users.sandbox_id` does not exist until PR 5 (I checked the migrated database: the column is absent). PR 5 must change this line. If it does not, a sandbox admin's token carries `sbx: null`, which `policy.guard.ts:30` and `scopeFor` read as a real admin. Worth a comment or a failing test that PR 5 has to satisfy.
- **N2. `/auth/refresh` has no rate limit.** Design §6.1 lists only sign-in and register, so this is per the design. Live: 30 refreshes in a row from one IP all got 401, none 429. Brute force is impossible (256-bit tokens), but each call does writes, and it widens B1's window.
- **N3. CORS is not set up, and no PR in the plan owns it.** Design §6.1 wants an exact-origin CORS allowlist with credentials. `WEB_ORIGINS` is the natural source. In production the web (`poke.`) calls the API (`poke-api.`) cross-origin, and `X-Requested-With` forces a preflight, so refresh cannot work from the browser until some PR adds CORS. Dev is unaffected because Vite proxies. Suggest naming the owner (9a or 21a).
- **N4. `WEB_ORIGINS` defaults to `http://localhost:5173`, and `REGISTRATION_ENABLED` and `WEB_ORIGINS` are not in `.env.example`.** Both defaults fail closed in production: registration is off and refresh is refused. That is safe, but production would fail in a confusing way. Requiring `WEB_ORIGINS` when `NODE_ENV=production` would be clearer. `.env.example` is said to be owned by #24; make sure #24 adds both.
- **N5. `JWT_SECRET` accepts any 32 characters** (`config.schema.ts:12`), for example 32 × `a`. It meets the design (missing stops the boot, no default). An entropy or "not the example value" check would be cheap.
- **N6. `verify` does not cap `exp - iat`** (`access-tokens.ts:68`). A token signed with the real secret and `exp` 3 years out is accepted. This only matters if the secret leaks, and then everything is lost anyway.
- **N7. The `Bearer` scheme is case-sensitive** (`access-tokens.ts:84`). `bearer x` gets 401, though RFC 7235 schemes are case-insensitive. Harmless for this web app.
- **N8. Login has no CSRF check.** This is per design §6.2 (only the cookie-reading routes have one). A cross-site top-level form POST could sign a victim in to an attacker's account in one slot (login CSRF). Low impact here.
- **N9. Argon2 cost.** node-argon2 0.45.2 defaults are m=64 MiB, t=3, p=4: the RFC 9106 second recommendation and above the OWASP minimum. The parameters live in the PHC string, so they can be raised later. Each sign-in costs about 0.7–1.8 s of CPU and 64 MiB here. 10/min per IP stops one client, but many IPs could exhaust the memory of the small host in §11.1. Consider a global concurrency cap for argon2 later (21a/21b).
- **N10. Size.** 728 product lines plus 545 test lines (I counted the same) against a 600-line target. The overrun is test code and the five plan cases, and the PR is still readable in one sitting. It costs later PRs nothing.

## What I checked, with results

**Automated (fresh clone, `npm ci`):** `lint` 0, `typecheck` 0, `npm test` (37 API unit + others) 0, `npm run test:int -w @poke-life/api` 47/47, `build` 0. CI at `d7980a4` is all green.

**Live scenario (plan PR 4b), `npm run db:reset` then one curl cookie jar:** customer login 200 and admin login 200, with both cookies in the jar (`/api/v1/auth`, HttpOnly). Refresh customer 200, and `/me` with the new token returns `customer@dev.poke`. Refresh admin 200, and `/me` returns `admin@dev.poke`. After `sleep 11` the first customer cookie gets **401 REFRESH_REUSED**. The admin slot then still refreshes with **200**, and the newest customer cookie is 401 REFRESH_REUSED (family revoked). **Pass.**

**The five plan cases:** all present in `auth.int.test.ts` and passing. I also ran them live with real concurrency:
- 20 concurrent refreshes with one cookie, 5 trials: always `{"200":1,"409 REFRESH_RACE":19}`. The family has exactly 1 live token and 0 revoked, and the winner's token refreshes 200.
- Two slots refreshed at once (2 + 2 concurrent), 5 trials: one 200 and one 409 per slot every time, and each family has exactly 1 live token.
- Grace boundary (`replaced_at` set to now − X ms, then 10 concurrent): at 9 900 ms 4 got 409 and 6 got 401 (the window closed during the burst). At 9 990, 10 000, 10 010 and 10 100 ms all got 401 REFRESH_REUSED. Every family ended fully revoked. The code (`auth.service.ts:137`, `< 10_000`) matches the design's "less than 10 seconds".

**Expected behaviour, written from §6.2 before reading the code, compared with the code:** register (behind the flag, customer slot) / login / refresh / logout take `X-Poke-Slot`. The cookies are `poke_rt_customer` / `poke_rt_admin`, `HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth`, with a 30-day lifetime. The access token is a 15-minute HS256 JWT with `sub`, `role`, `sbx`. A token replaced less than 10 s ago gets 409 and nothing is revoked. Later, or a revoked token, means the family is revoked and the answer is 401. Logout revokes the slot cookie's family only. The slot accepts only its role (403). CSRF requires Origin plus `X-Requested-With: poke-web` on refresh and logout. All of this matches. Real response header: `Set-Cookie: poke_rt_customer=<43 chars>; Path=/api/v1/auth; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`. The one gap is B1.

**Tokens, attacked live** (`/me` status): valid 200. 401 for each of: `alg:none` with an empty signature, `alg:none` with the real signature, HS512 signed with the secret, an extra header field, payload tampered to ADMIN with the original signature, a wrong secret, an empty secret, expired by 1 s, an extra claim, the refresh token as Bearer, a padded signature. The access token presented as the refresh cookie gets 401. Deleted user: `GET /me` 401 and `PATCH /me` 401. Role changed in the database: the token keeps its old role until refresh (accepted by §6.2), and the next refresh sees the new role (`row.user` is read fresh, `assertSlotRole`). The signature comparison is `timingSafeEqual` with a length check first (`access-tokens.ts:59`), and the header must equal the fixed bytes, so there is no algorithm confusion. Refresh tokens are `randomBytes(32)` and only their sha256 is stored (`auth.service.ts:30,167,183`). There is no new dependency (`argon2` was already in `apps/api/package.json` from PR 3).

**v1 S2:** live, with four sessions (customer in two browsers, the admin in the first browser's admin slot, a second customer). Logging out the first browser's customer slot revoked exactly 1 token. The other three sessions all still refresh with 200, and the logged-out cookie gets 401. Breaking it as v1 did (filter by an `undefined` user id) and revoking by user instead of family were both caught by the regression test (mutations M3, M4 below).

**CSRF, live, on `/auth/refresh` and `/auth/logout`, each with a valid cookie:** no headers, only `X-Requested-With`, a foreign Origin, no Origin, the suffix `http://localhost:5173.evil.example`, the prefix `http://evil.localhost:5173`, port `51730`, `null`, uppercase, a trailing slash, and the wrong `X-Requested-With` value were all **403 FORBIDDEN**. The correct pair gave 200 / 204. Matching is an exact `Set.has` (`auth.controller.ts:103`).

**Outsider view:** login with an unknown email and with a wrong password give identical status and body (`401 INVALID_CREDENTIALS`, "Wrong email or password."). Timing over 30 samples each: median 1834 ms for a known email, 1575 ms unknown and 1573 ms known email in the wrong slot. The host was loaded by other agents, so the spread is noise. The code runs one argon2 verify with the same parameters in both paths (`auth.service.ts:66`). Rate limit: the 11th login in a minute from one IP gets 429. Register shares the `signIn` bucket, and refresh is not limited (N2). Registration at the default setting gives `403 REGISTRATION_DISABLED`.

**`PATCH /me`:** `role`, `email`, `id`, `sandboxId`, `passwordHash`, `__proto__`, `constructor`, `locale:"fr"`, `[]` all gave 400. `phone:null` and `name+locale` gave 200. `PATCH /me/<other id>` gave 404. Only name, phone and locale can be written, and the id comes from the token (`users.service.ts:51-57`).

**Matrix:** `x-test-actor` is gone from `src/` (the resolver reads only `Authorization: Bearer`). The matrix signs real tokens with the app's `AccessTokens` and boots the real `AppModule`. A resolver that accepts `x-test-actor` was mutation M24 (result below).

**Secrets and logs:** test values are plainly fake (`fake-password-123`, `unit-test-secret-that-is-long-enough`). The diff adds no logging. The API log of my whole run contains no `poke_rt`, `Bearer`, `eyJ` or the dev password. Validation errors list paths and codes only, never values.

**Departures:** (1) Running the five "unit" cases as integration tests is true and safe: they need Postgres, and they run in the CI `api` job (`vitest.config.ts` includes `src/**/*.int.test.ts`). (2) CSRF and `WEB_ORIGINS` are as §6.2 asks and verified above. See N3 and N4 for what a later PR inherits. (3) `REGISTRATION_ENABLED` defaults off, which is safe and matches §6.5. (4) Every file outside the plan list is named under `## Scope`, and `plan-scope` passes. (5) Size: see N10.

## Testing the tests (one mutation at a time; unit `src/modules/auth src/modules/config` + int `src/modules/auth test/authz`)

24 mutants. 17 were caught and 7 were not. Each mutant was applied alone and reverted with `git checkout` afterwards.

| # | Mutation | Result |
|---|---|---|
| M1 | skip the signature check | caught (unit `access-tokens.test.ts`) |
| M2 | accept an expired token | caught (unit) |
| M3 | logout revokes by user, not family | caught (int, S2 test) |
| M4 | v1 S2: filter by an `undefined` user id (matches everyone) | caught (int, S2 test) |
| M5 | old refresh accepted after grace (grace 60 s) | caught (int) |
| M6 | ADMIN let into the customer slot at login | caught (int) |
| M7 | refresh skips the slot-role check | **missed** |
| M8 | drop `HttpOnly` | caught (int, cookie regex) |
| M9 | drop `Secure` | caught (int) |
| M10 | `SameSite=None` | caught (int) |
| M11 | drop CSRF on logout only | caught (int) |
| M12 | Origin matched by prefix (`startsWith`) instead of exactly | **missed** (int passed; the one unit failure was the unrelated 30 s boot test timing out on a loaded host) |
| M13 | Origin check removed, header kept | caught (int) |
| M14 | widen `PATCH /me` to accept `email` (contract + service) | **missed** (the test only tries `role`) |
| M15 | lower the argon2 cost on register (t=1, m=1 MiB, p=1) | **missed** (the test checks only the `$argon2id$` prefix) |
| M16 | a different error code for an unknown email | caught (int) |
| M17 | skip the dummy hash for an unknown email (timing oracle) | **missed** |
| M18 | remove `@RateLimit('signIn')` from login | **missed** (every test request uses its own client IP) |
| M19 | register ignores `REGISTRATION_ENABLED` | caught (matrix) |
| M20 | a race loser clears the cookie | caught (int) |
| M21 | reuse does not revoke the family | caught (int) |
| M22 | refresh token stored in clear | caught (int) |
| M23 | access TTL 24 h | caught (unit) |
| M24 | resolver also honours `x-test-actor: adminReal` | **missed** (the unit test only checks `x-test-actor: customerA`) |


Verdict: fail

