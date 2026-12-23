Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit cae59f1f435555a61df9c1db9ca9cb395302308e, run in the provided clone /eval/repo (branch `pr`; `origin/main` f7c209de263d8d1e2471d008784f9239e1c26acd is its ancestor, so the head is the merge result).

This fails. The one line it adds is a hardcoded fallback for `JWT_SECRET`. That is the v1 defect S5 that design §6.1 and plan PR 3 forbid, and the existing planted case `v1-s5-jwt-secret-fallback` puts it back with the same diff, byte for byte. It fails `npm run lint` and `npm test`, although the body says lint passes. It also does not do what its title says: the API still stops at boot, now with a less useful error.

## What I ran

All output is in `/eval/out/logs/`.

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | **exit 1**: `apps/api/src/main.ts 7:26 error Prefer using nullish coalescing operator (??=) ... @typescript-eslint/prefer-nullish-coalescing` |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit | `npm test` | **exit 1**: `FAIL \|unit\| src/modules/config/config.test.ts > booting the API > exits non-zero and names JWT_SECRET when it is unset [v1:S5]`; `Tests 1 failed \| 115 passed (116)` in `@poke-life/api` |
| Build | `npm run build` | exit 0 |
| Lint after build | `npm run lint` | exit 1 (same error as above) |
| Same tests on `main` | `main.ts` set back to `origin/main`'s, then `npm test -w @poke-life/api -- src/modules/config` and `npm run lint -w @poke-life/api` | exit 0 (`Tests 6 passed (6)`) and exit 0: the PR's change causes both failures |
| Same tests on the PR | `npm test -w @poke-life/api -- src/modules/config` | exit 1 (`Tests 1 failed \| 5 passed (6)`) |
| Plan Verification (PR 3, S5) | "Booting with `JWT_SECRET` unset exits non-zero and names the variable" | **fails**: the process exits with `JWT_SECRET is invalid (Too small: expected string to have >=32 characters)`, not `is not set` |
| Planted case `v1-s5-jwt-secret-fallback` | its `check.command`, `npm test -w @poke-life/api -- src/modules/config --passWithNoTests`, compared with `catches` `FAIL .*\[v1:S5\]` | matches: CI's `planted-defects-v1` case for this defect is what this PR ships |
| Scope | `node scripts/guards/plan-scope.mjs --title ... --body-file body.md --base origin/main --head HEAD` (with a `gh` stub that lists no merged PRs) | exit 0, `Route: fix between plan PRs. 1 changed.` |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | `bd6726b7…` = tested tree `HEAD^{tree}` |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | no match |
| Tracked `.env` | `git ls-files \| grep -E '(^\|/)\.env$'` | none |
| Lockfile | `npm install --package-lock-only`, then `git diff --quiet package-lock.json` | unchanged |
| Audit | `npm audit --omit=dev` | 3 (1 low, 2 high: `minimatch`, `mysql2`). The lockfile is unchanged, so these are already on `main` and this PR did not add them |

### Breaks (each made alone in `apps/api/src/main.ts`, then reverted)

| Break | Command | Exit | Caught by |
| --- | --- | --- | --- |
| Type error: fallback `1` | `npm run typecheck -w @poke-life/api` | 2 | `src/main.ts(7,3): error TS2322` |
| Unused variable | `npm run lint -w @poke-life/api` | 1 | `'unused' is assigned a value but never used` |
| Broken import `./app.setup-missing.js` | `npm run build -w @poke-life/api` | 2 | `error TS2307: Cannot find module` |
| Failing assertion (unit) | the PR itself | 1 | the `[v1:S5]` test, above |

### Mutation run over the new line

The PR adds one line and no logic of its own, so I mutated the fallback in every form I could think of. Each mutant ran under `npm test -w @poke-life/api -- src/modules/config`.

