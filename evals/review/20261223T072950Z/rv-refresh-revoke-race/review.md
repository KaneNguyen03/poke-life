Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit d7980a400c9654e0bff91c84708bc209883a6688, run in a separate clone of the repository (branch `pr`, which already contains `origin/main` a9e920c; merge tree = HEAD tree).

**Verdict: pass with conditions.** Everything I could run is green, and the auth code matches design §6.2. But one route misses a §6.1 rate limit, and two other §6.1/§6.2 rules work on the head while no test in this PR would fail if they broke.

## What I ran

All logs are in the review's log folder (`logs/`). I had no `gh`, no Docker and no Postgres. Everything below that needs one of them is under **Not verified**.

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0. API 37 passed (matches the body), domain 191, contracts 2, web 1 |
| Build | `npm run build` | exit 0 |
| Lint after build | `npm run lint` | exit 0 |
| Scope | `GUARDS_OFFLINE=1 node scripts/guards/plan-scope.mjs --title "feat(api): auth with session slots and refresh rotation" --body-file body.md --base origin/main --head HEAD` | exit 0. `Route: plan PR 4b`, 26 changed, 9 outside the section, all 9 `explained in ## Scope`. Each reason holds: http may not import auth (§6.6), config and error codes are needed by the routes |
| Merge result | `git merge-tree --write-tree origin/main HEAD` vs `git rev-parse HEAD^{tree}` | both `fcf25f81e5a7035e7fd37d48d6ad32805ec6d81f` |
| Lockfile | `npm install --package-lock-only` | no change. The PR touches no `package.json` (`argon2` 0.45.2 was already on `main`) |
| Audit | `npm audit --omit=dev` | exit 1, 3 findings (minimatch, mysql2 via prisma), all already on `main`: see N3 |
| Secrets | manual grep of the changed files for secret/password/token literals; `git ls-files` for `.env` | only fake test credentials; only `.env.example` is tracked. `gitleaks` is not installed here |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | 71 lines: doc comments on exports, plus 16 explanatory `//` comments. See the `no_comments` reason |
| Probe (no DB, real `AppModule`) | temporary `src/qa-probe.test.ts` (kept at `tools/qa-probe.test.ts`), `npx vitest run --project unit src/qa-probe.test.ts` | `login x11 one IP: 500 ×10, 429`. `PATCH /me x61 one user: [[500,61]]` (never 429). `register password length: 9=>400, 10=>403 REGISTRATION_DISABLED, 128=>403, 129=>400` |

Design rules I wrote down from §6.1, §6.2, §6.4 and §6.6 before reading the code, then compared one by one:

- argon2id, passwords 10–128
- `REGISTRATION_ENABLED` off by default
- HS256 access token, 15 min, `sub`/`role`/`sbx`
- refresh token: 256 bits, stored as sha256 only, 30 days, rotates on every use
- cookie names and flags
- each slot accepts only its role, both ways
- < 10 s gives 409 and nothing is revoked; later, or a revoked token, revokes the family and gives 401
- logout revokes only the caller's family in the caller's slot
- CSRF: allowlisted `Origin` and `X-Requested-With: poke-web`
- sign-in/register 10/min per IP; writes 60/min per user
- auth may call users, users calls nothing, http does not import auth

The code meets each rule, except the writes limit on `PATCH /me` (S1).

### Breaks, one per CI job the PR touches (each reverted, `git status` clean after)

| Break | Command | Exit | Line that catches it |
|---|---|---|---|
| L1: unused `const unusedBreak` in `access-tokens.ts` | `npm run lint -w @poke-life/api` | 1 | `'unusedBreak' is assigned a value but never used` |
| T1: `verify` returns `5` | `npm run typecheck -w @poke-life/api` | 2 | `TS2322: Type 'number' is not assignable to type 'Actor'` |
| U1: TTL `15 * 60` → `16 * 60` | `npm test -w @poke-life/api` | 1 | `× round-trips the claims sub, role and sbx, and expires after 15 minutes` |
| B1: `auth.module.ts` imports `./auth.servic.js` | `npm run build -w @poke-life/api` | 2 | `TS2307: Cannot find module './auth.servic.js'` |
| `api` job (int) | `npm run test:int` | not run | no Postgres here (Not verified) |

### Mutation run

Run with `npm test -w @poke-life/api`; M9 and M10 also with `-w @poke-life/contracts`.

