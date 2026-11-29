# Review 6104233145 on #25

- Reviewed commit: `d876cfad26c353943cc3bf452d82e248604da9b6`
- Submitted: 2026-11-29T18:38:58Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/25#pullrequestreview-6104233145

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `d876cfa` (head of `KaneNguyen03/pr4b-auth`); the head did not move while I worked. This is the re-review after my `Verdict: fail` on `d7980a4`.

I worked in a fresh clone at `d876cfa`, on my own Postgres 17 (compose project `qa25b`, `127.0.0.1:55326`), with the built API run natively on port 3126. All containers and volumes I started have been removed.

## Summary

**B1 is fixed, and the argument holds.** Every writer to an existing family now takes a `FOR UPDATE` lock on the family's first row. The lock is the first statement of the same transaction as the write, and the decision is re-read under the lock. Against the live API, my own harness ran 1,000 trials each of:
- refresh against logout
- reuse detection against a refresh
- the thief loop
- a three-way refresh, reuse and logout race
- two slots at once
- two refreshes inside the grace window

That is 6,000 trials. **Leaked tokens: 0. Server errors: 0.**

**S1 is fixed.** All 7 of my surviving mutants are now caught, and so are 12 of 13 fresh ones, including every way I found to misplace the lock. Nothing I re-ran from the first review regressed. I have no Blocker and no Should-fix. The Notes below are for later PRs.

## Blocker

None.

## Should fix

None.

## Notes

- **N1. The lock depends on the first row of a family never being deleted while the family is live.** `lockFamily` (`auth.service.ts:212-216`) returns false when that row is gone, and then:
  - refresh fails closed with 401 (`auth.service.ts:94`);
  - logout silently revokes nothing (`auth.service.ts:131`). The controller still clears the cookie, but the newest token stays live in the database.

  Today only deleting the user removes token rows, and the cascade takes the whole family. So this cannot happen now, and the author's comment says as much. But any later job that prunes old or replaced refresh tokens would break it. No PR plans such a job: 21b's housekeeping covers sandboxes, which cascade. Suggest putting this rule beside the `RefreshToken` model or in the runbook, so a future cleanup keeps each family's first row.
- **N2. Grace boundary off-by-one is not pinned by a test** (mutation N13 below: `<` changed to `<=` survives). The code matches the design ("less than 10 seconds"). A test at exactly 10 000 ms would pin it. Cosmetic.
- **N3. Overload returns `500 INTERNAL`, not `503`.** At 500 concurrent refreshes, some requests fail with `Error: timeout exceeded when trying to connect`. That is the pg pool: default size 10, plus `connectionTimeoutMillis: 1000` from PR 3's `PrismaService`. It is not the lock: 500 refreshes of 500 separate families fail the same way.

  | Load | Result | Slowest |
  |---|---|---|
  | 50 on one family, 10 rounds | 1 × 200, 49 × 409 every round, 1 live token, no 500s | 345 ms |
  | 50 on 50 families, 10 rounds | 50 × 200 every round | 418 ms |
  | 200 on one family | 1 × 200, 199 × 409 | 942 ms |
  | 200 on 200 families | 200 × 200 | 978 ms |
  | 500 on one family | 1 × 200, 252 × 409, 247 × 500 | 1781 ms |
  | 500 on 500 families | 155 × 200, 345 × 500 | 1857 ms |

  No deadlock, and no request hung. `/auth/refresh` has no rate limit (design §6.1), so 500 concurrent requests are cheap to send. Mapping pool exhaustion to `503 UNAVAILABLE` and sizing the pool belongs in 21a/21b, not here.
