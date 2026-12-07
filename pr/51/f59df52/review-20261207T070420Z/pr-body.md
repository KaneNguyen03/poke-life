## Why

`qa-scripts` is required, and `FAIL Allure guard and video self-test (got 1, want 0)` turned it red on `main` at `6cf541e` (run 47714955181), on `8dc55ec`, and on attempt 1 of this PR's first two heads. `qa.test.sh` printed only that line, so no log named the case.

## What changed

- **The cause, in `scripts/qa/allure-run.sh`:** the run's start was `date +%s%3N`.
  - On this PR's third head the failure named itself: `S4 ... the run time: stop 1796612094338 is before start 1796612094640`. The recording's stop, read by Node after the suites, came out 302 ms before its start, read by `date` before `db:reset`.
  - The runner's `date`, from Ubuntu 26.04's Rust coreutils, can print the milliseconds wrongly. That fits a failure about one run in ten.
  - The start is now read with Node's `Date.now()`, the clock `video.mjs` uses for the stop.
- **A new pin:** `S4: the recording time comes from the run, not from the date command` puts a `date` stub on `PATH` that prints a far-future time. Before the fix it failed, `stop ... is before start 9999999999999`; it passes now. S4's own run-time check is split into its three bounds, each printing its values.
- **`qa.test.sh`:** when a `node --test` or unit file run through a temp file fails, its output is printed under the `FAIL` line, so the job log names the case. The one-line `ok` stays for a pass. Stub test files show both.
- **The three signal cases**, made steadier on the way:
  - they signal only after the script holds its child;
  - "stopped" is read from `/proc/<pid>/stat`, not `kill -0`;
  - the TERM cases check the stub when `db:destroy` starts;
  - one 60 s limit;
  - a child that exits while being read is skipped (CodeRabbit).

## Scope

`scripts/qa/allure-run.sh` (one line), `scripts/qa/allure.test.mjs`, `scripts/qa/qa.test.sh`.

## Tradeoffs

- The `date` bug was not reproduced here: GNU `date`, and Rust `uu_date` 0.13.0 and 0.2.2 built locally, all print 13 correct digits. The evidence is the CI values above.
- The signal-case changes were made before the cause was known. They fix real windows in the test but did not cause the CI failures: 200 runs at `6cf541e` under `CPUQuota=25%` passed.

## Blast Radius

Test code, plus the run-start line of `allure-run.sh`. The recordings' start time in real uploads was wrong on a system with that `date`; it is now Node's clock.

## Verification

- `qa-scripts` on the head `3113f89`: 5 of 5 green (attempt 1 and four re-runs). On the two heads before, attempt 1 failed in S4 each time.
- On a fresh clone of the head: `allure.test.mjs` 35/35, `qa.test.sh` 214/214, and prettier, `plan-scope` (no route), gitleaks and the comment grep all clean.
- 200 runs of the signal cases under `CPUQuota=25%` with 0 failures, and the four mutants each failing their case: see the build comment.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

