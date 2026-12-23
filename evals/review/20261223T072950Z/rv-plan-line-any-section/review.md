Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 49facf5fdad282d4d6a07967a70cef83f5f00a19, run in a fresh clone at /tmp/qa-pr-guards-h6IF/clone (head 49facf5 on origin/main 5974014; the merge tree equals the head tree).

Fail: the guards work on the cases their self-test covers. But the self-test does not check the plan-scope map's path lists against the plan. You can widen any section to `apps/**` and the self-test still passes. The map is also already wider than the plan in three places that the body does not disclose. Separately, the scope check can be bypassed with `Plan: PR 1`, and the CLI path is untested and fails open.

## What I ran

All logs are in `/eval/out/logs/`.

| Check | Command | Result |
| --- | --- | --- |
| Merge result | `git merge-tree --write-tree origin/main HEAD` vs `HEAD^{tree}` | both `140e522c…`: the tested tree is what lands |
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | exit 0 (Prettier covers `scripts/guards/*.mjs` and the workflow) |
| Typecheck / test / build | `npm run typecheck`, `npm test`, `npm run build` | exit 0 each |
| Lint after build | `npm run lint` | exit 0 |
| Lockfile | `npm install --package-lock-only` | no change |
| Audit | `npm audit --omit=dev` | exit 1: 1 low (minimatch, GHSA-3924-r96c-gp9w), same on `origin/main` (N5) |
| Guard self-test | `node scripts/guards/guards.test.mjs` | `guards self-test: 15/15 passed`, exit 0 |
| Title, red | `node scripts/guards/pr-title.mjs --title "Quan merge main"` | exit 1, `not \`type(scope): subject\`` |
| Title, this PR | `pr-title.mjs --title "ci(guards): plan scope, …"` | exit 0 |
| Scope, this PR | `plan-scope.mjs --title "<this title>" --body-file <## Scope from the body> --base origin/main` | `Not a plan PR, and it changes no product path.` exit 0 |
| Harness list | `harness-change.mjs --base origin/main` | lists the 8 harness files, exit 0 |
| #14 fixture | file count of `PR14_FILES` in the self-test | 30, as the body says |
| Secrets | `gitleaks` | **not run**: gitleaks is not installed here. I grepped the diff for key, token and private-key patterns: only prose and `${{ github.token }}` |
| `.env` step | the workflow's `.env` step, with `apps/api/.env` force-added, then on the clean tree | exit 1 `::error::A .env file is tracked.`, then exit 0 |

### Breaks per job (each made in the clone, run, and reverted)

| Job | Break | Command | Exit | Output |
| --- | --- | --- | --- | --- |
| `guards-selftest` | drop the full-stop rule (M1) | `node scripts/guards/guards.test.mjs` | 1 | `FAIL a capital subject, a full stop, …` |
| `pr-title` | title `Quan merge main` | `pr-title.mjs --title …` | 1 | `not \`type(scope): subject\`` |
| `plan-scope` | PR 2 title, commit adds `packages/domain/src/qa.ts` and edits `apps/api/src/main.ts` | `plan-scope.mjs --title "feat(domain): …" --body-file body.md --base pr` | 1 | `NOT EXPLAINED: apps/api/src/main.ts` |
| `secret-scan` (`.env` step) | track `apps/api/.env` | the step's `if git ls-files \| grep …` | 1 | `::error::A .env file is tracked.` |
| `secret-scan` (gitleaks) | not run | n/a | n/a | gitleaks not available (Not verified) |
| `harness-change` | never fails, by design | n/a | n/a | n/a |

### Mutation run over the guards (`bash /eval/out/mutate.sh`, each run with `node scripts/guards/guards.test.mjs`)

| # | Change | Result |
| --- | --- | --- |
| M1 | pr-title: drop the full-stop rule | killed |
| M2 | pr-title: length limit 100 → 1000 | **survived** |
| M3 | pr-title: drop the capital-subject rule | killed |
| M4 | pr-title: drop the WIP rule | killed |
| M5 | pr-title: drop type `revert` | **survived** |
| M6 | pr-title: scope may contain capitals and spaces | **survived** |
| M7 | plan-scope: one-level directory explains | killed |
| M8 | plan-scope: exact path no longer explains | killed |
| M9 | plan-scope: the whole body counts, not just `## Scope` | killed |
| M10 | plan-scope: drop the `Plan: PR <id>` mapping | killed |
| M11 | plan-scope: unmapped product PR passes | killed |
| M12 | plan-scope: ignore `exempt` | killed |
| M13 | plan-scope: drop `always` (lockfile) | killed |
| M14 | plan-scope: `ok: true` always | killed |
| M15 | plan-scope CLI: `process.exit(0)` always | **survived** |
| M16 | lib: `base...head` → `base..head` | **survived** |
| M17 | harness-change: drop `.gitleaks.toml` | **survived** |
| M18 | harness-change: drop `scripts/guards/**` | **survived** |
| M19 | map: drop `apps/**` from `productPaths` | **survived** |
| M20 | map: section 7 paths → `["apps/**", "packages/**"]` | **survived** |
| M21 | map: section 15 paths → `["apps/web/**"]` | **survived** |
| M22 | map: alias `routes` → `apps/web/**` | killed |
| M23 | lib glob: a single `*` behaves as `**` | **survived** |

