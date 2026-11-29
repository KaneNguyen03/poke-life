# Quality: test logs, QA log and datasets

What was tested, on which commit, with what result, kept for the life of the project.

| Document | What it holds |
| --- | --- |
| [QA log](qa-log.md) | One row per PR: verdict, reviewed commit, links to the review, the CI run and the kept logs |

## Where logs live

Everything that records a test result goes to the `qa-logs` branch, an orphan branch that only
grows. Nothing on it is deleted or rewritten, so a link to a folder at a commit stays valid. It
shares no history with `main`, so `main` stays clean. Browse it at
<https://github.com/KaneNguyen03/poke-life/tree/qa-logs>.

| Folder | What | Written by |
| --- | --- | --- |
| `ci/<YYYY-MM-DD>/<run-id>-<sha7>/` | One run of the CI workflow: `meta.json` (commit, event, PRs, job conclusions), `reports/**/junit.xml` per workspace, `coverage-summary.json`, `summary.md`, and `failed-jobs.log` when a job failed | `.github/workflows/test-logs.yml` after every CI run, through `scripts/qa/archive-ci-run.sh <run-id>` |
| `pr/<n>/<sha7>/review-<UTC>/` | One QA review: `review.md`, the PR comments since the previous review (`comments.md`), `ci-runs.txt` and the full log of every workflow run on the reviewed commit, plus the reviewer's own command logs | the `review-pr` skill, through `scripts/qa/archive-review.sh <pr> <review-id>` and `scripts/qa/save-log.sh` |
| `pr/<n>/<sha7>/live-<UTC>/` | One live-scenario run: commands, outputs, screenshots | the `run-live-scenario` skill, through `scripts/qa/save-log.sh` |
| `pr/<n>/<sha7>/fix-<UTC>/`, `build-<UTC>/` | The author's red-then-green evidence | the build and fix skills |
| `evals/<name>/<UTC>/` | One evaluation run: planted defects, review cases, skill trials, the agent guard's live check | the evaluation runners |

`scripts/qa/save-log.sh <dir> <path>` is the only writer. It refuses a path outside this layout,
a folder that already exists, and a folder in which gitleaks finds a secret or that holds the value
of a token from the environment.

## What is kept, and for how long

| Record | Kept |
| --- | --- |
| Test reports, coverage summaries, job conclusions and failed-job logs of every CI run | Forever, in `qa-logs` |
| Reviews, live-scenario runs, evaluation runs | Forever, in `qa-logs` |
| The full log of every workflow run on a reviewed commit | Forever, in `qa-logs` (copied when the review is archived) |
| Full HTML coverage, other raw job logs, browser traces | 90 days, as CI artifacts (`test-reports`, `retention-days: 90`) and GitHub's run logs |

GitHub deletes runs, their logs and artifacts after 90 days in a public repository (see the
[agent pipeline](../process/agent-pipeline.md#what-is-kept-and-for-how-long)).

## Backfill on 2026-11-29

The CI runs of #12 to #14 and `main`, and the six reviews of #11 to #13 (plus #15's), were archived
by hand with the two scripts above before the workflow existed. Those CI runs predate the JUnit
reports, so their folders hold `reports-missing.txt`; their full logs are in the review folders.
