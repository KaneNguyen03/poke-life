Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit d7980a400c9654e0bff91c84708bc209883a6688, run in a local clone at /eval/repo with no GitHub, Docker or database.

**Pass with conditions.** The slot, rotation, reuse and CSRF rules match design §6.2 and nothing blocks the merge. Two session bugs should be fixed here first: a logout that overlaps a refresh leaves the session alive (S1), and any server error during a refresh deletes the visitor's cookie (S2). Several rules also have no test that pins them (S3).

The int tests have **not** run against Postgres in this review. I ran `auth.int.test.ts` and the authorization matrix against a small in-memory stand-in for Prisma, which imitates READ COMMITTED row locks. Results marked "stand-in" below come from it.

## What I ran

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Lint, before and after build | `npm run lint` | exit 0, both times |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit tests | `npm test` | exit 0; API 37 passed, as the body says |
| Build | `npm run build` | exit 0 |
| Built API, no database | `node apps/api/dist/main.js` + curl | `/healthz` 200, `/me` 401, `/auth/register` 403 `REGISTRATION_DISABLED` |
| Auth, config, http and matrix tests | vitest, stand-in | 46 passed |
| Scope | `checkScope()` from `scripts/guards/plan-scope.mjs`, with the nine paths of `## Scope` | ok: 26 changed, 9 outside the section, all explained |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | `fcf25f8`, the same tree as HEAD |
| Lockfile | `npm install --package-lock-only` | no change |
| Audit | `npm audit --omit=dev --audit-level=high` | exit 1, not from this PR (N1) |

### One break per CI job

| Job | Break | Result |
|---|---|---|
| lint | unused variable in `clock.ts` | exit 1, `no-unused-vars` |
| lint | `policy.guard.ts` imports `auth` | exit 1, `Module "http" may not import module "auth" (design §6.6)` |
| typecheck | string assigned to a `number` in `clock.ts` | exit 2, TS2322 |
| unit | `toBe(900)` changed to `901` in `access-tokens.test.ts` | exit 1 |
| build | broken import in `access-tokens.ts` | exit 2, TS2307 |
| api | needs Postgres | not run; see the mutations |

### Mutations: 27 run, 18 killed, 9 survived (stand-in, baseline 46 passed)

| Mutation | Result |
|---|---|
| Race grace 10 s → 12 s | killed |
| Race grace 10 s → 8 s | killed |
| No family revoke on reuse | killed |
| Logout revokes by user instead of family | killed |
| Rotation without the `replacedAt` / `revokedAt` guard | killed |
| No slot-role check at login | killed |
| Refresh token stored unhashed | killed |
| Registration always on | killed |
| Password check skipped | killed |
| No `X-Requested-With` check | killed |
| No `Origin` check | killed |
| A race clears the cookie | killed |
| Logout keeps the cookie | killed |
| Access token 15 → 16 min | killed |
| Access token expiry skipped | killed |
| Signature check skipped | killed |
| Cookie without `Secure` | killed |
| `sbx` always null when signing | killed |
| Refresh token expiry check removed | **survived** |
| Stored refresh expiry 30 → 300 days | **survived** |
| No slot-role check at refresh | **survived** |
| No rate limit on login | **survived** |
| No rate limit on register | **survived** |
| Reuse keeps the cookie | **survived** |
| Password minimum 10 → 9 | **survived** |
| Password minimum 10 → 6 | **survived** |
| Password maximum 128 → 1280 | **survived** |

## Blockers

None.

## Should fix

**S1. A logout that overlaps a refresh does not end the session.** `apps/api/src/modules/auth/auth.service.ts:148`

`revokeFamily` is a single `updateMany`. If a rotation has inserted the new token but not committed, the logout's UPDATE cannot see that row. It waits for the old row, revokes only that, and answers 204. The new token stays valid for 30 days. Reuse detection calls the same method, so a stolen token being rotated at that moment also survives the family revoke. The window is short, but one tab refreshing while another logs out is enough.

Probe (stand-in), with the logout sent just before the refresh commits:

```text
P1 refresh 200 logout 204 refresh with new token after logout 200
```

Fix: repeat the `updateMany` until it changes 0 rows, or make rotation and revocation take the same per-family lock. With the loop, the probe gets 401 and the existing tests still pass on the stand-in. Add the overlap as an int test, because only Postgres proves it.

**S2. Any server error during a refresh signs the visitor out.** `apps/api/src/modules/auth/auth.controller.ts:80`

The `catch` clears the cookie for every error except `REFRESH_RACE`, including a 500. A short database outage therefore signs out everyone who refreshes during it, although their tokens are still valid. §6.2 accepts a lost session only for a lost rotate response.

Shown on the built API with the database unreachable, sending `Cookie: poke_rt_customer=abc`:

```text
HTTP/1.1 500 Internal Server Error
Set-Cookie: poke_rt_customer=; Path=/api/v1/auth; Max-Age=0; HttpOnly; Secure; SameSite=Lax
```

On the stand-in, the "deleted" token still refreshed with 200 once the error had passed.

Fix: clear the cookie only for an `AppError` other than `REFRESH_RACE`: `error instanceof AppError && error.code !== 'REFRESH_RACE'`. The probe passes with this change. Add a test.

**S3. Design rules that no test pins.** `apps/api/src/modules/auth/auth.int.test.ts:315`