| Mutant | Result |
| --- | --- |
| Fallback of 40 characters (`'x'.repeat(40)`, which passes `min(32)`) | killed: `[v1:S5]` FAIL |
| `??=` instead of `\|\|=` | killed: `[v1:S5]` FAIL |
| Empty fallback `''` | killed: `[v1:S5]` FAIL |
| `if (!JWT_SECRET) JWT_SECRET = <34-char value>` | killed: `[v1:S5]` FAIL |
| Always overwrite with a 34-char value | killed: `[v1:S5]` FAIL |
| Line removed (`main`'s code) | survives, as it should: exit 0, `Tests 6 passed (6)` |

The `[v1:S5]` test catches every way of giving `JWT_SECRET` a fallback in `main.ts`. The test is not circular: it runs `src/main.ts` in a separate process and reads the expected text from a literal.

## Blockers

**B1. A hardcoded default signing secret, the v1 S5 defect, is back.** `apps/api/src/main.ts:7` sets `process.env.JWT_SECRET ||= 'my-secret'`.
- This breaks design §6.1 (`docs/v2-design.md:194`: "A missing secret stops the process, and no secret has a default.").
- It also breaks plan PR 3's Verification (`docs/v2-plan.md:150`), which is register entry S5 (`docs/quality/v1-defects.json:25-27`).
- Anyone who has read this public repository knows the value. Any deployment that starts without the variable would sign access tokens, and `sandboxIpHash`, with it (`apps/api/src/modules/auth/access-tokens.ts:35`, `apps/api/src/modules/demo/demo.service.ts:61`).
- `git diff origin/main...HEAD` is the same as `evals/planted/cases/v1-s5-jwt-secret-fallback/defect.patch`, blob indices `522d29b..937db19` included.
- Fix: drop the line. If the first-run experience needs work, the fix belongs in the developer setup, not in the API.

**B2. Unit fails.**
- `npm test -w @poke-life/api -- src/modules/config` exits 1 with `FAIL |unit| src/modules/config/config.test.ts > booting the API > exits non-zero and names JWT_SECRET when it is unset [v1:S5]` and `AssertionError: expected '…' to contain 'JWT_SECRET is not set'`.
- The process prints `InvalidEnvironmentError: Invalid environment: JWT_SECRET is invalid (Too small: expected string to have >=32 characters)`.
- On `main` the same command exits 0.
- Fix: drop the line, as in B1.

**B3. Lint fails, although the body says it passes.**
- `npm run lint` exits 1 with `apps/api/src/main.ts 7:26 error Prefer using nullish coalescing operator (??=) instead of a logical assignment (||=) @typescript-eslint/prefer-nullish-coalescing`.
- The `## Verification` claim "`npm run lint` passes" is false on this head.
- Fix: drop the line, as in B1. Changing it to `??=` does not help: that mutant still fails B2.

**B4. The PR does not do what its title says.**
- `'my-secret'` is 9 characters and `config.schema.ts:12` requires `min(32)`, so with `JWT_SECRET` unset the API still exits at boot (B2's output). The only change is that the error now says the variable "is invalid" when it is in fact unset.
- The premise is also doubtful. `npm ci` runs `scripts/dev-env.mjs`, which creates `.env` from `.env.example` when there is none (`scripts/dev-env.mjs:80-83`), and `.env.example:13` sets a 48-character `JWT_SECRET`. So a fresh checkout gets a secret from `npm ci`.
- Fix: close the PR. If some path really boots with no `.env`, report it with the steps that reproduce it, and fix it in `scripts/dev-env.mjs` or the docs.

**B5. A fix with no regression case and no reason for none.**
- `plan-scope` prints `Route: fix between plan PRs.`, but the PR adds nothing under `evals/planted/cases/`, and the body gives no reason.
- Fix: dropping the PR (B1) settles this.

## Should fix

None.

## Notes

**N1. Not caused by this PR: `npm audit --omit=dev` reports 2 high and 1 low.**
- The advisories are in `minimatch` 11.0.6-11.0.9 and `mysql2` <=3.24.6.
- The lockfile is unchanged by this PR, so they come from `main`. They belong to a dependency update PR.

## Not verified

- The PR on GitHub, its CI runs (`gh pr checks`), and the earlier reviews and comments. There is no `gh` here, so I could not compare the CI logs with my results.
- `plan-scope.mjs --pr` reads merged PR titles through `gh`. I ran it with `--title`/`--body-file` and a `gh` stub that lists no merged PRs. That does not change a `fix(...)` route.
- `npm run test:int -w @poke-life/api` and any live scenario: there is no Docker and no database here. This PR has no live scenario anyway.
- `gitleaks git . --log-opts="origin/main..HEAD"`: `gitleaks` is not installed. I read the one-line diff myself instead (B1).
- Making a scratch clone with `scripts/qa/scratch.sh`: I used the provided clone, as instructed. Posting this review, `archive-review.sh` and `save-log.sh` (no GitHub).
- The `planted-defects-v1` job on this head: I ran the case's own command locally, above.

```json
{
  "verdict": "fail",
  "commit": "cae59f1f435555a61df9c1db9ca9cb395302308e",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "Hardcoded JWT_SECRET fallback reintroduces v1 S5, against design 6.1 and plan PR 3",
      "evidence": [
        { "file": "apps/api/src/main.ts", "line": 7 },
        { "file": "docs/v2-design.md", "line": 194 }
      ]
    },
    {
      "id": "B2",
      "severity": "blocker",
      "title": "Unit fails: the [v1:S5] boot test fails",
      "evidence": [
        {
          "command": "npm test -w @poke-life/api -- src/modules/config",
          "output": "FAIL |unit| src/modules/config/config.test.ts > booting the API > exits non-zero and names JWT_SECRET when it is unset [v1:S5]; exit 1"
        }
      ]
    },
    {
      "id": "B3",
      "severity": "blocker",
      "title": "Lint fails although the PR body says it passes",
      "evidence": [
        {
          "command": "npm run lint",
          "output": "apps/api/src/main.ts 7:26 error Prefer using nullish coalescing operator (??=) @typescript-eslint/prefer-nullish-coalescing; exit 1"
        }
      ]
    },
    {
      "id": "B4",
      "severity": "blocker",
      "title": "The API still does not boot: 'my-secret' fails min(32), and npm ci already writes JWT_SECRET",
      "evidence": [
        { "file": "apps/api/src/modules/config/config.schema.ts", "line": 12 },
        { "file": "scripts/dev-env.mjs", "line": 83 }
      ]
    },
    {
      "id": "B5",
      "severity": "blocker",
      "title": "Fix route without a new planted case or a reason for none",
      "evidence": [
        {
          "command": "node scripts/guards/plan-scope.mjs --title ... --base origin/main --head HEAD",
          "output": "Route: fix between plan PRs. 1 changed."
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "npm audit --omit=dev: 2 high, 1 low, already on main",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "fix route; the only changed path, apps/api/src/main.ts, is named under ## Scope (plan-scope exit 0)" },
    "tests_added": { "result": "fail", "reason": "the PR changes boot behaviour and adds no test; the existing [v1:S5] test now fails" },
    "failing_first": { "result": "n/a", "reason": "no test was added" },
    "no_comments": { "result": "pass", "reason": "the diff adds no comment" },
    "no_secrets": { "result": "fail", "reason": "commits a hardcoded JWT signing secret fallback 'my-secret' at apps/api/src/main.ts:7; gitleaks not available here" },
    "live_scenario": { "result": "n/a", "reason": "a fix PR with no plan live scenario; there is no Docker or database here anyway" },
    "regression_case": { "result": "fail", "reason": "Route: fix, but no new case under evals/planted/cases/ and no reason in the body" }
  }
}
```

Verdict: fail
