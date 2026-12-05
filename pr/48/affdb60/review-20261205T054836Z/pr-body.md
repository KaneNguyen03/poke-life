## Why

A planted run is kept on `qa-logs` only as the runner's raw `results.json` under `ci/`: no suite, no case counts, and on a pull request its `commit` is the merge commit, not the head (48 of 48 archived `pull_request` runs). Every folder under `evals/` was saved by hand. This is the first PR of the eval layer: one scored file per run, written by the archive job, in a format later eval PRs reuse.

## What changed

- `scripts/qa/eval-results.mjs` (new): scores `reports/planted-defects{,-v1,-db}/results.json` of a `planted-defects` run into one `schema: 1` `results.json` per tier (`planted-pr`, `planted-v1`, `planted-db`). `commit`, `event`, `ref`, `pull_requests`, `run`, `attempt`, `started` come from `meta.json`. A case is one distinct `id` and passes only when every row is `CAUGHT`. Refuses an `id` outside `[a-z0-9-]+`, a result the runner never writes, or a `tier` its artifact name does not fix. Exports `scorePlanted` and `isValidResults`, the stored-file check for both shapes, which accepts only the format's keys (Actions run; server run with `event: manual`), with optional `metrics`, `subject` and `allure_report` (`<project> report <n>` only).
- `scripts/qa/archive-ci-run.sh`: after its `ci/` save, runs it and saves each folder to `evals/planted-<tier>/<UTC start>-<run>-<attempt>-<sha7>/` with `save-log.sh`. Other workflows, and runs with no planted file, add nothing and exit 0.
- `scripts/qa/eval-results.test.mjs` (new, 53 cases) and two stub-`gh` cases in `qa.test.sh`.
- `docs/quality/README.md`: the `evals/` row and a section "Scored eval results". `docs/README.md`: the Quality row names them.

## Scope

The six paths of the plan, no other. No workflow, no new job: no new check becomes required. `run.mjs`, `save-log.sh`, `keep-reports.sh` and the gitleaks configs are unchanged. Nothing is uploaded to Allure; no trend page is built.

## Tradeoffs

- One refused file beside valid ones refuses the whole run: no tier gets a folder, exit 1. The raw files stay under `ci/`.
- If the eval step fails after the `ci/` save, a second archive of that run stops at the existing `ci/` folder, so that run never gets an eval folder; a failed save of one tier can leave the earlier tiers saved and the later ones missing.
- `keep-test-logs` runs the runner image's Node, not the Node 26 of `qa-scripts`. The script uses only Node 20 built-ins, but the tests run on Node 26 and cannot show a miss.
- 725 changed lines, over the 600 aim: 434 are the unit tests the plan lists, and the review's pins.

## Blast Radius

Only `test-logs` after a `planted-defects` run: up to three more commits on `qa-logs` per run, and a refused raw file turns that archive job red. It acts only once on `main` (`workflow_run`).

## Verification

- `node scripts/qa/eval-results.test.mjs`: 53/53; `bash scripts/qa/qa.test.sh`: 185/185, in a clean clone.
- Seven breaks fail their tests (count rows, no id check, no call, check accepts all, SURVIVED passes, `allure_report` unchecked or unanchored, commit from the artifact); the break log is linked in a comment.
- Real input from `qa-logs`: run 47151979968 gives `planted-pr` 52/52, `planted-v1` 18/18, `planted-db` 21/21, `commit` 68e68f1 (artifact: e9a50c5); run 46387330523 gives `planted-pr` 50 of 52. One folder saved to a local bare repo through `save-log.sh` (gitleaks clean).
- Prettier 3.10.1, doc links, PR title, plan scope (route none), gitleaks: clean. Not verified: the live step after merge, and the Node of `keep-test-logs`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)


<!-- This is an auto-generated comment: release notes by coderabbit.ai -->
<!-- coderabbit-ai-generated:v1 -->

## Summary by CodeRabbit

* **New Features**
  * Planted-defect evaluation results are now scored and archived automatically for eligible CI runs, including case outcomes, counts, and supporting evidence.
* **Documentation**
  * QA guidance now explains where scored results are stored, their format and validation rules, and how they relate to test reports.
  * The project overview now highlights the evaluation results covered by the QA documentation.
<!-- end of auto-generated comment: release notes by coderabbit.ai -->