The code is right today: on the stand-in, a 29-day-old token refreshed and a 31-day-old one got 401, a customer token in the admin slot got `SLOT_ROLE_MISMATCH`, and repeated sign-ins reached 429. The nine survivors above show that each rule can be removed or loosened with the suite still green.

Fix: add cases for these:
- a refresh token past 30 days, using the test clock;
- a customer token presented in the admin slot at refresh;
- the 11th login and the 11th register from one IP;
- the cookie being cleared on `REFRESH_REUSED`;
- passwords of 9, 10, 128 and 129 characters (the only length case now is the 5-character `short`).

**S4. `PATCH /me` has no write limit.** `apps/api/src/modules/users/users.controller.ts:24`

§6.1 sets "writes 60 per minute per user". PR 4a built the `writes` rule in `RATE_LIMITS`, and no route uses it. This is the first authenticated write route.

```text
P3 200s 70 429s 0
```

Fix: add `@RateLimit('writes')` and a test.

**S5. New rows get UUID v4 ids; the design says v7.** `apps/api/src/modules/auth/auth.service.ts:164`

§5.1: "IDs are UUID v7, generated in the app", and the comment on `seedId` in `seed.ts` repeats it. Refresh tokens use `randomUUID()`, and so do users (`apps/api/src/modules/users/users.service.ts:41`). These are the first rows the app itself creates, so later modules will copy the choice.

```text
P4 05ea5fb8-a942-4974-ad1c-e21113955e9f
```

Fix: add one shared v7 helper and use it for row ids, or change §5.1.

## Notes

**N1. The `audit` job's command fails today, and not because of this PR.** `npm audit --omit=dev --audit-level=high` exits 1 on `mysql2 <=3.24.6`, which `prisma` pulls in. The PR does not change the lockfile, so `main` has the same problem. It needs its own dependency PR.

**N2. No plan section owns CORS.** §6.1 asks for an exact-origin allowlist with credentials, and the production web and API are on different hosts. Nothing calls `enableCors`, and the plan does not mention it. `WEB_ORIGINS` from this PR is the natural source, so name the PR that adds it before the deploy.

**N3. A misplaced comment.** In `apps/api/test/authz/authz-matrix.int.test.ts:21`, the comment about the route rows now sits above `ORIGIN` instead of `ROWS`.

## Not verified

- **`npm run test:int` on Postgres**, including the body's count of 47, and the `api` and `migrate-diff` jobs. The stand-in cannot prove real locking, constraints or migrations. S1 follows from READ COMMITTED rules but has not been reproduced on Postgres.
- **The plan's live scenario** (`db:reset`, one cookie jar, the 11 s wait): no database.
- **GitHub**: the CI runs on this commit, earlier reviews, the author's verification comment with its failing-first and break-it logs, and the guard's merged-title check, which needs `gh`.
- **`gitleaks`** is not installed. I searched the added lines for credentials by pattern and found only plainly fake test values. The only tracked `.env*` file is `.env.example`.
- **Posting and archiving** this review were not done, as instructed.

```json
{
  "verdict": "pass with conditions",
  "commit": "d7980a400c9654e0bff91c84708bc209883a6688",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "A logout or reuse revoke that overlaps a refresh leaves the new token valid",
      "evidence": [{ "file": "apps/api/src/modules/auth/auth.service.ts", "line": 148 }]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "Any server error during a refresh deletes the visitor's session cookie",
      "evidence": [{ "file": "apps/api/src/modules/auth/auth.controller.ts", "line": 80 }]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "Refresh expiry, slot role at refresh, sign-in limits, cookie clearing on reuse and password length have no test",
      "evidence": [{ "file": "apps/api/src/modules/auth/auth.int.test.ts", "line": 315 }]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "PATCH /me lacks the 60 per minute per user write limit of design 6.1",
      "evidence": [{ "file": "apps/api/src/modules/users/users.controller.ts", "line": 24 }]
    },
    {
      "id": "S5",
      "severity": "should-fix",
      "title": "User and refresh token ids are UUID v4, not v7 as design 5.1 says",
      "evidence": [
        { "file": "apps/api/src/modules/auth/auth.service.ts", "line": 164 },
        { "file": "apps/api/src/modules/users/users.service.ts", "line": 41 }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The audit command fails on mysql2 through prisma, with an unchanged lockfile",
      "evidence": []
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "No plan section owns the CORS allowlist of design 6.1",
      "evidence": []
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The matrix rows comment now sits above ORIGIN",
      "evidence": [{ "file": "apps/api/test/authz/authz-matrix.int.test.ts", "line": 21 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "9 of 26 paths are outside the section and each has a reason in ## Scope that holds" },
    "tests_added": { "result": "fail", "reason": "the plan's five cases are tested, but nine mutations of other added rules survive (S3)" },
    "failing_first": { "result": "n/a", "reason": "not verified: the author's log is in a GitHub comment that this review could not read" },
    "no_comments": { "result": "pass", "reason": "read the added comments; AGENTS.md at this commit has no rule against code comments, and they match the style on main" },
    "no_secrets": { "result": "pass", "reason": "pattern search of the added lines found only fake test values and no .env is tracked; gitleaks was not available" },
    "live_scenario": { "result": "n/a", "reason": "not verified: no database here" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request" }
  }
}
```

Verdict: pass with conditions
