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
| `ci/<YYYY-MM-DD>/<workflow>-<run-id>-<attempt>-<sha7>/` | One attempt of one run of a workflow that runs tests (`CI`, `docs`, `agent-guard`, `pr-guards`, `planted-defects`, `defect-register`, `qa-scripts`): `meta.json` (commit, event, PRs, job conclusions), the reports its jobs uploaded (JUnit XML, `coverage-summary.json`, planted-defect `results.*`), `summary.md`, `failed-jobs.log` when a job failed, and `dropped.txt` recording each uploaded file not kept (name, size, sha256, link to its artifact). A re-run is a new attempt and gets its own folder | `.github/workflows/test-logs.yml` after every run of those workflows, through `scripts/qa/archive-ci-run.sh <run-id> <attempt>` |
| `ci/<YYYY-MM-DD>/<run-id>-<sha7>/` | The same, archived before attempts were kept (the backfill of #12 to #14) | by hand |
| `pr/<n>/<sha7>/review-<UTC>/` | One QA review: `review.md`, the PR comments since the previous review (`comments.md`), `ci-runs.txt` and the full log of every workflow run on the reviewed commit | `.github/workflows/qa-log.yml` on every merge to `main` (`scripts/qa/archive-pr.sh`, which keeps every review not kept yet), and the reviewer (`scripts/qa/archive-review.sh <pr> <review-id>`) |
| `pr/<n>/<sha7>/live-<UTC>/`, `fix-<UTC>/`, `build-<UTC>/` | A live-scenario run, the author's evidence | the builder or reviewer, with `scripts/qa/save-log.sh`. The skills that tell them to are planned in #22 (not on `main` yet) |
| `evals/<name>/<UTC>/` | One evaluation run: planted defects, review cases, skill trials, the agent guard's live check | the evaluation runners, by hand |
| `qa-log.md` | The QA log, regenerated from GitHub on every merge to `main` | `.github/workflows/qa-log.yml` (`scripts/qa/qa-log.mjs`) |

`scripts/qa/save-log.sh <dir> <path>` is the only writer. It refuses a path outside this layout
(exit 2), a folder that already exists, and **any save when gitleaks (or `file`, `iconv`) is not
installed**: no check, no push (exit 1). It refuses with exit 3 a folder that may not be kept: one
that holds **any file that is not text**, whatever its name (below); one in which gitleaks finds a
secret; or one that holds the value of a token from the environment. Gitleaks prints its findings
with `--redact`, so a refused secret never reaches a public Actions log. Only `qa-log.md` is ever
replaced (`QA_LOGS_REPLACE=qa-log.md`). Two saves at once both land (it retries on the new tip);
any other push error stops it and is shown. Self-test: `bash scripts/qa/qa.test.sh` (workflow
`qa-scripts`), with a stub `gh` for the scripts that read GitHub.

## What is kept, and for how long

### Only text is kept forever

`qa-logs` is never rewritten, so a secret committed there stays public for good. Only a file the
scan reads end to end is committed: `scripts/qa/is-text.sh` decides **by content, never by name**.
A file is text when `file --mime-type` says `text/*`, `application/json`, `application/xml` or
`application/x-ndjson` (or it is empty), it holds no NUL byte, and the whole of it is valid UTF-8
(`file` reads only the first MiB, and calls UTF-16 text, whose NUL bytes hide a token from the scan,
`text/plain`). Every such file is scanned by gitleaks under a neutral name, because gitleaks skips
paths it takes for binaries (`*.png`, `*.gif`, `*.svg`, `node_modules/` and more, in any case):
text named `notes.gif` is scanned like any other.

Images, zip archives, Playwright traces and any other binary are never committed: a container can
hide a token from any scanner (a zip appended to a PNG, a compressed PNG text chunk, zips nested
deeper than the scan opens), and no list of formats keeps up.

| Record | Kept |
| --- | --- |
| Test results and logs: JUnit XML, coverage summaries (`coverage-summary.json`), planted-defect `results.json` / `results.md`, `meta.json`, `summary.md`, failed-job logs, run logs | Forever, in `qa-logs` |
| Reviews (with the full logs of the runs on the reviewed commit), the text of live-scenario and evaluation runs | Forever, in `qa-logs` |
| The QA log | Forever, in `qa-logs` (each regeneration is a commit) |
| Screenshots, browser traces, videos, any binary | 90 days, as CI artifacts. Their record (name, size, sha256, link to the artifact) is kept forever in the run's `dropped.txt` |
| Full HTML coverage, logs of passing jobs | 90 days, as CI artifacts and GitHub's run logs |

**What an uploaded artifact may put in `qa-logs`.** A pull request controls what its CI run
uploads, and `qa-logs` never shrinks, so `scripts/qa/keep-reports.sh` copies only text files (by
content) named `*.xml` (JUnit), `coverage-summary.json`, `results.json` or `results.md`, each at
most 2 MB, 25 MB in all per attempt of each run (a PR can upload that on every push: bounded per
run, not overall). Every other file (not text, another name, over a limit) is not copied: it is one
line in that run's `dropped.txt` with the reason, its path, size, sha256 and a link to its artifact
(`https://github.com/<repo>/actions/runs/<run>/artifacts/<id>`, or the run's page when the artifact
is not named). Plan PR 11 uploads its JUnit report and the traces and screenshots of failed tests
in an artifact: the report is kept forever, the traces and screenshots for 90 days, and the
checksum proves later that a copy someone kept is the file the run made.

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
