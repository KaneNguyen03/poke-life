# Item 3: gh versions, the 410, and what gh prints for other runs

## The qa-log job's runner
- qa-log run 51876428735 (main d4007533, 2026-12-26 01:17 UTC), job log lines 16-19:
  `Image: ubuntu-26.04`, `Version: 20261214.36.1`, Included Software `.../ubuntu26/20261214.36/images/ubuntu/Ubuntu2604-Readme.md`.
- That readme, line 99: `- GitHub CLI 2.107.0`.
- codebox (where the review-pr skill runs archive-review.sh by hand): `gh version 2.45.0 (2025-07-18 Ubuntu 2.45.0-1ubuntu0.3)`.

## The expired log (410)
- gh 2.45 on codebox, `gh run view 30862477539 --repo cli/cli --log` (run created 2026-08-03, past 90 days):
  exit 1, stderr `failed to get run log: HTTP 410: Server Error (https://api.github.com/repos/cli/cli/actions/runs/30862477539/logs)`.
  Raw `gh api repos/cli/cli/actions/runs/30862477539/logs`: `gh: Server Error (HTTP 410)`.
- gh 2.107.0 source (`pkg/cmd/run/view/view.go`): `getLog` returns `log not found` only for 404, else the api.HTTPError;
  `runView` wraps it as `failed to get run log: %w` (line 344). go-gh v2.17.1 `HTTPError.Error()` is
  `HTTP %d: %s (%s)` (or `HTTP %d (%s)` with no message). So 2.107 prints the same first line for the same 410:
  the script's `^failed to get run log: HTTP 410` matches on both versions.
- No poke-life run is older than 90 days (`actions/runs?created=<2026-09-27`: total 0), so no expired poke-life log exists yet.
- A log deleted by hand: not tried (no delete allowed). Both versions turn a 404 into `failed to get run log: log not found`
  (2.45 view.go:419, 2.107 view.go:498); anything but a 410 is refused by the script.

## gh 2.45 prints nothing for the job-level zip layout (exit 0)
- gh 2.45 `attachRunLog`/`displayRunLog` (view.go:487-560) print only step files matching `<job>/<n>_.*\.txt`; a step
  with no match is skipped (`if step.Log == nil { continue }`).
- Run 51884568879 (qa-scripts on e3356420): the zip holds `0_qa-scripts.txt` (55,626 bytes) and `qa-scripts/system.txt`.
  `gh run view 51884568879 --log` on gh 2.45: exit 0, 0 lines.
- Run 51661854609 (pr-guards on 0461cafc, cancelled): zip holds `1_guards-selftest.txt` (1,768), `2_pr-title.txt` (9,091),
  `3_secret-scan.txt` (9,111) and three system.txt; gh 2.45 `--log`: exit 0, 0 lines.
- So on codebox, archive-review.sh writes such a run's log as an empty file and goes on: the exit status it now checks is 0.

## gh 2.107 refuses a cancelled run with a job that never started
- gh 2.107 `populateLogSegments` (logs.go:93-155): a job that is not `skipped` and has no step file and no
  `^\d+_<job>\.txt$` file in the zip gets an `apiLogFetcher`: `GET repos/<o>/<r>/actions/jobs/<id>/logs`; a 404 there
  becomes `log not found: <job id>` (logs.go:53-54), not prefixed by `failed to get run log`.
- Run 51661854609 jobs: `harness-change` and `plan-scope` are `cancelled` with 0 steps; the zip has no file for either.
  `gh api repos/KaneNguyen03/poke-life/actions/jobs/159692814938/logs`: `gh: HTTP 404`, body `BlobNotFound`
  (same for 159692815172); job 159692815346 (1 step, ran): exit 0, 1,768 bytes.
- So on the qa-log runner, `gh run view 51661854609 --log` ends `log not found: 159692814938`, exit 1, and archive-review.sh at
  this head exits 1 for every review of 0461caf it is asked to build, on every run.
- 52 cancelled runs on the repository; 27 have a job that is cancelled with 0 steps (all pr-guards). Their commits carry
  QA reviews on #44, #52, #62 (two commits), #67, #74, #79, #80, #81, #85 (two), #86, #89, #91 (two), #93, #98, #101 (two), #19.
- Skipped runs (review-verdict, test-logs, Uptime: 309): gh 2.45 `--log` on 51811748918 and 51912478130: exit 0, empty;
  2.107 leaves skipped jobs out (`IsSkipped`), so these pass on both.

## The layout changes after a run ends
- run 51872894239 (qa-scripts on 7d41e9f, ended ~00:50 UTC): the zip gh 2.45 cached in the host's shared temp
  folder ($TMPDIR/gh-cli-cache) at 01:15 holds 10 entries: `0_qa-scripts.txt`, `qa-scripts/system.txt` and step files
  (`qa-scripts/1_Set up job.txt`, `qa-scripts/2_Run actions_checkout@v5.txt`, ...). From it gh 2.45 prints 579 lines.
- The same run's zip fetched at 07:5x: `0_qa-scripts.txt` (54,248 bytes) and `qa-scripts/system.txt` only.
  gh 2.45 with TMPDIR in scratch (fresh cache): exit 0, 0 lines. Same for 51839929286, 51884568879, 51661854609.
- gh 2.45 keeps that cache in $TMPDIR/gh-cli-cache (view.go:429, os.TempDir()), not under XDG_CACHE_HOME.
