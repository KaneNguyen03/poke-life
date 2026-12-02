# Quality: test logs, QA log and datasets

What was tested, on which commit, with what result, kept for the life of the project.

| Document | What it holds |
| --- | --- |
| [QA log](https://github.com/KaneNguyen03/poke-life/blob/qa-logs/qa-log.md) | One row per PR: verdict, reviewed commit, every review, the `qa-review` status, CI runs, kept logs. Generated from GitHub on every merge; this is the only copy |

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

`scripts/qa/save-log.sh <dir> <path>` is the only writer. It refuses a path outside this layout
(exit 2), a folder that already exists, and **any save when gitleaks is not installed**: no scan,
no push (exit 1). It refuses with exit 3 a folder that may not be kept: one in which gitleaks finds
a secret, inside zip archives (Playwright traces) and in the text strings inside images too; a
`*.png`, `*.jpg` or `*.zip` whose content is not what its name says; or one that holds the value of
a token from the environment. Only `qa-log.md` is ever replaced (`QA_LOGS_REPLACE=qa-log.md`).
Two saves at once both land (it retries on the new tip); any other push error stops it and is
shown. The pixels of a screenshot cannot be scanned: test pages show only test data.
Self-test: `bash scripts/qa/qa.test.sh` (workflow `qa-scripts`), with a stub `gh` for the scripts
that read GitHub.

## Scratch folders and throwaway clones

Agents share this host and its `/tmp`, so a review, a build's clean verification, a fix round's
re-run and a live scenario make their folders and clones only with `scripts/qa/scratch.sh`, and
remove them only with it. `scratch.sh new <ref>` makes a folder with `mktemp -d`, marks it as its
own, clones the repository at `<ref>` and merges `origin/main` into the clone, so the checks run on
what would land and `npm run dev:env` and `npm run db:destroy` exist even on a head older than #24.
A head that does not merge cleanly is left to its author: the script removes what it made and says
so. `--no-merge` keeps the bare head for a check about the head alone; `new` without a ref makes an
empty folder (a live scenario's log). It prints the folder and clone paths for later commands.
`scratch.sh clean <folder>` runs `npm run db:destroy` in each clone in the folder that has that
script (only that clone's container and volume; a clone without it started no database of its own
and is named as such), then removes that one folder. It refuses a relative path, a pattern and any
folder without its marker, and keeps the folder when `db:destroy` fails. Self-test:
`scripts/qa/scratch.test.sh`, run by `qa.test.sh`.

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
`trace*.zip` (Playwright) at most 10 MB, 25 MB in all per attempt of each run (a PR can upload that
on every push: bounded per run, not overall). A `*.png` or `trace*.zip` whose content is not a PNG
or a zip is dropped. Every other file, and every file over
a limit, is named with the reason in that run's `dropped.txt`. Plan PR 11 keeps its end-to-end
results by uploading its JUnit report and the traces and screenshots of failed tests in an
artifact; no special name is needed.

GitHub deletes runs, their logs and artifacts after 90 days in a public repository (see the
[agent pipeline](../process/agent-pipeline.md#what-is-kept-and-for-how-long)).

## The QA log

The [QA log](https://github.com/KaneNguyen03/poke-life/blob/qa-logs/qa-log.md) is `qa-log.md` on the `qa-logs` branch, the only copy:
`.github/workflows/qa-log.yml` regenerates it on every merge to `main` with
`node scripts/qa/qa-log.mjs --from 11`. Each row is built from GitHub, not written by hand: the QA
reviews and their verdicts, the reviewed commit, the `qa-review` commit status on the head with its
description (decision 11: who saw the final commit), the CI runs on the reviewed commit, and the
folders on `qa-logs`.

- **A QA review** is one posted by the repository owner's account (the account the agents use)
  whose text opens with `Independent QA review`. Anyone can review a public repository; no one
  else's review is counted or archived.
- **The verdict** is the review's last line, exactly `Verdict: pass`, `Verdict: pass with
  conditions` or `Verdict: fail` (the review-pr skill). For a review submitted before that line
  reached `main`, decided by the time it was submitted and not by its text, the last `Verdict`
  heading or lead is read and the cell says "older form".
- **Text from GitHub** (titles, run names, review text, status descriptions) is shown in code
  spans that cannot split a cell or render as a link.
- **A review that cannot be kept** does not stop the log: one that `save-log.sh` refuses (a
  possible secret in it, its comments or its run logs) gets a `withheld.txt` in its folder naming
  the rule, values redacted, and the review stays on GitHub; one that fails for another reason is
  reported as skipped and tried again on the next merge. The reviews of every PR from #11 on are
  archived, open, closed or merged.