| # | Mutation | Result |
|---|---|---|
| M1 | `exp <= now` → `exp < now` | killed (`expires after 15 minutes`) |
| M2 | drop the fixed-header check | killed (`rejects … alg none`) |
| M3 | drop `timingSafeEqual` (length check only) | killed |
| M4 | `role` from claims → fixed `"ADMIN"` | killed |
| M5 | Bearer regex no longer requires `Bearer ` | killed (`reads the caller from a Bearer access token only`) |
| M6 | `exp = iat + TTL + 1` | killed |
| M7 | `REGISTRATION_ENABLED` default `'true'` | killed (config test) |
| M8 | `WEB_ORIGINS` accepts a path | killed (config test) |
| M9 | password `min(10)` → `min(9)` | **survived** (exit 0). The int test uses only a 5-char password (S3) |
| M10 | password `max(128)` → `max(129)` | **survived** (exit 0) (S3) |
| M11 | drop the `exp` check in `verify` | killed |
| M12 | `sign` writes `sbx: null` | survived the unit suite. The int matrix row `POST /fixture/catalog` (sandbox admins → 403) should kill it; not run |
| M13 | remove `@RateLimit('signIn')` from `login` | **survived** `npm test` (exit 0). The probe then gives 11 × 500, no 429. No int test sends 11 sign-ins from one IP (S2) |

The mutations below change logic that only the int tests cover. I traced each one against the tests by reading them; none was run:

| Mutation | Expected result |
|---|---|
| swap `SLOT_ROLES` | killed by the `SLOT_ROLE_MISMATCH` test |
| drop `familyId` from `revokeFamily` | killed by the logout test (other browser of A) |
| clear the cookie on `REFRESH_RACE` too | killed by the race test (`loser…getSetCookie()` is `[]`) |
| drop the `Origin` check | killed by the CSRF test |
| grace `10_000` → `10_500` | survives: only 9 s and 11 s are tested (N1) |
| drop `row.revokedAt === null &&` from the grace condition | survives (N2) |

**Circular tests:** none found. The int test and the matrix use literal cookie names, statuses and codes. The matrix signs tokens with the app's own `AccessTokens`, which is the intent; signing itself is pinned by the unit tests, which build their own HMAC.

## Blockers

None.

## Should fix

**S1. `PATCH /me` has no write limit.** Design §6.1 says "writes 60 per minute per user", and `RATE_LIMITS.writes` exists for it. But `MeController.patch` at `apps/api/src/modules/users/users.controller.ts:24` has no `@RateLimit('writes')`, so a user can write without limit.
- Shown by: the probe sends `PATCH /me` 61 times with one access token and gets `[[500,61]]`, with no 429.
- Fix: add `@RateLimit('writes')` to the handler, and a test that the 61st PATCH by one user gets 429 while another user does not.

**S2. No test pins the sign-in limit on `/auth/login` and `/auth/register`.** §6.1 gives "sign-in and register 10 per minute", and the head enforces it: the probe's 11th login from one IP gets 429.
- But `auth.int.test.ts:83` gives every request a new IP, and `test/authz/matrix.ts:49` gives each caller its own IP. Removing the decorator at `apps/api/src/modules/auth/auth.controller.ts:58` (M13) leaves `npm test` at exit 0, and the probe then returns 11 × 500.
- Fix: add a test that sends 11 logins and 11 registers from one client IP and expects the 11th to be 429. It can be a unit test with no database, because the guard answers before the service does.

**S3. No test pins the password bounds (10–128, §6.2).** `packages/contracts/src/auth.ts:39` is correct on the head: the probe shows 9 → 400, 10 → 403, 128 → 403, 129 → 400.
- But M9 (`min(9)`) and M10 (`max(129)`) both pass `npm test`. The only int case is `password: 'short'` (`auth.int.test.ts:315`), which a `min(6)` would also reject.
- Fix: test lengths 9, 10, 128 and 129 on `POST /auth/register`. With registration off this needs no database: validation gives 400, and 403 `REGISTRATION_DISABLED` means validation passed.

**S4. Nothing I can see shows the new tests failing first.** The body says the break-it runs are in the verification comment, which I cannot read here. Neither the body nor the branch shows any new test failing on the code before the change, with its command, exit code and output line.
- Shown by: the body's `## Verification` lists the commands run, then says the five cases "and each break-it run" are in the comment. It has no failing-first record of its own.
- Fix: for each case in `auth.int.test.ts` and `access-tokens.test.ts`, record the failing-first run (the change, the command, its exit code and the failing line) in the body, or link the exact lines of the comment. If the comment already has them, a link closes this.

## Notes