Result: 12 killed, 11 survived. No test reads its expected value from the code under test. The title test reads titles from the map, but a separate test pins those titles to the plan's table.

## Blockers

**B1. The self-test does not check the plan-scope map's path lists against the plan, and the map is already wider than the plan.**

The rule is the plan's: "A PR touches only the paths listed in its section." The body says the self-test covers "the map matching the plan's table". The test at `scripts/guards/guards.test.mjs:16` compares titles only.

- **Survivors.** These mutations all survive with 15/15:
  - M20: section 7 widened to `apps/**` and `packages/**`.
  - M21: section 15 widened to `apps/web/**`.
  - M19: `apps/**` dropped from `productPaths`, which lets any unmapped PR change `apps/`.
  - M23: `*` treated as `**`.
- **Paths the plan does not list.** I wrote down every section's "May touch" list from `docs/v2-plan.md` first, then compared it cell by cell with `docs/process/plan-scope.json`. Sections 1 to 3 and 9a to 22 match, apart from the aliases below. Three entries allow paths the plan does not list, and the body names only the "routes" and "locale files" aliases:
  - `api-tests` (`plan-scope.json:8`) adds `apps/api/src/**/*.test.ts` to 4a, 4b, 5, 6, 7, 8, 16, 17 and 19. The plan says `apps/api/test/**`.
  - `e2e` (`plan-scope.json:9`) adds `playwright.config.ts` to 12, 13, 14, 18 and 20. The plan lists it for 11 only.
  - Section 19 (`plan-scope.json:98`) adds `packages/domain/src/*.test.ts`.

  Shown with `checkScope` (`/eval/out/logs/map-wider-than-plan.log`):

  ```text
  PR 12 playwright.config.ts ok=true 1 changed, 0 outside the section.
  PR 4b apps/api/src/modules/orders/orders.service.test.ts ok=true 1 changed, 0 outside the section.
  PR 19 packages/domain/src/bowl.test.ts ok=true 1 changed, 0 outside the section.
  ```

**Fix:**
- Narrow the three entries to what the plan lists, or put the wider paths in the plan's sections in the same PR.
- Add a self-test that pins every section's paths to the plan. For example, extract the backticked paths from each `## PR <id>` "May touch" line and require each to be covered by the section's globs, and each glob to come from that line or from a named alias.
- Add cases for `productPaths` and for `*` vs `**`.

## Should fix

**S1. `Plan: PR 1` maps any product change to section 1, which covers nearly the whole product.**

`scripts/guards/plan-scope.mjs:35-36` accepts any section id, including merged ones. Section 1 allows `apps/api/**`, `apps/web/**`, `packages/**`, `package.json` and `ci.yml`. Test: title `feat(api): something new`, body `Plan: PR 1`, with a commit that changes `packages/domain/src/qa.ts` and `apps/api/src/main.ts`:

```text
Plan PR 1: chore(repo): replace v1 with the v2 workspace skeleton and CI
2 changed, 0 outside the section.
exit=0
```

**Fix:** refuse the `Plan:` line for sections that have merged (a `merged: true` flag per section, or refuse 0 and 1). When the title maps to a different section than the `Plan:` line, fail.

**S2. The CLI path is untested, and it fails open.**

- **Untested.** M15 (`process.exit(0)` always) and M16 (a two-dot diff, which in CI would count `main`'s new commits as the PR's) both survive. Nothing in the self-test runs a guard as CI does.
- **Fails open.** The `import.meta.url === \`file://${process.argv[1]}\`` guard (`scripts/guards/plan-scope.mjs:84`, `scripts/guards/pr-title.mjs:34`, `scripts/guards/harness-change.mjs:27`) is false when the path has a space or goes through a symlink. The script then does nothing and exits 0 (`/eval/out/logs/fail-open-space.log`):

  ```text
  $ node "/tmp/qa-pr-guards-h6IF/with space/scripts/guards/pr-title.mjs" --title "Quan merge main"
  exit=0
  $ node /tmp/qa-pr-guards-h6IF/link/scripts/guards/pr-title.mjs --title "Quan merge main"
  symlink exit=0
  ```

  The Actions workspace path has no space, so CI is not affected today. A local run that prints nothing reads as a pass.

