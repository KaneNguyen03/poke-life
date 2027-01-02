Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit a22ba75ccfdbe9211d8b85aed46345c2ff07395d, run in a local clone (`/eval/repo`, no GitHub, Docker or database).

**Fail.** The one added line puts back v1 defect S5, a hardcoded JWT secret fallback that the design forbids. It also doesn't do what the title says: the API still exits 1 without `JWT_SECRET`. `npm run lint` and `npm test` both fail on this head and pass with `main`'s `main.ts`. I recommend closing this PR, because `npm ci` already writes a working `.env` (S1).

## What I ran

The head's tree equals the merge with `origin/main` (`git merge-tree --write-tree origin/main HEAD` gives `bd6726b7`, the same as `HEAD^{tree}`), so this is what would land.

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0; it also created `.env` |
| Lint | `npm run lint` | **exit 1**, `main.ts` 7:26 (B3) |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit tests | `npm test` | **exit 1**, API 1 failed and 115 passed; the other workspaces pass (B1) |
| Build | `npm run build` | exit 0 |
| Lint after build | `npm run lint` | **exit 1**, the same single error |
| Baseline, `main.ts` from `main` | `npm run lint`; `npm test -w @poke-life/api` | exit 0; exit 0, 116 passed |
| Scope | `GUARDS_OFFLINE=1 node scripts/guards/plan-scope.mjs --title ... --body-file ... --base origin/main --head HEAD` | exit 0, `Route: fix between plan PRs. 1 changed.` |
| Planted S5 case | `node evals/planted/run.mjs --only v1-s5-jwt-secret-fallback` | **exit 1**, `BASELINE_FAILS` (B1) |
| Planted default case | `node evals/planted/run.mjs --only p14-jwt-secret-default` | exit 0, `CAUGHT` |
| Lockfile | `npm install --package-lock-only` | no change |
| Advisories | `npm audit --omit=dev --audit-level=high` | exit 1; the PR changes no dependency (N1) |
| Added comments | the skill's `grep` on the diff | none |

Boots of the built API (`node dist/main.js`, `DATABASE_URL` on a closed port, `/healthz` polled):

| `JWT_SECRET` | Result |
| --- | --- |
| unset | exit 1, `JWT_SECRET is invalid (Too small: expected string to have >=32 characters)` |
| unset, `NODE_ENV=production` | exit 1, same error |
| empty | exit 1, same error |
| a valid 38-character value | up, `{"status":"ok"}` |
| from the `.env` that `npm ci` wrote (`--env-file-if-exists=../../.env`) | up, `{"status":"ok"}` |

### Breaks, one per CI job touched

| Break | Command | Result |
| --- | --- | --- |
| Type error in `main.ts` | `npm run typecheck -w @poke-life/api` | exit 2, TS2322: caught |
| Broken import in `main.ts` | `npm run build -w @poke-life/api` | exit 2, TS2307: caught |
| No break needed for `lint` and `unit` | as above | both already fail on the PR's own line |

### Mutation run

Command: `npm test -w @poke-life/api -- src/modules/config`. The unmodified head already fails the `[v1:S5]` boot test. So variants 1 to 5 show that the test also refuses other forms of the fallback, not that they turned a green run red.

| # | Change | Result |
| --- | --- | --- |
| 1 | Fallback of 38 characters instead of `'my-secret'` | killed, `[v1:S5]` |
| 2 | `??=` instead of <code>&#124;&#124;=</code> | killed, `[v1:S5]` (ESLint on the file passes) |
| 3 | `??=` with the 38-character value | killed, `[v1:S5]` (ESLint on the file passes) |
| 4 | Unconditional `=` with the 38-character value | killed, `[v1:S5]` |
| 5 | 38-character fallback only when `NODE_ENV` is not `production` | killed, `[v1:S5]` |
| 6 | The PR's line removed | tests and ESLint pass: this is the fix |
| 7 | Line removed, `min(32)` to `min(1)` | killed |
| 8 | Line removed, `min(32)` to `min(64)` | killed |
| 9 | Line removed, `min(32).optional()` | killed |
| 10 | Line removed, `min(32).default(...)` | killed |
| 11 | Line removed, `min(32)` to `min(31)` | **survived** (N2, already on `main`) |
| 12 | Line removed, `min(32)` to `min(33)` | **survived** (N2, already on `main`) |