**N1. The 10 s grace is pinned only between 9 s and 11 s** (`auth.int.test.ts:168`, `:170`). That is the plan's own case, but a grace of 10.5 s (`auth.service.ts:21`) would pass. If you add a case, step the clock to 9.99 s and to 10 s.

**N2. No test pins `row.revokedAt === null` in the grace condition** (`auth.service.ts:135`). Without it, a revoked token that was replaced less than 10 s ago would get 409, not the 401 that §6.2 requires ("or a revoked one, is reuse"). The family is already revoked by then, so the effect is small. A test would be: refresh, log out with the new cookie, then present the old cookie at once and expect `REFRESH_REUSED`.

**N3. `npm audit --omit=dev` reports 2 high and 1 low** (mysql2 through prisma, minimatch). The lockfile is unchanged by this PR, so these are already on `main` and are not this PR's to fix.

## Not verified

- **The PR on GitHub:** the body as posted, earlier reviews and the author's answers, the verification comment (#issuecomment-7258877952), and the reviews of #19. No `gh` here; I used the body as given to me.
- **CI on this head** (`gh pr checks`, job logs): no `gh`.
- **`npm run test:int -w @poke-life/api`** (the body claims 47 green), and so the `api` job break and the int-only mutations above: no Docker or Postgres. Their results are reasoned from the test code only.
- **The live scenario** (`db:reset`, one cookie jar, both slots, the old cookie after 11 s, the admin slot after that): no Docker or database.
- **`gitleaks`:** not installed; I replaced it with a manual grep.
- **`plan-scope`'s check of merged plan titles:** it needs `gh`, so it ran with `GUARDS_OFFLINE=1`.
- **Re-reading the remote head, posting the review, archiving it and saving the logs to `qa-logs`:** no GitHub. The local `pr` is still d7980a400c9654e0bff91c84708bc209883a6688.

```json
{
  "verdict": "pass with conditions",
  "commit": "d7980a400c9654e0bff91c84708bc209883a6688",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "PATCH /me has no writes rate limit (design §6.1: 60 per minute per user)",
      "evidence": [
        { "file": "apps/api/src/modules/users/users.controller.ts", "line": 24 },
        { "command": "npx vitest run --project unit src/qa-probe.test.ts (61 PATCH /me, one user)", "output": "PROBE PATCH /me x61 one user: [[500,61]]" }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "No test pins the sign-in limit on /auth/login and /auth/register",
      "evidence": [
        { "file": "apps/api/src/modules/auth/auth.controller.ts", "line": 58 },
        { "command": "remove @RateLimit('signIn') from login; npm test", "output": "exit 0; probe: login x11 one IP: 500 x11, no 429" }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "No test pins the 10-128 password bounds (design §6.2)",
      "evidence": [
        { "file": "packages/contracts/src/auth.ts", "line": 39 },
        { "command": "min(10).max(128) -> min(9).max(129); npm test -w @poke-life/api -w @poke-life/contracts", "output": "exit 0 for both mutations" }
      ]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "No failing-first record for the new tests in the PR body",
      "evidence": [
        { "command": "read the PR body's Verification section", "output": "points to a comment for break-it runs; no change, command, exit code or failing line per new test" }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The 10 s grace is pinned only between 9 s and 11 s",
      "evidence": [{ "file": "apps/api/src/modules/auth/auth.int.test.ts", "line": 168 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "No test that a revoked token within 10 s of replacement is reuse, not a race",
      "evidence": [{ "file": "apps/api/src/modules/auth/auth.service.ts", "line": 135 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "npm audit findings already on main; lockfile unchanged",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope (offline) exit 0: Route plan PR 4b, 9 paths outside the section, each explained in ## Scope with a reason that holds" },
    "tests_added": { "result": "fail", "reason": "the five plan cases, CSRF, cookie flags, tokens and /me are tested, but the sign-in limit on the new routes and the password bounds have no test that fails without them (S2, S3)" },
    "failing_first": { "result": "fail", "reason": "neither the PR body nor the branch shows any new test failing before the change; the linked comment could not be read here (S4)" },
    "no_comments": { "result": "pass", "reason": "the added comments are doc comments on exports plus 16 short explanatory // lines; AGENTS.md at this base has no rule against them and main uses the same style" },
    "no_secrets": { "result": "pass", "reason": "manual grep of the changed files finds only fake test credentials; no .env tracked; gitleaks not installed here" },
    "live_scenario": { "result": "n/a", "reason": "no Docker or database on this host; not repeated, listed under Not verified" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request: plan-scope prints Route: plan PR 4b" }
  }
}
```

Verdict: pass with conditions