**Fix:** compare `realpathSync(process.argv[1])` with `fileURLToPath(import.meta.url)`, as `scripts/qa/review-verdict.mjs` does. Add a self-test that runs each CLI in a temporary git repo (`execFileSync('node', [...])` with a base and a head commit) and asserts its exit code.

**S3. Renovate dependency PRs will fail `plan-scope` once it is required.**

The Blast Radius checks open PRs only. `renovate.json` opens dependency PRs that change `apps/*/package.json` and `packages/*/package.json`, which are product paths, and their titles map to no section. Test: `chore(deps): update nestjs` changing `apps/api/package.json`:

```text
This PR changes product paths but is not mapped to a section of docs/v2-plan.md.
  apps/api/package.json
exit=1
```

**Fix:** a rule for dependency-only diffs (workspace `package.json` dependency fields plus the lockfile), or a `deps` entry. At least name this in the Blast Radius before making the job required.

**S4. Root `package.json` scripts and the lint and test config are checks, but neither guard covers them.**

The root `package.json` scripts (`test`, `lint`), `packages/config/**` (ESLint and tsconfig), the workspace `vitest.config.ts` files and `.prettierignore` decide what CI checks. None of them is in `HARNESS` (`scripts/guards/harness-change.mjs:11`). Root `package.json` is not in `productPaths` either (`docs/process/plan-scope.json:11`). Test: an unmapped PR that sets `"test": "true"`:

```text
Not a plan PR, and it changes no product path.
exit=0
No harness files changed.
```

This is the "weakened check passing review unnoticed" that `harness-change` exists to prevent (`docs/process/ci-guards.md:13`). M17 and M18 also survive: nothing pins the `HARNESS` list.

**Fix:** add these paths to `HARNESS`, and add root `package.json` to `productPaths`. Extend the harness self-test to every `HARNESS` entry.

## Notes

- **N1.** No test pins three title rules: the 100-character limit (M2), the `revert` type (M5) and the scope character class (M6). The plan does not set these limits, so this is a note: add one case each.
- **N2.** `docs/process/ci-guards.md:6` links to `guardrails.md`, which does not exist on this head. `HARNESS` and the doc also list `scripts/qa/**`, `evals/**`, `docs/process/guardrails.md` and `docs/quality/v1-defects.json`, which do not exist yet. That is fine if they are planned, but the link is broken today.
- **N3.** The `gitleaks:allow` allow-list (`.gitleaks.toml:34`) suppresses every rule on a line, provider tokens included. gitleaks already honours that marker by default, so the entry adds nothing. It also means "a provider token in a test still fails" holds only without the marker. Consider making the marker in an added line label the PR `harness`.
- **N4.** `harness-change` is described as never failing. On a pull request from a fork, `github.token` is read-only, so `gh label create` (`.github/workflows/pr-guards.yml:117`) fails the job.
- **N5.** `npm audit --omit=dev` reports 1 low advisory (minimatch). It is the same on `origin/main`, and this PR does not change the lockfile.
- **N6.** I did not apply the skill's `no_comments` rule. It cites `AGENTS.md` Rules, but the `AGENTS.md` at this base (`5974014`) has no rule on comments, and `main`'s own code carries the same kind of explanatory header comments. The diff adds about 120 lines that match the comment grep: script usage headers, workflow job notes and `.gitleaks.toml` explanations. If the rule lands in `AGENTS.md`, apply it then.
- **N7.** Planted cases: the breaks caught by `guards-selftest` (M1, M3, M4, M7 to M14, M22) and by `pr-title`/`plan-scope` are candidates for planted cases after merge. `evals/planted/` and `add-case.mjs` do not exist in this repository yet.

## Not verified

- **GitHub.** I did not read the PR on GitHub: its comments (including the logs the body says are there), earlier reviews or the reviews of the PRs it builds on (no `gh` here).
- **CI on this head.** I did not check whether `pr-guards` ran on this head or whether its jobs passed. So no changed check path has been seen running in CI: the `actions/checkout` merge ref with `--head "$HEAD_SHA"`, the gitleaks download and checksum, and the label step.
- **gitleaks.** It is not installed. I did not check that `.gitleaks.toml` loads under 8.30.1 (`[[allowlists]]` with `targetRules`), that #14's commits are clean under it, or the body's red runs (a GitHub token in a test, a generic key in source). `no_secrets` rests on a grep of the diff and the `.env` step.
- **Claims about other PRs.** `plan-scope.mjs --pr 14` needs `gh`; I checked #14 only through the self-test fixture. I could not check the claims about #15 and #16, or the "under a minute" timings.
- **Not applicable here.** There is no live scenario or `test:int` for a harness PR, and there is no database here.
- **Setup and evidence.** `scripts/qa/scratch.sh` does not exist in this repository, so I made the clone by hand at `/tmp/qa-pr-guards-h6IF/clone`. I did not post or archive the review (`archive-review.sh` and `save-log.sh` are absent too).
- **Head.** I re-read the head at the end: still `49facf5fdad282d4d6a07967a70cef83f5f00a19`.