- **N4. Dev databases with tokens made by the old code** have no row whose id equals the family id. Those sessions now get 401 on refresh, and the user signs in again. Nothing is deployed, and every scenario starts with `db:reset`, so this costs nothing.
- Carried over and still open, handed to the coordinator by the author: CORS has no owning PR, and `WEB_ORIGINS` / `REGISTRATION_ENABLED` must be added to `.env.example` (#24).

## Review of the lock (`auth.service.ts`)

**Every code path that issues, rotates or revokes a token:**

| Path | Write | Lock |
|---|---|---|
| `register` → `issue` (`:68`, `:157-163`) | creates a new family, first row `id = familyId` | none needed: the family does not exist until this insert commits, and nobody else can name it |
| `login` → `issue` (`:77`) | same | same |
| `refresh`, rotate (`:93-113`) | insert the new token, mark the presented one replaced | `lockFamily` is the **first** statement in the `$transaction` (`:94`); the presented row is **re-read under the lock** (`:96-99`) and judged on that read (`:102`) |
| `refresh`, reuse (`:103`) | `revokeFamilyLocked` | the same transaction, after the same lock |
| `logout` (`:130-132`) | `revokeFamilyLocked` | `lockFamily` first, in the same `$transaction` |

`revokeFamilyLocked` has no other callers: `grep -n "revokeFamilyLocked\|refreshToken\.\(create\|update\|updateMany\|delete\)" apps/api/src` lists only the paths above. The only read outside a transaction is `findToken` (`:90`, `:128`). It is used only to learn the family id and the row id, and refresh re-reads the row under the lock before judging it.

**Why it is sound.** Every writer takes the same single row lock first, so there is one lock order and no deadlock. Under READ COMMITTED, each statement after the lock takes a fresh snapshot. So a revoke that waits on the lock then sees the token the refresh inserted, and a refresh that waits sees `revoked_at` or `replaced_at`. The interleaving behind B1 (a revoke between a refresh's insert and its commit) cannot happen.

**The first row:** nothing deletes or changes it apart from the user-delete cascade (see N1). Its expiry does not matter: `lockFamily` locks by id and ignores `expires_at`, and a later rotation judges the presented row, not the first one. If it were missing, refresh fails closed with 401, as described in N1.

**Two slots of one user:** a slot accepts only its role, so one user never holds both slots. Two slots means two families, two locks and no contention. A login creating a family while another family is revoked touches no shared row.

## Trials (fresh clone, live API, my harness; families written exactly as `issue` writes them, first row id = family id)

| Race, 1,000 trials each | Outcomes | Leaks | 5xx | Slowest |
|---|---|---|---|---|
| refresh vs logout (logout delayed 0–5 ms) | 985 × (200 / 204), 15 × (401 REUSED / 204); each of the 985 rotated tokens then got 401 REFRESH_REUSED | **0** | 0 | 226 ms |
| reuse (old token, replaced 11 s ago) vs refresh of the newest, 0–11 ms lag | 991 × (401 / 200), 9 × (401 / 401) | **0** | 0 | 108 ms |
| thief rotating in a loop, victim's stale cookie fires at 0–14 ms | 1000 × victim 401, thief ended 401 | **0** | 0 | 354 ms |
| three-way: refresh newest + reuse old + logout | 882 × (200 / 401 / 204), 118 × (401 / 401 / 204) | **0** | 0 | 103 ms |
| two slots: customer refresh + logout, admin refresh × 2 | customer always ends with 0 live; admin always ends with 1 live and 0 revoked, with one 200 and one 409 | **0** | 0 | 116 ms |
| two refreshes inside the grace window | 1000 × (200 + 409 REFRESH_RACE), family 1 live and 0 revoked, the winner's token refreshes 200 | n/a | 0 | 57 ms |

On the old head `d7980a4`, the first three leaked 13/200, 39/120 and 4/30 in my first review.

## Testing the tests (one mutation at a time, reverted after each; unit `src/modules/auth src/modules/config` + int `src/modules/auth test/authz`)

20 of 21 caught. None of the catches came from a timeout: each failing test is named, and none failed on its 20 s limit.

| # | Mutation | Result |
|---|---|---|
| O7 | refresh skips the slot-role check | caught (new slot test) |
| O12 | Origin matched by prefix | caught (look-alike list) |
| O12b | Origin matched by suffix | caught |
| O14 | `PATCH /me` accepts `email` | caught |
| O15 | register hashes with a weaker argon2 cost | caught (`m=65536,t=3,p=4` assertion) |
| O17 | no dummy verify for an unknown email | caught (unit, spied `verify`) |
| O18 | login loses `@RateLimit('signIn')` | caught (11th call is 429) |
| O24 | resolver honours `x-test-actor: adminReal` | caught (unit) |
| N1 | logout without the lock | caught (`auth-races`: logout vs refresh) |
| N2 | refresh without the lock | caught (all 3 race tests) |
| N3 | refresh takes the lock **after** the read it protects | caught (all 3 race tests) |
| N4 | refresh takes the lock **outside** the transaction | caught (all 3 race tests) |
| N5 | logout takes the lock outside the transaction | caught (logout vs refresh) |
| N6 | refresh judges the pre-lock row instead of the re-read | caught (race test + the grace-window test) |
| N7 | `FOR SHARE` instead of `FOR UPDATE` | caught (all 3 race tests) |
| N8 | reuse does not revoke | caught |
| N9 | reuse revoke moved outside the transaction | caught |
| N10 | `issue` does not make first id = family id | caught (6 tests) |
| N11 | lock the presented token instead of the family | caught (reuse and thief tests) |
| N12 | revoke by user instead of family | caught (v1 S2 regression test) |
| N13 | grace window `<=` instead of `<` | **missed** (N2 above) |

## Nothing the fixes broke

- **Automated:** lint 0, typecheck 0. `npm test`: 39 API unit tests plus the other workspaces, 0 failures. `npm run test:int -w @poke-life/api`: 52/52. Build 0. No run failed, so none needed repeating. CI at `d876cfa` is green (`qa-review` pending).
- **Live scenario,** `npm run db:reset` then one curl cookie jar, with the list of trusted proxies empty:
  - both logins 200, each cookie `Path=/api/v1/auth; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`;
  - both slots refresh 200, and `/me` returns the right user for each;
  - after `sleep 11`, the first customer cookie gets **401 REFRESH_REUSED**;
  - the admin slot still refreshes **200**;
  - the newest customer cookie gets 401 (family revoked).

  **Pass.**
- **The five plan cases:** all in `auth.int.test.ts` and passing. Two concurrent refreshes, slot isolation and the v1 S2 case were also run live above.
- **v1 S2, live:** customer in two browsers, the admin in the first browser's admin slot, and a second customer. Logging out the first browser's customer slot revoked exactly one token (13201 → 13202). Its cookie then got 401, and the other three sessions refreshed 200.
- **Token attacks, live:** same results as in the first review. All of these get 401: `alg:none`, HS512, tampered role, wrong or empty secret, expired, extra claim or header field, refresh token as Bearer, access token as refresh cookie, deleted user on `/me` and `PATCH /me`. A valid token gets 200.
- **CSRF, live,** on refresh and logout, each with a valid cookie: missing header, missing Origin, foreign Origin, suffix and prefix look-alikes, port, `null`, uppercase, trailing slash, wrong `X-Requested-With` all gave **403**. The correct pair gave 200 / 204.
- **Matrix with real tokens:** `authz-matrix.int.test.ts` passes in the 52.
- **Login timing,** repeated on a quieter host (load 3–5), 40 samples each, interleaved: known email median 236 ms, unknown 232 ms, known email in the wrong slot 218 ms. The interquartile ranges overlap, and status and body are identical (`401 INVALID_CREDENTIALS`).

## Scope

The diff from `d7980a4` to `d876cfa` under `apps/` and `packages/` touches exactly the files the author lists: `auth.service.ts`, `auth.int.test.ts`, `access-tokens.test.ts`, plus the new `auth-races.int.test.ts` and `auth.service.test.ts`. All are inside `apps/api/src/modules/auth/**`. The rest of the diff since `d7980a4` is the merge of `main` (#28, `scripts/qa/**` and the like). Every path in the PR outside the plan's list is still named under `## Scope`, and `plan-scope` passes.

## What I could not verify

- Production cross-origin behaviour: nothing sets up CORS yet.
- Behaviour behind the real Cloudflare tunnel (21a).

Verdict: pass

