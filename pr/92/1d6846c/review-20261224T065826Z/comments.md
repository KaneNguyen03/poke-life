## Comment 8019604473 at 2026-12-24T03:50:11Z

https://github.com/KaneNguyen03/poke-life/pull/92#issuecomment-8019604473

<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- This is an auto-generated comment: rate limited by coderabbit.ai -->

> [!WARNING]
> ## Review limit reached
> 
> You've used all free OSS reviews for now. Wait for the free limit to reset to keep reviewing this public repository.
> 
> **Next included review available in 9 minutes.**
> 
> [Check out review usage here](https://app.coderabbit.ai/dashboard/review-capacity?orgId=6cf402a2-3e8e-4422-96f3-9ed39d823d7f).
> 
> <details>
> <summary><strong>View limit details</strong></summary>
> <dl>
> <dd>
> <br>
> 
> **Limit details:** You’ve used the included review currently available.
> 
> [Learn how review limits work](https://docs.coderabbit.ai/management/rate-limits).
> 
> **Review configuration:**
> 
> <details>
> <summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/cog-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/cog.svg" width="16" height="16" align="absmiddle" alt=""></picture> Run configuration</strong></summary>
> <dl>
> <dd>
> <br>
> 
> - **Source mode**: Auto
> - **Repository**: [KaneNguyen03/poke-life](<https://github.com/KaneNguyen03/poke-life>)
> - **Branch**: [KaneNguyen03/harness-planted-e2e](<https://github.com/KaneNguyen03/poke-life/tree/KaneNguyen03%2Fharness-planted-e2e>)
> - **File**: [.coderabbit.yaml](<https://github.com/KaneNguyen03/poke-life/blob/1d6846c258d7b7c844d79263ca84e1285bf98711/.coderabbit.yaml>)
> - **Commit**: [1d6846c](<https://github.com/KaneNguyen03/poke-life/commit/1d6846c258d7b7c844d79263ca84e1285bf98711>)
> - **Layers**: Repository YAML
> - **Review profile**: CHILL
> - **Plan**: Advanced
> - **Run ID**: `8462b55c-23de-4eb6-9e78-b9e8fb12c2d8`
> 
> </dd>
> </dl>
> </details>
> 
> <details>
> <summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture> Commits</strong></summary>
> <dl>
> <dd>
> <br>
> 
> Reviewing files that changed from the base of the PR and between ff162132fdccf87eecbb3705fa45a39b8da40224 and 1d6846c258d7b7c844d79263ca84e1285bf98711.
> 
> </dd>
> </dl>
> </details>
> 
> <details>
> <summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files selected for processing: 16</strong></summary>
> <dl>
> <dd>
> <br>
> 
> * `.github/workflows/planted-defects.yml`
> * `evals/planted/README.md`
> * `evals/planted/cases/p87-suggest-guard-released-before-reread/case.json`
> * `evals/planted/cases/p87-suggest-guard-released-before-reread/defect.patch`
> * `evals/planted/cases/p87-suggest-ingredients-reread-on-mount/case.json`
> * `evals/planted/cases/p87-suggest-ingredients-reread-on-mount/defect.patch`
> * `evals/planted/cases/p87-suggest-reread-removed/case.json`
> * `evals/planted/cases/p87-suggest-reread-removed/defect.patch`
> * `evals/planted/cases/p87-suggest-reread-skipped-before-first-read/case.json`
> * `evals/planted/cases/p87-suggest-reread-skipped-before-first-read/defect.patch`
> * `evals/planted/cases/p89-suggest-count-before-first-read/case.json`
> * `evals/planted/cases/p89-suggest-count-before-first-read/defect.patch`
> * `evals/planted/e2e-scope.mjs`
> * `evals/planted/lib.mjs`
> * `evals/planted/run.mjs`
> * `evals/planted/run.test.mjs`
> 
> </dd>
> </dl>
> </details>
> 
> </dd>
> </dl>
> </details>

<!-- end of auto-generated comment: rate limited by coderabbit.ai -->

<!-- pre_merge_checks_walkthrough_start -->

<details>
<summary><strong>Pre-merge checks: <sup><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-counter-passed-14-v2.svg" width="14" height="14" align="middle" alt="Passed" title="Passed"></picture></sup> 1</strong></summary>
<dl>
<dd>
<br>

| Check | Explanation |
| :- | :- |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Technical Debt Is Declared | **Summary:** The change adds several items that a later change must handle. The pull request body names each one with its location. No undeclared debt was found. **Scope used.** The pull request adds … |

<details>
<summary><strong>Full details: Technical Debt Is Declared</strong></summary>
<dl>
<dd>
<br>

**Explanation**

**Summary:** The change adds several items that a later change must handle. The pull request body names each one with its location. No undeclared debt was found. **Scope used.** The pull request adds eight commits on top of `ff16213`: `791950a` to `1d6846c`. Their changes match the body's "16 files": `.github/workflows/planted-defects.yml`, `evals/planted/**`, and five new cases. Local `origin/main` (`7385f18`) is older than this branch. The local branch also holds about 30 earlier commits from other pull requests (`#85` to `#90`), which the body does not describe. I checked the wider diff against `origin/main` for debt markers (`TODO`, `.skip`, `.only`, `continue-on-error`, `@ts-ignore`, and similar). I found none. The one removed test line is a rename in commit `c01f136`, which is outside this pull request's own commits. **Debt the change adds, and where the body names it:** 1. **Scope gate for `planted-defects-e2e`.** On a pull request that changes no e2e case and no path the cases rest on, the job passes without install or build. The body names this in "What changed" with the file (`e2e-scope.mjs`). 2. **Manual `NOT_READ` list.** A new path counts until someone lists it. Named in Tradeoffs, with `NOT_READ`. 3. **`scripts/qa/eval-results.mjs` does not score the new artifact.** Named in Tradeoffs ("Not changed here"). 4. **Build cost per check.** Each check builds every app (12 s). Named in Tradeoffs. 5. **New job not required.** Making `planted-defects-e2e` a required check is a repository setting. Named in Blast Radius. 6. **Base runner lacks the `e2e` tier on this pull request.** This pull request's own runner judges it, with a warning. From the next pull request on, the base runner applies. Named in Blast Radius. 7. **Time budgets.** The 180 s per check and the 25-minute job limit ("raise the limit when the tier grows"). Named in What changed and Verification. 8. **Scope skip shown only locally.** Named in Verification. **Checked and not counted:** - No test was removed from `evals/planted/run.test.mjs`. Its 31 base tests all remain, and 6 are added. - The `db` tier's environment handling is generalised, not weakened. - Playwright retries once under `CI`. The README documents this. It is the default behaviour of the harness, not a shortcut added here. - `docs/v2-design.md` is not touched, and this change adds no debt of that kind. **Outcome:** Every debt item the change adds is named in the pull request body, with its location. The check passes.

</dd>
</dl>
</details>

</dd>
</dl>
</details>

<!-- pre_merge_checks_walkthrough_end -->

<!-- autopilot:start -->
- [ ] <!-- {"checkboxId":"2708ad07-9f24-4260-9c11-7dc76a49f2e3"} --> <strong title="Keep fixing CodeRabbit findings and required CI, and resolving merge conflicts">Autofix</strong> · Keep fixing CodeRabbit findings and required CI, and resolving merge conflicts
<!-- autopilot:end -->
<!-- tips_start -->



Thanks for using [CodeRabbit](https://coderabbit.ai?utm_source=oss&utm_medium=github&utm_campaign=KaneNguyen03/poke-life&utm_content=92)! It's free for OSS, and your support helps us grow. If you like it, consider giving us a shout-out.

<details>
<summary><strong>Share</strong></summary>
<dl>
<dd>
<br>

- [X](https://twitter.com/intent/tweet?text=I%20just%20used%20%40coderabbitai%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20the%20proprietary%20code.%20Check%20it%20out%3A&url=https%3A//coderabbit.ai)
- [Mastodon](https://mastodon.social/share?text=I%20just%20used%20%40coderabbitai%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20the%20proprietary%20code.%20Check%20it%20out%3A%20https%3A%2F%2Fcoderabbit.ai)
- [Reddit](https://www.reddit.com/submit?title=Great%20tool%20for%20code%20review%20-%20CodeRabbit&text=I%20just%20used%20CodeRabbit%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20proprietary%20code.%20Check%20it%20out%3A%20https%3A//coderabbit.ai)
- [LinkedIn](https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fcoderabbit.ai&mini=true&title=Great%20tool%20for%20code%20review%20-%20CodeRabbit&summary=I%20just%20used%20CodeRabbit%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20proprietary%20code)

</dd>
</dl>
</details>

<!-- tips_end -->

<!-- verify_invitation_start -->
<details>
<summary><strong>CodeRabbit Verify</strong></summary>

<!-- verify-organization-approval -->
<!-- verify-funding-notice:start -->
Verify needs a billing update. Ask a billing admin to review Agent access. [Open billing](<https://app.coderabbit.ai/settings/billing?orgId=6cf402a2-3e8e-4422-96f3-9ed39d823d7f&orgProvider=github>)
<!-- verify-funding-notice:end -->

</details>
<!-- verify_invitation_end -->

## Comment 8020628557 at 2026-12-24T04:34:23Z

https://github.com/KaneNguyen03/poke-life/pull/92#issuecomment-8020628557

Verification of `1d6846c` (logs: [`qa-logs` pr/92/1d6846c/build-20261224T043334Z](https://github.com/KaneNguyen03/poke-life/tree/ef169e96cbb58464d26347ea459af8ad45904f18/pr/92/1d6846c/build-20261224T043334Z), `README.txt` maps each folder). Every command ran with no `ANTHROPIC_*` variable in its environment; no model call.

### The five cases

Test 4 is `e2e/ai-suggest.spec.ts:294` ("an answer whose ingredients the page knows reads nothing more; … a reload of the builder reads the ingredients once"); test 5 is `:389` ("a press while the builder still waits for its first read of the ingredients: …"). Each `catches` is the failure header of that test with its full title, and each command runs it alone with `-g "<full title>"`.

| Case | Break | Review, finding | Test in `catches` | Baseline (add-case) | `CAUGHT` (add-case, CI) |
| --- | --- | --- | --- | --- | --- |
| `p87-suggest-ingredients-reread-on-mount` | `useQuery({ ...ingredientsQuery(client), refetchOnMount: false })` → `useQuery(ingredientsQuery(client))` | #87 [6482249406](https://github.com/KaneNguyen03/poke-life/pull/87#pullrequestreview-6482249406) S1, M6 | test 4 | pass, 19.5 s | 23.9 s; 16.4 s |
| `p87-suggest-guard-released-before-reread` | `asking.current = false` moved from after the re-read to the first line of `.then` | #87 6482249406 S1, M13 | test 4 | pass, 19.3 s | 20.7 s; 13.7 s |
| `p87-suggest-reread-removed` | `await catalog.refetch();` deleted | #87 [6485577025](https://github.com/KaneNguyen03/poke-life/pull/87#pullrequestreview-6485577025) mutant table, X1 | test 4 | pass, 19.0 s | 40.8 s; 34.7 s |
| `p87-suggest-reread-skipped-before-first-read` | `catalog.data !== undefined &&` added to the re-read's condition | #87 6485577025 S1, X2 | test 5 | pass, 16.6 s | 20.1 s; 13.4 s |
| `p89-suggest-count-before-first-read` | `ingredients.length === 0 \|\|` added to `madeOf` | #89 [6487801473](https://github.com/KaneNguyen03/poke-life/pull/89#pullrequestreview-6487801473) S1 | test 5 | pass, 16.6 s | 20.1 s; 13.3 s |

Where the code comes from: M6 and M13 as the #87 author's fix logs record them (`qa-logs` `pr/87/5086f15/fix-20261223T181617Z/M6.txt`, `M13.txt`) and as the re-reviewer's `probes/mut.py` (`pr/87/5086f15/review-20261223T191847Z/`) writes them; for M13 I took the reviewer's form, which moves the release (the author's adds it at the top and keeps the later one: both release before the re-read). X1 is `mut.py`'s `X1 re-read removed`. X2 and #89 S1 are the reviews' own words. Nothing had to be rebuilt from words alone.

### By hand: each break applied to `main`'s panel, `npm run build -w @poke-life/web`, the whole spec (`CI=1`, so one retry)

| Break | Tests that fail (of 8) | Where | Why the named test is the right one |
| --- | --- | --- | --- |
| none | none, 8 passed | | |
| M6 | test 4 only | `:386` `expect(reads).toBe(1)`, received 2, both attempts | the reload read count is what M6 changes; no other test counts reads after a reload |
| M13 | test 4 only | `:364` `expect(asked).toBe(2)`, received 3; retry `:357` "New bowl" not visible | the only test that presses during a held re-read |
| X1 | test 4 and test 5 | test 4 `:351` `reads` 1 expected, 0 received; test 5 `:422` states | the review named test 4: it is the test of the re-read itself (an answer naming an ingredient added after load). Test 5 fails as a consequence: the early press then says "No bowl…" |
| X2 | test 5 only | `:422`: an extra state "No bowl on the menu fits 600 kcal…" with no card before the count | test 5 is the only one that presses before the first read; test 4's re-read runs after a first read, so X2 cannot change it |
| #89 S1 | test 5 only | `:422`: an extra state "Suggestions for 600 kcal: 3" with cards `[0, 0, 0]` before the whole cards | same: only test 5 has an empty list at the press |

### Steady: the whole tier five times in a row here (`npm run db:reset`, then `node evals/planted/run.mjs --tier e2e --timeout 180`)

Runs 1 to 3 at the machine's own load; runs 4 and 5 with both cores kept busy by two `sh -c 'while :; do :; done'` loops of mine, stopped by their pids after run 5. Seconds per check:

| Run | 1-min load at start, end | M6 | M13 | X1 | X2 | #89 S1 | Baselines (test 4, test 5) | Whole run |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 0.36, 6.15 | `CAUGHT` 26.6 | `CAUGHT` 22.5 | `CAUGHT` 44.0 | `CAUGHT` 22.4 | `CAUGHT` 36.6 | 21.0, 17.8 | 192 s |
| 2 | 6.15, 4.48 | `CAUGHT` 29.0 | `CAUGHT` 24.6 | `CAUGHT` 46.1 | `CAUGHT` 22.3 | `CAUGHT` 24.8 | 26.6, 22.2 | 196 s |
| 3 | 4.48, 5.05 | `CAUGHT` 32.6 | `CAUGHT` 26.6 | `CAUGHT` 42.8 | `CAUGHT` 22.8 | `CAUGHT` 33.0 | 22.4, 20.9 | 202 s |
| 4 (busy) | 4.97, 7.31 | `CAUGHT` 64.6 | `CAUGHT` 63.8 | `CAUGHT` 81.3 | `CAUGHT` 56.3 | `CAUGHT` 59.7 | 52.2, 49.7 | 429 s |
| 5 (busy) | 7.31, 5.81 | `CAUGHT` 49.6 | `CAUGHT` 46.1 | `CAUGHT` 68.5 | `CAUGHT` 46.7 | `CAUGHT` 48.4 | 62.2, 40.8 | 365 s |

25 of 25 `CAUGHT`, 10 of 10 baselines passing. The slowest check, 81.3 s (X1 in run 4, with `qa.test.sh` also running), is under half the 180 s budget; X1 is the slowest because its test waits out an `expect.poll` on both attempts.

### Runner self-test

- At the head: `node evals/planted/run.test.mjs` 37/37, exit 0.
- `main`'s `run.mjs` and `lib.mjs` (plus `export const TIERS` so the test file loads) with this head's tests: 33/37, exit 1. Red: the e2e values (`BASELINE_FAILS p1-e2e`), the one-test baseline (`baseline pass` with `2 passed`), the timeout (`CAUGHT p1-hangs (unit, exit 124, 3.1 s)`: a check killed by its budget counted as caught) and the unknown tier (`run` exits 1 and runs the rest).
- A case of the dataset given `"tier": "nightly"` in a copy: the dataset test fails (36/37) and `run.mjs --only p13-fee-25000` exits 2 with `…/p13-fee-25000/case.json: tier "nightly" is not one of pr, db, v1, e2e`.

### CI on `1d6846c`

All green; every job by name:

| Workflow | Jobs | Run |
| --- | --- | --- |
| planted-defects | planted-defects, planted-defects-v1, planted-defects-db, **planted-defects-e2e** (new), planted-runner-selftest, review-scorer-selftest: success | [51503807010](https://github.com/KaneNguyen03/poke-life/actions/runs/51503807010) |
| CI | lint, typecheck, unit, api, build, e2e, migrate-diff, audit: success | [51503807100](https://github.com/KaneNguyen03/poke-life/actions/runs/51503807100) |
| pr-guards | plan-scope, pr-title, harness-change, secret-scan, guards-selftest: success | [51503807124](https://github.com/KaneNguyen03/poke-life/actions/runs/51503807124) |
| qa-scripts | qa-scripts: success | [51503807065](https://github.com/KaneNguyen03/poke-life/actions/runs/51503807065) |
| docs | docs-links: success | [51503807011](https://github.com/KaneNguyen03/poke-life/actions/runs/51503807011) |
| defect-register | defect-register: success | [51503807005](https://github.com/KaneNguyen03/poke-life/actions/runs/51503807005) |
| agent-guard | agent-guard: success | [51503807029](https://github.com/KaneNguyen03/poke-life/actions/runs/51503807029) |
| Release | image, deploy-script: success; publish: skipped | [51503807089](https://github.com/KaneNguyen03/poke-life/actions/runs/51503807089) |

CodeRabbit: skipping.

**`planted-defects-e2e`: 178 s, 5/5 `CAUGHT`.** Its scope step said `e2e-scope: runs: .github/workflows/planted-defects.yml is read by the build, the database or the e2e tests`, then warned `planted: the base commit's runner has no e2e tier; this PR's own runner runs the e2e cases` (the base is `ff16213`). Steps: checkout 2 s, scope 1 s, Node 4 s, `npm ci` 17 s, Chromium 19 s, `db:reset` 15 s, runner 116 s. Checks: baselines 12.9 s and 11.0 s; M6 16.4 s, M13 13.7 s, X1 34.7 s, X2 13.4 s, #89 S1 13.3 s. The 25-minute limit holds the setup (about 1 min) and all seven checks at their 180 s budget (21 min).

**`planted-defects` (tier `pr`, required): 74/74 `CAUGHT`, no slower.** On this head: job 390 s, runner 372 s. Before, on `main` and the PRs before it: jobs of 420, 428, 430, 445, 454 and 534 s (runs 51469879420, 51484604516, 51480166763, 51483293931, 51499209839, 51471338478); runner 403 s on `ff16213`. Its slowest pr check there was 23.3 s and its slowest baseline 28.7 s, far under the 240 s at which a check would now be `TIMED_OUT`. On this PR it judged with `main`'s runner; this head's runner, run here: `node evals/planted/run.mjs --tier pr`, 74/74 `CAUGHT`, 0 problems, no `e2e` case among them, 1385 s at a 1-minute load of 4 to 9, its slowest check 165.7 s (a lint case), under 240 s (#90's review timed `main`'s runner at 1846 s at the same load range; this machine is shared, so the two are not a measurement of the runner).

### The scope step skipping

This PR always counts (it adds the `e2e` cases), so its own job always builds. Locally, on a scratch worktree of this head with one commit on top, `node evals/planted/e2e-scope.mjs --root . --event pull_request --base <this head> --cases evals/planted/cases`:

| The commit on top changes | Output |
| --- | --- |
| `evals/planted/README.md`, `scripts/qa/README.md` | `e2e-scope: skipped, no build: nothing an e2e case rests on changed (2 paths: documentation)`, `run=0` |
| `scripts/guards/pr-title.mjs`, `.github/workflows/ci.yml`, `evals/planted/run.mjs`, `.claude/settings.json`, `infra/compose.prod.yml` | `skipped, no build: … (5 paths: agent and review settings; another workflow; evals/ outside the e2e cases: …; production infrastructure; guards, QA scripts and the dev-env test)`, `run=0` |
| `apps/web/src/features/ai-suggest/SuggestPanel.tsx` | `e2e-scope: runs: apps/web/src/features/ai-suggest/SuggestPanel.tsx is read by the build, the database or the e2e tests`, `run=1` |

**The job's first step, run here as the workflow runs it.** Its `run:` block and `EXTRACT_PLANTED`, cut from `planted-defects.yml` and run with `bash -eo pipefail` in a scratch worktree, with `EVENT=pull_request`, `BASE_REF=main` and files for `GITHUB_OUTPUT`, `GITHUB_ENV` and `GITHUB_STEP_SUMMARY` (the one change: `/tmp/planted-base` pointed at a scratch folder):

| Tree, base | What the step printed | `GITHUB_OUTPUT` | Runner it set |
| --- | --- | --- | --- |
| this head plus one commit that changes only `evals/planted/README.md`; base this head | `planted: runner and case definitions from 1d6846c…`, `e2e-scope: skipped, no build: nothing an e2e case rests on changed (1 paths: documentation)` | `run=0` | the base's (`… --head-cases evals/planted/cases --base …`): it knows `e2e`, no warning |
| this head; base `origin/main` `ff16213` | `e2e-scope: runs: .github/workflows/planted-defects.yml is read by the build, the database or the e2e tests`, then `::warning::planted: the base commit's runner has no e2e tier; this PR's own runner runs the e2e cases` | `run=1` | `evals/planted/run.mjs` (this PR's) |

With `run=0`, every later step of the job is skipped and the job passes. **The skip was shown locally, not in CI:** a probe pull request would be a write to GitHub that the brief does not name, so the coordinator ruled it out. The first pull request after the merge that changes no path that counts shows it in CI.

### Guards and checks (local, at the head)

| Check | Command | Exit |
| --- | --- | --- |
| Guards' self-test | `node scripts/guards/guards.test.mjs` | 0 (94/94) |
| Scope guard | `node scripts/guards/plan-scope.mjs --title … --body-file …` | 0, `Route: none needed (no product path changed).` |
| Title guard | `node scripts/guards/pr-title.mjs --title "ci(evals): a planted tier for breaks only a browser test catches"` | 0 |
| `harness-change` | `node scripts/guards/harness-change.mjs` | 0, 16 files |
| `qa-scripts` | `bash scripts/qa/qa.test.sh` | 0 (367/367) |
| Lint | `npm run lint` | 0 (1 min 52 s) |
| Docs links | `node scripts/guards/doc-links.test.mjs`; `node scripts/guards/doc-links.mjs --list` | 0 (15/15); 0 |


## Comment 8020687943 at 2026-12-24T04:36:53Z

https://github.com/KaneNguyen03/poke-life/pull/92#issuecomment-8020687943

@coderabbitai review