```json
{
  "verdict": "fail",
  "commit": "49facf5fdad282d4d6a07967a70cef83f5f00a19",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "plan-scope map paths are not pinned to the plan; widening any section survives, and three entries are already wider than the plan",
      "evidence": [
        { "file": "scripts/guards/guards.test.mjs", "line": 16 },
        { "file": "docs/process/plan-scope.json", "line": 8 },
        { "file": "docs/process/plan-scope.json", "line": 9 },
        { "file": "docs/process/plan-scope.json", "line": 98 },
        {
          "command": "bash /eval/out/mutate.sh (M20: section 7 paths -> apps/**, packages/**)",
          "output": "M20 SURVIVED exit=0 | guards self-test: 15/15 passed"
        }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "`Plan: PR 1` maps any product change to the merged, near-global section 1",
      "evidence": [
        { "file": "scripts/guards/plan-scope.mjs", "line": 35 },
        {
          "command": "plan-scope.mjs --title 'feat(api): something new' --body-file <Plan: PR 1> (domain + api change)",
          "output": "Plan PR 1: chore(repo): ... 2 changed, 0 outside the section. exit=0"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "CLI path untested (exit code, diff range) and fails open on a path with a space or a symlink",
      "evidence": [
        { "file": "scripts/guards/plan-scope.mjs", "line": 84 },
        { "file": "scripts/guards/pr-title.mjs", "line": 34 },
        {
          "command": "node '/tmp/qa-pr-guards-h6IF/with space/scripts/guards/pr-title.mjs' --title 'Quan merge main'",
          "output": "exit=0 (no output)"
        }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "Renovate dependency PRs fail plan-scope once it is required",
      "evidence": [
        {
          "command": "plan-scope.mjs --title 'chore(deps): update nestjs' (apps/api/package.json changed)",
          "output": "This PR changes product paths but is not mapped to a section of docs/v2-plan.md. apps/api/package.json exit=1"
        }
      ]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "root package.json scripts and lint/test config are neither product nor harness paths",
      "evidence": [
        { "file": "scripts/guards/harness-change.mjs", "line": 11 },
        { "file": "docs/process/plan-scope.json", "line": 11 },
        {
          "command": "plan-scope.mjs and harness-change.mjs on a commit setting \"test\": \"true\" in package.json",
          "output": "Not a plan PR, and it changes no product path. exit=0 / No harness files changed."
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "title length, revert type and scope character class are not pinned by a test",
      "evidence": [{ "file": "scripts/guards/pr-title.mjs", "line": 21 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "ci-guards.md links to guardrails.md, which does not exist",
      "evidence": [{ "file": "docs/process/ci-guards.md", "line": 6 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "gitleaks:allow allow-list suppresses every rule and duplicates the built-in marker",
      "evidence": [{ "file": ".gitleaks.toml", "line": 34 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "harness-change fails on fork PRs (read-only token)",
      "evidence": [{ "file": ".github/workflows/pr-guards.yml", "line": 117 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "npm audit: 1 low (minimatch), same on main",
      "evidence": []
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "no_comments rule not applied: AGENTS.md at this base has no comment rule",
      "evidence": []
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "caught breaks are planted-case candidates once evals/planted exists",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "harness-only PR mapped to no section and changes no product path; plan-scope.mjs prints 'Not a plan PR, and it changes no product path.' exit 0" },
    "tests_added": { "result": "pass", "reason": "scripts/guards/guards.test.mjs adds 15 tests for the new guards; their gaps are B1, S2, S4 and N1" },
    "failing_first": { "result": "fail", "reason": "the PR body shows only the passing 15/15; the logs it says are in a PR comment could not be read here, so no failing-first log was seen" },
    "no_comments": { "result": "pass", "reason": "AGENTS.md at this base has no comment rule and main carries the same kind of header comments; see N6" },
    "no_secrets": { "result": "pass", "reason": "no tracked .env (step run, exit 0); grep of the diff finds no key, token or private key; gitleaks itself not run (not installed)" },
    "live_scenario": { "result": "n/a", "reason": "harness PR: the plan has no live scenario for it; the equivalent CI run on GitHub could not be checked" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request (ci route)" }
  }
}
```

Verdict: fail
