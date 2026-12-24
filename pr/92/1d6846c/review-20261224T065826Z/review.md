# Review 6492444548 on #92

- Reviewed commit: `1d6846c258d7b7c844d79263ca84e1285bf98711`
- Submitted: 2026-12-24T06:58:26Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/92#pullrequestreview-6492444548

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 1d6846c258d7b7c844d79263ca84e1285bf98711, run in a scratch clone on codebox.

**Verdict: fail.** The five cases are sound, and this runner gives every one of the 114 older cases the same verdict as `main`'s runner. The new job's first step, though, passes when its own script fails. The job is then green and the tier never runs (B1).

Head `1d6846c2` sits on `main` `ff162132`, not behind. The head did not move while I worked. Logs: [`qa-logs` pr/92/1d6846c/review-20261224T065405Z](https://github.com/KaneNguyen03/poke-life/tree/18154c1ea53304a2fc9027682b9fbebaa89a045f/pr/92/1d6846c/review-20261224T065405Z) (`README.txt` maps them).

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` in a fresh clone of the head | exit 0, 31 s |
| Runner self-test | `node evals/planted/run.test.mjs` | 37/37, 22 s |
| Tier `e2e`, three runs in a row | `npm run db:reset`, then `node evals/planted/run.mjs --tier e2e --timeout 180` | 5/5 `CAUGHT` each time, in 214 s, 198 s and 333 s. The third ran with two busy loops of mine on both cores, stopped by their pids afterwards. The slowest check each time was X1: 43.6, 46.7 and 65.8 s. Baselines took 20.0-40.2 s |
| Tier `pr`, this head's runner | `node evals/planted/run.mjs --tier pr` | 74/74, 1704 s at a 1-min load of 4-12. Slowest check 115.2 s (`p65-lint-module-edges-every-folder`) |
| Tier `pr`, `main`'s runner, same tree | `main`'s `evals/planted` extracted, then `run.mjs --root <clone> --cases <clone>/evals/planted/cases --tier pr` | 74/74, 1831 s, with the same verdict for every case, by name. CI's `planted-defects` job runs `main`'s runner on this head, and its verdicts match too |
| Tier `db`, both runners | `--tier db` | 21/21 each (186 s and 178 s), same verdicts |
| Tier `v1`, both runners | `--tier v1` | 19/19 each (151 s and 122 s), same verdicts |
| New tests on `main`'s runner | this head's `run.test.mjs`, with `main`'s `run.mjs` and `lib.mjs` plus `export const TIERS` | 33/37. Red: the `e2e` values, the one-test baseline, `TIMED_OUT` (`CAUGHT p1-hangs (unit, exit 124, 3.0 s)`) and the unknown tier |
| Guards' self-test, title, scope, `harness-change` | `guards.test.mjs`; `pr-title.mjs --title …`; `plan-scope.mjs --pr 92`; `harness-change.mjs` | 94/94; ok; `Route: none needed (no product path changed).`; 16 files listed |
| Secrets | `gitleaks git . --log-opts=ff162132..1d6846c2` | 8 commits, no leaks; no `.env` tracked |
| Merge result and scope | `git merge-tree --write-tree origin/main HEAD`; `git diff --name-status origin/main...HEAD` | `8b94948`, the head's own tree, and no merge commit in the range. 16 files, all under `evals/planted/**` or `.github/workflows/planted-defects.yml`. Under `cases/` only additions |
| CI on the head | `gh pr checks 92` and the job logs | 25 jobs pass: agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-e2e, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit. `publish` and CodeRabbit skip |

### The five cases

Test 4 is `e2e/ai-suggest.spec.ts:294` and test 5 is `:389`. "Fails" means a run of the whole spec with the defect applied by hand, after `npm run build`, with `CI=1` (one retry). Without a defect, 8 of 8 pass. "Weakened" means the case run again with the catching assertion of the named test deleted from the spec.

| Case | The review's break | Patch (`git apply --stat`) | Tests that fail | `catches` and `-g` | Weakened |
| --- | --- | --- | --- | --- | --- |
| `p87-suggest-ingredients-reread-on-mount` | M6, `refetchOnMount: false` dropped (#87 [6482249406](https://github.com/KaneNguyen03/poke-life/pull/87#pullrequestreview-6482249406) S1) | 1 line in `SuggestPanel.tsx`, that break only | test 4 only, at `:386` (2 reads after a reload, 1 expected) | test 4's header only | `:386` deleted: `SURVIVED` |
| `p87-suggest-guard-released-before-reread` | M13, the guard released before the re-read (same S1) | 1 line moved, that break only | test 4 only, at `:364` (3 requests, 2 expected) | test 4 only | `:364` deleted: still `CAUGHT`, at `:365` (the announcements, a second pin). `:364-365` deleted: `SURVIVED` (`1 flaky`, exit 0) |
| `p87-suggest-reread-removed` | X1, the re-read removed (#87 [6485577025](https://github.com/KaneNguyen03/poke-life/pull/87#pullrequestreview-6485577025), mutant table: "red: test 4") | 1 line deleted, that break only | test 4 (`:351`) and test 5 (`:422`) | test 4 only | `:351` deleted: still `CAUGHT`, at `:357`. `:351` and `:357-370` deleted: `SURVIVED` |
| `p87-suggest-reread-skipped-before-first-read` | X2, `catalog.data !== undefined &&` (6485577025 S1) | 1 line, that break only | test 5 only, at `:422` | test 5 only | `:422-425` deleted: `SURVIVED` |
| `p89-suggest-count-before-first-read` | `ingredients.length === 0 \|\|` in `madeOf` (#89 [6487801473](https://github.com/KaneNguyen03/poke-life/pull/89#pullrequestreview-6487801473) S1) | 1 line, that break only | test 5 only, at `:422` | test 5 only | `:422-425` deleted: `SURVIVED` |

- Every baseline passed, the weakened ones included.
- X1's named test is the right one: test 4 is the test of the re-read itself, and the review names it. Test 5 fails only as a consequence.
- Each `case.json` follows the README: id `p<pr>-…`, tier `e2e`, job `e2e`, and the README's command form. Each `source` names its pull request, its review and the finding that the break belongs to.

### The runner against `main`'s

- **Verdicts:** identical across all 114 `pr`, `db` and `v1` cases, as the table shows.
- **`TIMED_OUT`:**
  - On `main`, a check cut off at its budget exited 124 and was judged on what it had printed so far.
  - No check in my six runs was cut off: no `exit 124` in any log. So no case on `main` was `CAUGHT` only because of a cutoff.
  - The required jobs pass no `--timeout`, so each check gets 240 s. CI's slowest `pr` check on this head took 27.0 s, mine 115.2 s at load 10.
  - A check past 240 s on a very slow runner now fails instead of possibly passing. That is the rule the PR states, at about nine times CI's slowest check.
- **Unknown tier:**
  - Cases of tier `"e2"`, `"E2E"` and `""` make every run exit 2 and name each `case.json`: `--tier pr`, `--tier e2e`, and `--only` of a different case.
  - A case with no tier is `pr` and is not flagged. `--tier E2E` exits 2.
  - The dataset test fails on exactly those three cases.
- **Toy cases moved to `v1`:**
  - Each is still picked out by `--only`, and the interrupt test uses `--only p1-slow`.
  - No test runs `--tier v1` on the toy repository. The runner judges a case by its `v1` field, which the toys lack, not by its tier.
  - So each test still tests what it did.
- **One test per baseline:**
  - With `-g "a press"` (tests 4 and 5): `BASELINE_FAILS … its check ran 2 tests on the clean tree`.
  - With a title that matches nothing: `Error: No tests found.`, then `BASELINE_FAILS`.

### The skip

I ran the step's `run:` text and `EXTRACT_PLANTED`, cut from the workflow, under `bash -e` as CI does. The base directory was a scratch copy, not the shared `/tmp/planted-base`.

| Pull request (base: this head, standing for `main` after the merge) | Decision | Right? |
| --- | --- | --- |
| Markdown only | `run=0`, documentation | yes |
| only an `e2e` case's `defect.patch` | `run=1` | yes |
| only a `pr` case's `defect.patch` | `run=0` | yes: the required job judges it |
| `SuggestPanel.tsx` | `run=1` | yes |
| `e2e/ai-suggest.spec.ts` renamed | `run=1` (both paths count) | yes |
| a docs branch that merged `main`, where `main` brought a panel change; GitHub's merge commit, base that `main` | `run=0` | yes: only the docs differ from the base |
| a panel branch that merged `main`, where `main` brought docs | `run=1` | yes |
| a branch with no common history | step passes with no decision | no (B1). GitHub refuses such a pull request; this only shows the mechanism |
| `schedule`, `workflow_dispatch` | `run=1`, own runner | yes |
| this PR, on today's `main` | `run=1`, warning, own runner | yes |
| adds `apps/` to its own `NOT_READ` and changes `SuggestPanel.tsx` | `run=1`: the base's script decides | yes: a pull request cannot loosen its own skip |

`NOT_READ`, entry by entry:
- **Documentation:** only unit tests read `docs/design/` (`IngredientDrawing.test.tsx`, `theme.test.ts`), not the build or Playwright. Tailwind scans `apps/web/README.md` for class names, which can only add unused CSS.
- **`evals/`:** the base's runner and cases judge, and the job checks `e2e` case paths first.
- **`.claude/` and `.coderabbit.yaml`:** nothing in the build reads them.
- **`scripts/guards/`, `scripts/qa/` and `scripts/dev-env.test.mjs`:** none of the files the job runs imports them (`apps/`, `packages/`, `e2e/`, `playwright.config.ts`, `dev-env.mjs`, `docker.sh`, the `postinstall`).
- **Other workflows:** the job uses no local action.
- **`infra/` but `compose.dev.yml`:** `compose.dev.yml` mounts nothing from `infra/`.
- **`wrangler.jsonc`:** the Cloudflare deploy only.
- **The paths the brief named** (`package.json`, the lockfile, `playwright.config.ts`, `scripts/dev-env.mjs`, the Prisma schema and seed, this workflow, `e2e/fixtures.ts`) are in no entry, so they count.

I found no entry whose change can break a case. The gaps are in how a failure of the step is handled (B1) and in the test's sample (N1).

### Other checks

- **Fork pull requests:** the workflow has `permissions: contents: read` and uses `pull_request`, not `pull_request_target`. A fork's run gets a read-only token and no secrets, and runs the fork's code as `ci.yml`'s `e2e` job already does. The runner and the skip script come from the base.
- **Install step:** the same step as `ci.yml`'s `e2e` (`npx playwright install --with-deps chromium`), with the version taken from the lockfile's `@playwright/test` 1.65.1. The actions are `checkout@v5`, `setup-node@v5` and `upload-artifact@v4`, all already in this workflow. No new package.
- **`planted-defects`:**
  - Its steps are unchanged: the diff only adds a job, and on this PR the job runs `main`'s runner.
  - Times: 390 s on this head, against 428, 430, 636, 557, 543 and 551 s on `main`'s last six pushes.
  - After the merge, tier `pr` adds one pass over the cases for the tier check and drops the `dev-env --get` call, since `TIER_VALUES` has no `pr` entry. Nothing makes it slower.
- **Own-runner branch (`:185-189`):** after the merge the base's `lib.mjs` has `e2e` in `TIERS`, so `RUNNER` stays the base's. A pull request can change neither that file nor the Node that imports it, so it cannot make the job run its own runner (but see N3).
- **README:** the tier table, the job, the paths that count and the counts (74 `pr`, 21 `db`, 19 `v1`, 5 `e2e`) match what I counted. The rows added for #72 and #85/#87 cover cases that were already merged.
- **Body:** 37 lines, and its figures match mine. Its local run of the step used `bash -eo pipefail`, which is not CI's shell (B1).
- **CodeRabbit:** the owner asked for a review at 04:36 UTC. The bot answered "Review limit reached" (updated 04:37), and the head had no review or inline comment from it when I posted. Nothing to class.

## Blockers

**B1. When the scope step's script fails, the step still passes: the job is green and the tier never runs.**
- `.github/workflows/planted-defects.yml:182-184` pipes `e2e-scope.mjs` into `tee -a "$GITHUB_STEP_SUMMARY"`. The step sets no `shell:`, so GitHub runs it as `bash -e {0}`, with no `pipefail`. This PR's CI log shows `shell: /usr/bin/bash -e {0}` for the step (job 159168527890).
- The pipeline's status is then `tee`'s, which is 0. When the script throws or exits 2, the step goes on and passes. It writes no `run=`, so every later step is skipped and the job is green.

  | Pull request (base: this head) | Step exit | `GITHUB_OUTPUT` | Step summary |
  | --- | --- | --- | --- |
  | changes `SuggestPanel.tsx` | 0 | `run=1` | `runs: apps/web/src/features/ai-suggest/SuggestPanel.tsx is read by the build…` |
  | changes `SuggestPanel.tsx` and adds a `case.json` that is not valid JSON | **0** | **empty** | `SyntaxError: Expected property name or '}' in JSON at position 2` |
  | changes `SuggestPanel.tsx`, with a base SHA that `git` cannot find | **0** | **empty** | `fatal: Invalid symmetric difference expression …...HEAD` |
  | no common history | **0** | **empty** | `fatal: …...HEAD: no merge base` |

- `planted-defects-db` runs `db-scope.mjs` the same way but without the pipe (`:148-149`). Its step exits **1** on the same two inputs ([scope-sim.log](https://github.com/KaneNguyen03/poke-life/blob/18154c1ea53304a2fc9027682b9fbebaa89a045f/pr/92/1d6846c/review-20261224T065405Z/logs/scope-sim.log)). `pr-guards.yml:88` gives its tee'd `plan-scope` step `shell: bash -o pipefail {0}` for this reason.
- The step also runs before `setup-node`, on the runner image's own Node, not `.nvmrc`'s 26. A later `lib.mjs` or `e2e-scope.mjs` that uses something that Node lacks would make this job green and empty on every pull request.
- Today the required `planted-defects` job still goes red on the bad `case.json` and on the missing base, because it reads the same inputs. A Node mismatch would hit only this job, and this job is built to become required.
- **Fix:** give the step `shell: bash`, which GitHub runs as `bash --noprofile --norc -eo pipefail {0}`. Then refuse a step with no decision, for example `grep -qxE 'run=[01]' "$GITHUB_OUTPUT" || { echo '::error::e2e-scope gave no decision'; exit 1; }`. A self-test could run the step's text under `bash -e` with a script that exits 1, and expect the step to fail.

## Should fix

**S1. A check stopped at its budget leaves Playwright's web servers running. The checks after it then fail on a correct tree.**
- Past `--timeout`, `runCheck` calls `killGroup`, which sends SIGKILL to the check's process group (`evals/planted/lib.mjs:398-400`).
- Playwright starts each `webServer` in a process group of its own. SIGKILL gives it no chance to stop them, and the runner then removes the worktree they run in.
- `--only p87-suggest-reread-removed --timeout 36` gave `baseline TIMED_OUT (36.1 s)`, exit 1, with the case named, which is right.
- After that run, the check's API server (`node … dist/main.js`, its working directory the deleted worktree) still listened on this checkout's `PORT`. The next run of a correct case gave `Error: http://localhost:<api-port>/api/v1/readyz is already used`, then `BASELINE_FAILS p87-suggest-reread-skipped-before-first-read: its check fails on the clean tree` ([after-orphan.log](https://github.com/KaneNguyen03/poke-life/blob/18154c1ea53304a2fc9027682b9fbebaa89a045f/pr/92/1d6846c/review-20261224T065405Z/logs/after-orphan.log)). I stopped that server by its pids.
- **In the job:** one check past 180 s makes every later check in that run fail as `BASELINE_FAILS` or `FAILED_OTHERWISE`. The job is red either way, but its report blames correct cases.
- **On a machine:** the servers outlive the run, so the rerun that a timeout under load calls for fails at once on a correct tree. A Ctrl-C (`run.mjs:176`) leaves them behind the same way.
- `killGroup` is older, but before this PR no check left a long-lived server behind.
- **Fix:** send SIGTERM to the group first and SIGKILL after a grace period, so Playwright can stop its servers. After each `e2e` check, also refuse to go on while `PORT` or `POKE_WEB_PORT` is still taken, and name the case.

## Notes

**N1. The scope test pins a sample of the paths that count, and two paths the cases rest on are missing from it.**
- I made nine wrong changes to `e2e-scope.mjs`. Seven turned `run.test.mjs` red, each in the e2e scope test: `package-lock.json`, `playwright.config.ts` or `scripts/dev-env.mjs` moved into `NOT_READ`; the workflow's path moved there; the decision inverted (`!NOT_READ.some` to `NOT_READ.some`); other events skipped; an `e2e` case's path not counted.
- Two stayed 37/37: `e2e/fixtures.ts` added to `NOT_READ`, or `apps/api/prisma/schema.prisma` added to it.
- The code counts both today, and a path in no list counts. So this is a gap in the test, not a hole in the job. Add both to the list at `evals/planted/run.test.mjs:874`.

**N2. On `main` the tier runs only at night.**
- `planted-defects.yml:164` skips the job on a push. A skipped job counts as passing for a required check, but no required check is read on a push to `main`.
- On pull requests the job always starts and skips only at step level, so a later required setting sees a real result.
- Two pull requests that pass apart can break a case together. The nightly run finds that within a day, as it does for `planted-defects-db` (`:114`).

**N3. The probe of the base runner's tiers fails open.**
- `planted-defects.yml:186` switches `RUNNER` to the pull request's own runner whenever that `node` exits non-zero. That covers "no `e2e` tier", but also any error while importing the base's `lib.mjs`.
- After the merge no pull request can cause such an error. Telling the two cases apart (for example `exit 3` for a missing tier, and a red step for anything else) would make it fail closed.

**N4. A pull request that fixes `NOT_READ` is judged by the old list.**
- With `apps/` wrongly in the base's `NOT_READ`, a pull request that removes it and changes `SuggestPanel.tsx` gets `run=0` (`:181` takes the base's script). Its own script says `run=1`.
- The cost is one pull request whose tier did not run, and the nightly run judges it after the merge. This is the same rule as `db-scope.mjs`, and it is what stops a pull request from loosening its own skip.

## Not verified

- **The skip in CI:** a probe pull request would be a write to GitHub that this review is not allowed. The step ran here from the workflow's text, under CI's `bash -e`.
- **The runner image's Node version** for the scope step: the CI log does not print it, because the step runs before `setup-node`.
- **A nightly or by-hand run in CI:** the job has had neither yet. I simulated both events.
- **`qa-scripts`:** I rely on CI's green run and did not run it here.
- **A defect check (not a baseline) stopped at its budget on a real `e2e` case:** under load the baseline went over the 36 s budget first. The toy case `p1-hangs` covers that path.
- **The fix proposed in S1:** I did not test whether Playwright stops its servers on SIGTERM.

```json
{
  "verdict": "fail",
  "commit": "1d6846c258d7b7c844d79263ca84e1285bf98711",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "the e2e job's scope step pipes into tee without pipefail, so it passes when e2e-scope.mjs fails and the job is green with the tier not run",
      "evidence": [
        { "file": ".github/workflows/planted-defects.yml", "line": 184 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/18154c1ea53304a2fc9027682b9fbebaa89a045f/pr/92/1d6846c/review-20261224T065405Z/logs/scope-sim.log" }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "a check stopped at its budget leaves Playwright's web servers on the checkout's ports, so later correct checks fail",
      "evidence": [
        { "file": "evals/planted/lib.mjs", "line": 400 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/18154c1ea53304a2fc9027682b9fbebaa89a045f/pr/92/1d6846c/review-20261224T065405Z/logs/after-orphan.log" }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "the scope test does not pin e2e/fixtures.ts or apps/api/prisma/schema.prisma as paths that count",
      "evidence": [{ "file": "evals/planted/run.test.mjs", "line": 874 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "on main the e2e tier runs only nightly",
      "evidence": [{ "file": ".github/workflows/planted-defects.yml", "line": 164 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "the base runner tier probe falls back to the PR's own runner on any import error",
      "evidence": [{ "file": ".github/workflows/planted-defects.yml", "line": 186 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "a PR that fixes NOT_READ is judged by the base's old list",
      "evidence": [{ "file": ".github/workflows/planted-defects.yml", "line": 181 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "16 files, all under evals/planted/** and .github/workflows/planted-defects.yml; no test, product code or existing case changed; plan-scope: Route: none needed" },
    "tests_added": { "result": "pass", "reason": "run.test.mjs adds tests for the unknown tier (runner and dataset), the e2e values, the one-test baseline, TIMED_OUT and e2e-scope decide; the scope step's failure handling has none (B1)" },
    "failing_first": { "result": "pass", "reason": "with main's run.mjs and lib.mjs the four new runner tests fail (33/37); 7 of 9 wrong changes to e2e-scope.mjs turn the e2e scope test red, including a counted path moved to NOT_READ and the decision inverted" },
    "no_comments": { "result": "pass", "reason": "added lines with comment markers are Markdown headings, URLs, a shebang and shell ${} in strings; the patches and cases have none" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over ff162132..1d6846c2: 8 commits, no leaks; no tracked .env" },
    "live_scenario": { "result": "pass", "reason": "the tier's own run: --tier e2e --timeout 180 three times here, 15/15 CAUGHT, slowest check 65.8 s with both cores busy; CI planted-defects-e2e 5/5" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request: plan-scope prints Route: none needed (no product path changed)" }
  }
}
```

Verdict: fail

