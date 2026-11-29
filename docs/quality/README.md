# Quality: test logs, QA log and datasets

What was tested, on which commit, with what result, kept for the life of the project.

| Document | What it holds |
| --- | --- |
| [QA log](qa-log.md) | One row per PR: verdict, reviewed commit, every review, the `qa-review` status, CI runs, kept logs. Generated from GitHub |

## Where logs live

Everything that records a test result goes to the `qa-logs` branch, an orphan branch that only
grows. It is **protected** (set by the coordinator on 2026-11-29): no force pushes, no deletions,
enforced for admins, and no required pull request or checks, so the scripts below can push to it.
A link to a folder at a commit stays valid. The branch shares no history with `main`, so `main`
stays clean. Browse it at <https://github.com/KaneNguyen03/poke-life/tree/qa-logs>.

| Folder | What | Written by |
| --- | --- | --- |
| `ci/<YYYY-MM-DD>/<workflow>-<run-id>-<attempt>-<sha7>/` | One attempt of one run of a workflow that runs tests (`CI`, `docs`, `agent-guard`, `pr-guards`, `planted-defects`, `defect-register`, `qa-scripts`): `meta.json` (commit, event, PRs, job conclusions), the reports its jobs uploaded (JUnit XML, `coverage-summary.json`, planted-defect `results.*`), `summary.md`, `failed-jobs.log` when a job failed, and `dropped.txt` listing any uploaded file not kept. A re-run is a new attempt and gets its own folder | `.github/workflows/test-logs.yml` after every run of those workflows, through `scripts/qa/archive-ci-run.sh <run-id> <attempt>` |
| `ci/<YYYY-MM-DD>/<run-id>-<sha7>/` | The same, archived before attempts were kept (the backfill of #12 to #14) | by hand |
| `pr/<n>/<sha7>/review-<UTC>/` | One QA review: `review.md`, the PR comments since the previous review (`comments.md`), `ci-runs.txt` and the full log of every workflow run on the reviewed commit | `.github/workflows/qa-log.yml` on every merge to `main` (`scripts/qa/archive-pr.sh`, which keeps every review not kept yet), and the reviewer (`scripts/qa/archive-review.sh <pr> <review-id>`) |
| `pr/<n>/<sha7>/live-<UTC>/`, `fix-<UTC>/`, `build-<UTC>/` | A live-scenario run, the author's evidence | the builder or reviewer, with `scripts/qa/save-log.sh`. The skills that tell them to are planned in #22 (not on `main` yet) |
| `evals/<name>/<UTC>/` | One evaluation run: planted defects, review cases, skill trials, the agent guard's live check | the evaluation runners, by hand |
| `qa-log.md` | The QA log, regenerated from GitHub on every merge to `main` | `.github/workflows/qa-log.yml` (`scripts/qa/qa-log.mjs`) |

`scripts/qa/save-log.sh <dir> <path>` is the only writer. It refuses a path outside this layout,
a folder that already exists, a folder in which gitleaks finds a secret or that holds the value of
a token from the environment, and **any save when gitleaks is not installed**: no scan, no push.
Two saves at once both land (it retries on the new tip); any other push error stops it and is
shown. Self-test: `bash scripts/qa/qa.test.sh` (workflow `qa-scripts`, not a required check).

## What is kept, and for how long

| Record | Kept |
| --- | --- |
| Job conclusions, failed-job logs and uploaded reports of every attempt of every test workflow | Forever, in `qa-logs` |
| Reviews (with the full logs of the runs on the reviewed commit), live-scenario runs, evaluation runs | Forever, in `qa-logs` |
| The QA log | Forever, in `qa-logs` (each regeneration is a commit) |
| Full HTML coverage, logs of passing jobs, traces of passing end-to-end tests | 90 days, as CI artifacts and GitHub's run logs |

**What an uploaded artifact may put in `qa-logs`.** A pull request controls what its CI run
uploads, and `qa-logs` never shrinks, so `scripts/qa/keep-reports.sh` keeps only `*.xml` (JUnit),
`coverage-summary.json`, `results.json`, `results.md` and `*.png`, each at most 2 MB, and
`trace*.zip` (Playwright) at most 10 MB, 25 MB in all per run. Every other file, and every file over
a limit, is named with the reason in that run's `dropped.txt`. Plan PR 11 keeps its end-to-end
results by uploading its JUnit report and the traces and screenshots of failed tests in an
artifact; no special name is needed.

GitHub deletes runs, their logs and artifacts after 90 days in a public repository (see the
[agent pipeline](../process/agent-pipeline.md#what-is-kept-and-for-how-long)).

## The QA log

[qa-log.md](qa-log.md) is a snapshot of `node scripts/qa/qa-log.mjs --from 11`. The live copy is
`qa-log.md` on the `qa-logs` branch, regenerated on every merge to `main`. Each row is built from
GitHub, not written by hand: the reviews and their verdict lines, the reviewed commit, the
`qa-review` commit status on the head with its description (decision 11: who saw the final
commit), the CI runs on the reviewed commit, and the folders on `qa-logs`.
