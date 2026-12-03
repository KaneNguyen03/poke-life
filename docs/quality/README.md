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

`scripts/qa/save-log.sh <dir> <path>` is the only writer. It keeps the text files of a folder
and leaves out every other file, recording each one in `<path>/not-kept.txt` with its reason,
name, size and sha256 (below). Its exit codes:

| Exit | Meaning | What `archive-pr.sh` does with a review |
| --- | --- | --- |
| 0 | Saved (it prints `not kept: <n>` when files were left out), or nothing changed | archived |
| 1 | Try again later or fix the call: the folder exists already, gitleaks or `iconv` is not installed, the push failed for a reason other than a race | skipped, tried again on the next merge |
| 2 | A path outside the layout, or `QA_LOGS_REPLACE` on anything but `qa-log.md` | skipped |
| 3 | Content that may not be kept: gitleaks finds a secret in a kept file, a file holds the value of a token from the environment, or a single-file source is not text | `withheld.txt`, for good |

A binary left out is not exit 3: the text of the folder is kept and the binary is recorded.
Gitleaks prints its findings with `--redact`, so a refused secret never reaches a public Actions
log. Only `qa-log.md` is ever replaced (`QA_LOGS_REPLACE=qa-log.md`). Two saves at once both land
(it retries on the new tip). Self-test: `bash scripts/qa/qa.test.sh` (workflow `qa-scripts`),
with a stub `gh` for the scripts that read GitHub.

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

### Only text is kept forever

`qa-logs` is never rewritten, so a secret committed there stays public for good. Only a file the
scan reads end to end is committed. `scripts/qa/is-text.sh` decides from the content of the
**whole file**, never from its name or a MIME type: a regular file (not a symlink) with no NUL
byte that is valid UTF-8 from its first byte to its last. A MIME list over-refuses honest text
(`file` 5.45 calls Markdown that quotes `import { x } from "y"` `application/javascript`) and
reads only the first MiB; the whole-file check refuses every binary form tried (PNG, JPEG, zip at
any depth, a zip appended to a PNG, a compressed PNG text chunk, a compressed token after the
first MiB, UTF-16, Latin-1).

Every kept file, the list of file names and `not-kept.txt` are scanned by gitleaks, each file
under a neutral name, because gitleaks skips paths it takes for binaries (`*.png`, `*.gif`,
`*.svg`, `package-lock.json`, `node_modules/` and more, in any case): text named `notes.gif` is
scanned like any other. `gitleaks:allow` comments are ignored. A run log (`run-<id>.log`,
`failed-jobs.log`) keeps its name for the one relaxation in `scripts/qa/gitleaks-logs.toml`.
The archive scripts write run logs as text (NUL bytes and invalid UTF-8 removed), so a 5 MB cut
through a character, or a test that printed a binary byte, does not cost the log.

| Record | Kept |
| --- | --- |
| Test results and logs: JUnit XML, coverage summaries (`coverage-summary.json`), planted-defect `results.json` / `results.md`, `meta.json`, `summary.md`, failed-job logs, run logs | Forever, in `qa-logs` |
| Reviews (with the full logs of the runs on the reviewed commit), the text of live-scenario and evaluation runs | Forever, in `qa-logs` |
| The QA log | Forever, in `qa-logs` (each regeneration is a commit) |
| Screenshots, browser traces, videos, any binary | 90 days, as CI artifacts. Their record (name, size, sha256, link to the artifact) is kept forever in the run's `dropped.txt`. A binary in a hand-saved folder is not kept anywhere by these scripts; its record (name, size, sha256) is kept forever in that folder's `not-kept.txt` |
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

## Private Allure reports from codebox

`scripts/qa/allure-run.sh --name "<run name>" [--video /absolute/tab.webm]...` runs the Vitest
suites on codebox and uploads their results, with optional browser videos, to the private Allure
server (project `poke-life`), which is reachable only over the tailnet; the owner has its address.
Nothing runs in GitHub Actions; the script refuses to.

**What is uploaded.** One result per Vitest case of the API unit and integration, web, domain and
contracts suites: name, status, duration, error and stack trace when one fails, and labels. Each
case has a `feature` (the longest matching path prefix in `packages/config/allure/index.js`, for
example Catalog, Orders, Demo sandboxes) and a `story` (its first `describe`, else its file name),
so no test carries Allure code. Each `--video` (`.webm` or `.mp4`, under 100 MiB) is attached to
one extra result, feature **Menu and demo entry**, story **Live scenario**. That result passes
when the files are attached; it does not judge the scenario, which the recording script checks.
An upload over 150 MiB, or one with no case or a case without both labels, is refused.

**How it runs.** `npm ci` first. The script stops (exit 1) before anything runs when
`~/.config/allure/poke-life.env` or the executable `~/.config/allure/send-results.sh` is missing.
It waits while the 1-minute load is above 4, runs `npm run db:reset` on this checkout's own
database (ports from `npm run dev:env`), and makes its results folder with `mktemp -d` outside
the checkout: under `ALLURE_RUN_PARENT` when given, else `TMPDIR` (or `/tmp` when unset). A parent inside the checkout,
through a symlink included, is refused before anything runs; the script prints the folder, which
you remove by that exact path. Each suite runs with `ALLURE_RESULTS_DIR` set to its own absolute
subfolder (the configs add the reporter only then, so `npm test` and CI are unchanged; a relative
or empty value is refused when the Vitest config loads). A suite that writes no results (a
`--reporter` on the command line replaces the configs' reporters) stops the run before upload.
The results are merged and sent with
`(set -a; . ~/.config/allure/poke-life.env; set +a; ~/.config/allure/send-results.sh poke-life <dir> "<name>")`.
The credentials exist only in that subshell. A trap runs `npm run db:destroy`. Failed cases are
uploaded as failures and the script then exits 1. The API unit suite runs as
`vitest run --project unit`: the `dev-env.test.mjs` step of its `npm test` is not Vitest and fails
while this checkout's database holds its port.

**Reading the report.** The script prints the report URL, as `send-results.sh` gives it. The
sign-in page is on the Allure server over the tailnet; the owner has the address. Sign in, open
`poke-life`, then the run.
**Behaviors** groups cases by feature, then story; open a case for its result and error. In the
live-scenario result, expand each video under **Test body** and press play. The server keeps the
latest 20 reports.

**Nothing from it is posted publicly.** Videos and failures can show account data (sandbox names
and emails). Keep videos and screenshots outside the repository, and never put report content in
a GitHub comment, a CI artifact or `qa-logs` (public). The script's guard is tested without the
server by `scripts/qa/allure.test.mjs` (in `qa.test.sh`, job `qa-scripts`); the label map by
`packages/config/allure/index.test.js` (`npm test`).