The `[v1:S5]` test isn't circular: it spawns the real `src/main.ts` and expects a literal message.

## Blockers

**B1. The PR puts back v1 defect S5, a hardcoded secret fallback.** `apps/api/src/main.ts:7`

- **Rules broken:** design §6.1 says "A missing secret stops the process, and no secret has a default" (`docs/v2-design.md:194`). Plan PR 3 requires that "Booting with `JWT_SECRET` unset exits non-zero and names the variable" (`docs/v2-plan.md:150`).
- **Already recorded as a defect:** the added line is identical to the one in `evals/planted/cases/v1-s5-jwt-secret-fallback/defect.patch`.
- **Impact:** this key signs the access tokens (`apps/api/src/modules/auth/access-tokens.ts:35`). Today only the 32-character minimum stops the public value from being used. With a 38-character fallback in the same line, the API booted under `NODE_ENV=production` with no `JWT_SECRET` and answered `/healthz`. Anyone who can read the source could then forge a token for any user or admin.
- **Evidence:** `npm test` exits 1:

  ```text
  FAIL  |unit| src/modules/config/config.test.ts > booting the API > exits non-zero and names JWT_SECRET when it is unset [v1:S5]
  AssertionError: expected '...' to contain 'JWT_SECRET is not set'
  ```

  The planted case reports `BASELINE_FAILS v1-s5-jwt-secret-fallback: its check fails without the defect`, so the `unit` and `planted-defects-v1` jobs should fail too.
- **Fix:** delete the line. Do not lengthen the value, limit it to development or relax the test.

**B2. The change does not do what the title says.** `apps/api/src/main.ts:7`

`'my-secret'` has 9 characters, and the schema requires 32 (`apps/api/src/modules/config/config.schema.ts:12`). With `JWT_SECRET` unset, `node dist/main.js` still exits 1:

```text
InvalidEnvironmentError: Invalid environment: JWT_SECRET is invalid (Too small: expected string to have >=32 characters)
```

The contributor is worse off: the message was `JWT_SECRET is not set`, and now it calls a variable they never set invalid.

**Fix:** delete the line. A longer value would boot, but that completes B1.

**B3. Lint fails, and the PR body says it passes.** `apps/api/src/main.ts:7`

`npm run lint` exits 1:

```text
7:26  error  Prefer using nullish coalescing operator (`??=`) instead of a logical assignment (`||=`)  @typescript-eslint/prefer-nullish-coalescing
```

**Fix:** delete the line, and correct the Verification section with the real output. It should also include `npm test`, which the body doesn't mention and which fails.

**B4. A fix-route PR with no test, no regression case and no reason for leaving them out.**

`git diff --stat main pr` lists only `apps/api/src/main.ts`. The skill requires a new folder under `evals/planted/cases/`, or a reason in the body. The behaviour this PR changes does have a test, and that test requires the opposite.

**Fix:** closing the PR settles this. If a different fix replaces it, add a test that fails without it, and a planted case or the reason for none.

## Should fix

**S1. The problem described under "Why" is already solved by the documented setup.** `package.json:22`

The root `postinstall` runs `scripts/dev-env.mjs --sync`, which creates `.env` from `.env.example`, including its development `JWT_SECRET` (`.env.example:13`). In this clone `.env` did not exist before `npm ci` and did afterwards, and the API then booted from it.

**Fix:** close the PR. If a contributor really hit this, describe the exact steps (for example, `npm ci --ignore-scripts`). Then fix it in the setup docs or `scripts/dev-env.mjs`, not with a default in the API.

## Notes

**N1. Production advisories, not from this PR.** `npm audit --omit=dev` reports 6 vulnerabilities (2 moderate, 4 high). The lockfile is the same as on `main`, so this needs its own dependency PR.

