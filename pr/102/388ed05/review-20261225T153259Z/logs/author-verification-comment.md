KaneNguyen03 2026-12-25T13:57:26Z
Verification at `ac5e382` (the scripts are as at `72a865e`; `ac5e382` changes only the README). It answers review 6507856035. Evidence: [`pr/102/ac5e382/fix-20261225T135521Z`](https://github.com/KaneNguyen03/poke-life/tree/d3f9417aed0db96fa41f873a11aaf48fc533491d/pr/102/ac5e382/fix-20261225T135521Z), saved with `main`'s `save-log.sh`.

## The six

| Item | Commit | What changed | Check | Red run |
| --- | --- | --- | --- | --- |
| S3 | `f4ba867` | The two comments at `qa.test.sh:157` and `:686` dropped. | `git diff origin/main -- scripts/qa/qa.test.sh` adds no `#` line but three `#!/bin/sh` inside heredocs. | n/a |
| N1 | `19c46de` | Last line: `could not push in <s> s (pushes lost to a race: <n>; retries that could not fetch qa-logs: <m>)` (`save-log.sh:222`, `:227`, `:291`). | `qa.test.sh:206`: every push lost, so `<n>` equals the hook's count of pushes, `<m>` is 0. `qa.test.sh:210`: one push lost, then every fetch fails (a `git` wrapper), so `<n>` is 1 and `<m>` equals the failed-fetch lines. | Against `224ef893`'s script, `:206` got `0 1 1 1` and `:210` got `1 0 1`. Its line was `could not push in 4 s (17 attempts, each lost to another push)` after 1 push and 16 failed fetches. This head's: `(pushes lost to a race: 1; retries that could not fetch qa-logs: 19)`. |
| S2 | `8d5c4ad` | Each wait prints its window: `trying again in 0.153 s (window 0.400 s)` (`save-log.sh:233`). | `qa.test.sh:212`: the fetch-failure 4 s save's first four windows are `0.100 0.200 0.400 0.400`, and every window of the all-race 4 s save fits that sequence (at least 2). `:207` reads the new line. | K2 (`window=$window` at `save-log.sh:235`): `FAIL the window starts at 0.1 s and doubles up to its 0.4 s cap ... (got 0.100 0.100 0.100 0.100 0, want 0.100 0.200 0.400 0.400 1)`. |
| S1 | `ff7fb92` | Header `save-log.sh:24-34`: the deadline is per save; which jobs make several saves; `qa-log` can run into its limit. Body `Tradeoffs`. | Sentences below. | n/a |
| N8 | `72a865e`, `ac5e382` | `docs/quality/README.md:32-38` (what `archive-review.sh` answers) and `:46` (the exit-1 row). | Sentences below; `prettier --check` and `doc-links.mjs` exit 0. | n/a |
| N5 | body | `Blast Radius` names the fallback. | Sentence below. | n/a |

## Each new or changed sentence, and what makes it true

`scripts/qa/save-log.sh`, header:
- `:24-25` "Exit 1 ... the push failed": a refusal that is not a race, `:286-289`. "or lost a race and no retry landed in 240 s": `:222` (deadline), `:226-228`. A second try happens only after a lost race (`:291`; every other path exits), so the deadline line follows a lost race.
- `:30` "The 240 s are per save": the deadline is set once per run of the script, at the loop's start (`:222`), from `240000` (`:51`).
- `:30-31` "test-logs (10 minutes)": `test-logs.yml:34`. "makes up to four saves, the run's and one per planted tier": `test-logs.yml:44` runs `archive-ci-run.sh`, which saves the run (`archive-ci-run.sh:61`) and then each scored folder (`:65`). `eval-results.mjs` scores one folder per planted artifact, and there are three (`eval-results.mjs:7-11`, `:152`). "and stops at the first that fails": `set -euo pipefail` (`archive-ci-run.sh:17`).
- `:31-32` "qa-log (15 minutes)": `qa-log.yml:21`. "makes one per review not yet kept": `qa-log.yml:46` runs `archive-pr.sh`, which skips a kept review (`archive-pr.sh:32`) and otherwise runs `archive-review.sh` (`:33`), whose save is `archive-review.sh:53`. A withheld review gets one save of `withheld.txt` instead (`archive-pr.sh:46`). "then qa-log.md": `qa-log.yml:48`. "and the trend page": `qa-log.yml:54`, `eval-trend.mjs:203-207`.
- `:32-33` "and goes on after a failed review save": `archive-pr.sh:52-53`.
- `:33-34` "against a remote that refuses every push, three such reviews and qa-log.md take more than 960 s and run into its time limit": each save ends at its deadline at the earliest (`:222`, `:226-228`; your measured 243.3 s). The step runs them in sequence (`qa-log.yml:41-48`), so 4 × 240 s = 960 s, more than 900 s (`qa-log.yml:21`).

`docs/quality/README.md`:
- `:32-33` "Once it has read the review from GitHub, `archive-review.sh` reads `review.md` in the review's folder at the tip of `qa-logs`": `archive-review.sh:21-24`, then `:25-26`.
- `:33-35` "first line `# Review <id> on #<n>` ... saves nothing and prints one line, `url: ...`, with exit 0": `archive-review.sh:27`, `:31-32`.
- `:35-36` "any other first line ... saves nothing and exits 1": `archive-review.sh:27-29`.
- `:36-38` "When the tip or `review.md` cannot be read (no such file, an error, a rate limit), it builds and saves the review as before, and `save-log.sh` decides": `archive-review.sh:25-26` is one `if` over both `gh api` calls; any failure falls through to `:34-53`.
- `:46`, exit 1, each clause against `save-log.sh`:
  - `QA_LOGS_RACE_MS` not three whole numbers of at most nine digits, without leading zeros, one space apart: `:52`.
  - A tool not installed: `:76-80`. `not-text-exit` cannot be read: `:84`.
  - A file cannot be read or copied for the scan: `:87-89`. A file cannot be checked for text: `:97`.
  - gitleaks does not finish in 120 s: `:159`. It ends with an exit other than 0 or 1: `:158-160`.
  - The report cannot be checked: `:162-166`. A scan copy cannot be made: `:177`, `:184`.
  - The folder exists with other content: `:252-253`. The push failed for a reason other than a race: `:287-289`.
  - A push lost a race and no retry landed within 240 s: `:226-228`.
  - The remote could not be asked after the push: `:274-276`. Its `qa-logs` does not hold the commit: `:280-282`.
  - The third column is unchanged: `archive-pr.sh:52`.

The body:
- "Each wait prints `trying again in <s> s (window <w> s)`": `save-log.sh:233`. "After 240 s it exits 1 with `could not push in 240 s (pushes lost to a race: <n>; retries that could not fetch qa-logs: <m>)`": `:227-228`, counted at `:291`.
- `Tradeoffs` repeats the header's per-save sentences (sources above). Its added clauses:
  - "a remote that refuses every push ends it after one save, in about 4 min": `archive-ci-run.sh:17`, `:61`. Your 243.3 s for one save, plus the job's checkout and gitleaks install (`test-logs.yml:35-43`).
  - "`main`'s saves end in about 2 min": `main`'s loop makes 5 attempts with 2, 4, 6 and 8 s waits (`save-log.sh:208-263` on `0a62b9f`). Your 34.3 s per save makes four saves about 137 s.
  - "This pull request adds no budget shared across saves": no workflow names `QA_LOGS_RACE_MS` (`grep -rl QA_LOGS_RACE_MS .github/` finds none), and no caller sets it.
- "What such a `qa-log` run leaves unsaved, the next merge's run saves: it archives every review not yet kept and rebuilds both pages":
  - It runs on every push to `main` (`qa-log.yml:7-8`) over every PR from #11 (`:46`).
  - `archive-pr.sh` tries again every review not kept (`:14-15`, `:32`, `:52`).
  - `qa-log.md` and the trend page replace themselves (`qa-log.yml:48`; `eval-trend.mjs:206`, `QA_LOGS_REPLACE`).
- "That is not true of `test-logs`: an attempt whose archive failed stays out of `qa-logs` until its `test-logs` run is re-run or `archive-ci-run.sh` is run by hand":
  - One `test-logs` run per completed run of the listed workflows (`test-logs.yml:9-24`), archiving that run's attempt (`:44-47`).
  - Nothing else archives it but a hand run (`archive-ci-run.sh:8-9`).
- `Blast Radius`, "except when GitHub cannot be asked (a 404 on the tip, a 500, a rate limit): it then falls back to the old path, and can end with exit 1 ("already exists with other content"), having overwritten nothing": the fall-through is at `archive-review.sh:25-26`. Then `save-log.sh` refuses a folder with other bytes (`:252-253`) or reports one with the same bytes as saved (`:248-250`); it never replaces a folder (`:247-253`).

## Runs

`nice -n 10`, one at a time. Each started when the 1-minute load was 7 or less, or after 6 minutes of waiting.

| Run | Start (UTC) | Waited | Load at start | Time | Peak load | Result |
| --- | --- | --- | --- | --- | --- | --- |
| thirty alone 1 | 13:25:17 | 110 s | 6.74 | 56.9 s | 23.99 | 3/3 |
| thirty alone 2 | 13:30:44 | 270 s | 6.73 | 42.2 s | 22.74 | 3/3 |
| thirty alone 3 | 13:32:37 | 71 s | 6.57 | 77.3 s | 31.47 | 3/3 |
| full 1 | 13:35:21 | 70 s | 6.68 | 566.9 s | 26.80 | 383/383 (thirty-racer 55 s) |
| full 2 | 13:44:48 | 0 s | 5.44 | 587.5 s | 22.40 | 383/383 (thirty-racer 43 s) |

The new and changed checks alone at the head: 10/10, at load 8.5 to 11.6.

## CI at `ac5e382`

All 25 jobs pass: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-e2e`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts` (383/383 in 4m53s), `review-scorer-selftest`, `secret-scan`, `typecheck` and `unit`. `publish` and CodeRabbit are skipped.

`main` is now `c3a0618e` (#103). Nothing there touches the four files, and the branch merges cleanly; it is not updated here.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