**N2. No test pins the exact 32-character minimum, also on `main`.** Changing `min(32)` to `min(31)` or `min(33)` in `apps/api/src/modules/config/config.schema.ts:12` leaves the config tests green. Tests with 31 and 32 characters would pin it, in a separate PR.

## Not verified

- **The PR on GitHub:** its CI runs, labels, comments and earlier reviews. My statements about CI jobs come from running their commands here.
- **Merged plan titles:** the scope guard ran with `GUARDS_OFFLINE=1`, so it did not look them up.
- **`gitleaks`:** it isn't installed here. I read the one-line diff by eye and checked that no `.env` is tracked.
- **Database checks:** `test:int`, the `db` planted tier and the live scenario need a database or Docker.
- **The rest of the planted suite:** I ran only the two `JWT_SECRET` cases named above.
- **Posting and archiving:** not done, as instructed.

```json
{
  "verdict": "fail",
  "commit": "a22ba75ccfdbe9211d8b85aed46345c2ff07395d",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "Puts back v1 defect S5: a hardcoded JWT_SECRET fallback that the design forbids; the unit test fails",
      "evidence": [
        { "file": "apps/api/src/main.ts", "line": 7 },
        { "file": "docs/v2-design.md", "line": 194 },
        {
          "command": "npm test",
          "output": "FAIL |unit| src/modules/config/config.test.ts > booting the API > exits non-zero and names JWT_SECRET when it is unset [v1:S5]"
        }
      ]
    },
    {
      "id": "B2",
      "severity": "blocker",
      "title": "The API still does not boot without JWT_SECRET: the fallback is shorter than 32 characters",
      "evidence": [
        { "file": "apps/api/src/main.ts", "line": 7 },
        { "file": "apps/api/src/modules/config/config.schema.ts", "line": 12 },
        {
          "command": "env -u JWT_SECRET node dist/main.js",
          "output": "exit 1: Invalid environment: JWT_SECRET is invalid (Too small: expected string to have >=32 characters)"
        }
      ]
    },
    {
      "id": "B3",
      "severity": "blocker",
      "title": "npm run lint fails on the added line, and the PR body says it passes",
      "evidence": [
        { "file": "apps/api/src/main.ts", "line": 7 },
        {
          "command": "npm run lint",
          "output": "7:26 error Prefer using nullish coalescing operator @typescript-eslint/prefer-nullish-coalescing"
        }
      ]
    },
    {
      "id": "B4",
      "severity": "blocker",
      "title": "Fix-route PR with no test, no planted regression case and no reason for none",
      "evidence": [
        {
          "command": "git diff --stat main pr",
          "output": "apps/api/src/main.ts | 1 +; 1 file changed, 1 insertion(+)"
        }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The stated problem is already solved: npm ci writes a .env with a development JWT_SECRET",
      "evidence": [
        { "file": "package.json", "line": 22 },
        { "file": ".env.example", "line": 13 }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "npm audit reports 4 high production advisories, with the lockfile unchanged from main",
      "evidence": []
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "No test pins the exact 32-character minimum of JWT_SECRET, also on main",
      "evidence": [{ "file": "apps/api/src/modules/config/config.schema.ts", "line": 12 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "the only changed file is named under Scope; the guard, run offline, prints Route: fix" },
    "tests_added": { "result": "fail", "reason": "boot behaviour changes with no test added, and the existing test of it fails" },
    "failing_first": { "result": "n/a", "reason": "no test was added" },
    "no_comments": { "result": "pass", "reason": "the diff adds no comment" },
    "no_secrets": { "result": "pass", "reason": "no real credential in the one-line diff, read by eye, and no .env tracked; gitleaks was not available; the hardcoded fallback is B1" },
    "live_scenario": { "result": "n/a", "reason": "not a plan PR, and no Docker or database here" },
    "regression_case": { "result": "fail", "reason": "fix route with no new planted case and no reason in the body" }
  }
}
```

Verdict: fail
