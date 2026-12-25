# Review 6507856035 on #102

- Reviewed commit: `224ef893afb2557e47faf89a65f16c5fd22a812e`
- Submitted: 2026-12-25T13:00:43Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/102#pullrequestreview-6507856035

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 224ef893afb2557e47faf89a65f16c5fd22a812e, run in a scratch clone on a shared two-core Linux host.

**Verdict: pass with conditions.** Everything `main`'s `save-log.sh` refuses is still refused with the same status and message, the commit that lands is still exactly what the scan read, no printed line holds a credential, and the two faults the thirty-racer test found are real and fixed. Three things should change first: the 240 s deadline counts per save while `qa-log` makes several saves in one 15-minute job, no test notices if the window stops doubling, and `qa.test.sh` gains two comments that are not on the keep list.

The head is GitHub's merge of `main` `0a62b9f0` into the author's `7b77fdb1`, so the clone is the head itself. Logs: [`pr/102/224ef89/review-20261225T125841Z`](https://github.com/KaneNguyen03/poke-life/tree/3dc29a30d8488e997c775afd1d4928245786a34c/pr/102/224ef89/review-20261225T125841Z) (its `README.md` lists each file; `probes/` holds the scripts that made them).

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Merge commit | `git cat-file -p 224ef893`, `gh api …/commits/224ef893…` | Parents `7b77fdb1` and `0a62b9f0`, committer GitHub, signature verified (`valid`). It brings 10 files from `main` (ops, runbook, backup, restore, systemd job, their tests), none of the four files of this PR. The author's six commits each have one parent. `git merge-tree --write-tree origin/main 224ef893` equals the head's tree `dc4f00ed`. |
| Scope | `main`'s `plan-scope.mjs --pr 102`, and with CI's environment | `Route: none needed (no product path changed).`, exit 0. Four files, no workflow. |
| Title, harness list | `main`'s `pr-title.mjs`, `harness-change.mjs` | Exit 0. Harness files: `archive-review.sh`, `qa.test.sh`, `save-log.sh`. |
| Links, guards | `doc-links.mjs --list`, `doc-links.test.mjs`, `guards.test.mjs` | Exit 0; 15/15; 94/94. |
| Lint | `npm ci`, `npm run lint` | Exit 0 (ESLint, then `prettier --check .`). |
| Secrets | `gitleaks git . --log-opts=0a62b9f0..224ef893` | 6 commits, no leaks. No `.env` tracked (only `.env.example`). |
| Refusals, `main` against head (item 2) | 33 cases against bare repositories, `main`'s and the head's `save-log.sh` | With `QA_LOGS_RACE_MS` unset, all 31 cases give the same exit and the same message on both (below). |
| Two saves of one folder started together | 5 pairs with the same bytes, 5 with other bytes, head | Same bytes: 5 of 5 land one commit, both exit 0, the folder holds the bytes once, no merge; in 1 of 5 the loser printed only `nothing changed` (N4). Other bytes: 5 of 5 land one commit; the loser exits 1, "already exists with other content"; the folder holds the winner's bytes. |
| Loop (item 3) | race-refusing remote, failing fetch, hanging remote, 17 forms of the variable | Below. |
| Credentials in output (item 5) | a fake credential in an `http://user:…@` remote URL, served by `git http-backend` and a closed port | 0 lines hold it, on `main` and the head, in 4 cases each (git prints the URL without the user part). |
| Two faults on `main` (item 4) | the PR's 14 new checks, run alone against `main`'s scripts and the head's | `main`: 8 of 14 red, the refetch check with exit 128 and the 130 KB check with "not a race". Head: 14/14. |
| Pipe against here-string | 300 tries per size, the race line followed by filler | `main`'s pipe reads a race as "not a race" 0/300 at 300 B and 5 KB, 1/300 at 20 KB, 261/300 at 70 KB, 300/300 at 140 KB. The here-string: 0 at every size. A NUL byte is dropped by the command substitution, with a warning, and the text is still read as a race. |
| `archive-review.sh` (item 7) | 11 cases with a stand-in `gh` on `PATH`, head and `main` | Below. |
| `archive-review.sh`, real and read-only | `scripts/qa/archive-review.sh 101 6504955929` (head), a review `qa-logs` holds | Exit 0 in 2.1 s, one line `url: https://github.com/KaneNguyen03/poke-life/tree/98c17506a3aa91eefcabd3e9e7dbf96a1a973e91/pr/101/b927db4/review-20261225T062225Z (review 6504955929 on #101 is archived already)`. The `qa-logs` tip was the same before and after. |
| `scripts/qa` tests (item 6) | `bash scripts/qa/qa.test.sh`, 4 runs, 2 of them under two busy loops of mine | 4 of 4 pass, 381/381 each: 482 s and 461 s; under the busy loops 948 s and 903 s. |
| Thirty-racer test alone (item 6) | its 17 lines with the suite's preamble, 10 runs, 5 under the busy loops | 10 of 10 pass, 3/3 checks each: 35, 34, 27, 94 and 102 s; under the busy loops 55, 60, 86, 41 and 50 s. |
| CI | `gh pr checks 102`, check runs of `224ef893` | 28 check runs: 26 success (the 25 jobs, and CodeRabbit), `publish` and `review-verdict` skipped. `qa-scripts` 381/381. |
| `qa-scripts` time | job times from the API | This head 272 s, `7b77fdb1` 275 s. `main`'s last 9 push runs: 216 to 325 s, median 273 s. Limit 10 min. The thirty-racer test took 17 s in the job's log (10:41:20 to 10:41:37). |

### Refusals (item 2)

Each case ran against fresh bare repositories with `main`'s and the head's script. Before the push: a path outside the layout, `..`, `QA_LOGS_REPLACE` on another path and on a log, a missing source, a folder as `evals/review/trend.md` (exit 2 each); the value of `$GH_TOKEN` in a file, a token in a file, in a file name and in the message, a single file that is not text, a `.gitattributes` and a `.gitignore` in the saved folder (exit 3 each); no gitleaks, no node, an unreadable file, gitleaks ending with exit 2, the folder there with other bytes (exit 1 each); the same bytes again (exit 0, "is in qa-logs already"). At and after the push: a hook that refuses (exit 1, "not a race"), a remote that cannot be asked after the push, a remote that drops the commit (exit 1 each). On a retry, after the first push lost to a racer's commit: an unrelated folder (exit 0, linear, the racer's commit is the parent), a `.gitattributes` or `.gitignore` added at the root by the racer (exit 3, "not what the scan read (its files)"), a racer folder at the same path with other bytes (exit 1, "already exists"), a refusal on the retry that is not a race (exit 1). The only differences: with `QA_LOGS_RACE_MS="a b c"` the head stops (exit 1), and with `QA_LOGS_RACE_MS="1 2"` and a bad path the head exits 1 where `main` exits 2 (N3).

### The loop (item 3)

| Run | Head | `main` |
| --- | --- | --- |
| Every push refused as a race, real numbers | exit 1 after 243.3 s (scan included), 55 pushes, 54 waits, longest 7.965 s, last line `could not push in 240 s (55 attempts, each lost to another push)` | exit 1 after 34.3 s, `could not push after 5 attempts` |
| The same, `4000 100 400` | exit 1 after 7.7 s, 6 pushes, the 4 s line | |
| The same, `10000 2000 8000` | exit 1 after 13.3 s, first waits 0.036, 0.925, 3.864, 3.952 | |
| One race, then every fetch fails, `4000 100 400` | exit 1 after 6.4 s: 1 push, 13 failed fetches, last line `could not push in 4 s (14 attempts, each lost to another push)` (N1) | exit 128 after 3.8 s, `fatal: a branch named 'qa-logs' already exists` |
| First fetch hangs (a socket that never answers) | killed by my 60 s limit | killed by my 60 s limit |
| Push hangs | killed by my 30 s limit | killed by my 30 s limit |
| A push error that is not a race | exit 1 at once, "not a race; giving up" | the same |

The variable: `0 0 0` and `1 1 1` end at the first lost race ("in 0 s (1 attempts …)"); `999999999 1 1` retries with 0 ms waits until my 30 s limit (197 pushes); `3000 8000 2000` caps each wait at what is left and ends in 3 s; empty means the default. Refused with exit 1 before anything runs: `1000000000 1 1`, `1 2`, `1 2 3 4`, `a b c`, ` 1 2 3`, `1 2 3 `, `01 2 3`, `1  2 3`, tabs, a trailing newline, `-1 2 3`, `1e3 1 1`. No workflow names `QA_LOGS_RACE_MS`, and GitHub does not put a repository variable into a job's environment unless the workflow names it, so CI cannot set it by accident. The waits: 30 `bash` processes started at once drew 30 different first values; in my 10 thirty-racer runs of the head, 2,102 printed waits were all inside their window (0.25, 0.5, 1, then 2 s), and every racer that waited drew a sequence of its own (1 to 3 first waits per run fall in the same millisecond, as 28 draws among 250 values do by chance). `date +%s%3N` gives 13 digits and `sleep 0.250` sleeps 256 ms here (GNU coreutils 9.4); on the runner, the `qa-scripts` job's 4 s deadline check, which reads `date +%s%3N`, passed.

The callers: `test-logs` (10 min, `test-logs.yml:34`) runs `archive-ci-run.sh`, one save for the run and one per planted tier, up to 3 more (`archive-ci-run.sh:61`, `:65`), under `set -e`; `qa-log` (15 min, `qa-log.yml:21`) saves every review not yet kept (`archive-pr.sh`), then `qa-log.md`, then the trend page in a second step; by hand there is no limit. See S1.

### `archive-review.sh` (item 7)

| Case | Head | `main` |
| --- | --- | --- |
| Not in `qa-logs` | builds and saves, exit 0 | the same |
| Archived already, run logs changed since | exit 0, one `url:` line, 3 `gh` calls (the review, the tip, `review.md` at `?ref=<tip>`), nothing pushed | exit 1, "already exists with other content" |
| The folder holds review 21, asked for review 22 | exit 1, "holds another review", nothing pushed | exit 1 (save-log's message) |
| Tip read 404, other bytes / same bytes | falls back to the old path: exit 1 "already exists" / exit 0 "in qa-logs already" | the same |
| `review.md` read 500, rate limit | falls back: exit 1 "already exists" | the same |
| `review.md` answered 200 with nothing | exit 1 "holds another review" (N5) | exit 1 "already exists" |
| GitHub down after the review read | exit 1 at the next read | the same |
| `archive-pr.sh`, tree unreadable, review archived | prints the `url:` line, counts it saved | skips it, tried again on the next run |
| `archive-pr.sh`, two reviews of one commit in one second | tree unreadable: review 22 skipped on every run; tree read: both "kept already" (N6) | skipped / both "kept already" |

No failed question leads to an overwrite: the fallback is `main`'s path, and `save-log.sh` never replaces a folder. No failed question is read as "archived": only a 200 whose first line is `# Review <id> on #<pr>` is. `archive-pr.sh:34` reads the exit-0 output with `grep -E '^(saved|url):'` under `set -e`, which the `url:` line passes (case above).

### Mutation run

Each change was made in a copy of the head's `scripts/qa`, then the PR's 14 new checks ran against it (with the suite's preamble, stand-in `gh` and fixtures).

| # | Change | Result |
| --- | --- | --- |
| A1 | the author's: a fixed wait, `pause=$window` | killed: "a second save draws other waits" got `same` |
| A2 | the author's: no deadline (`if false` for the check) | killed: the 4 s deadline check got `0 1 1 1` |
| A3 | the author's: "archived already" by the folder alone (first-line check skipped) | killed: review 22 got exit 0 and a `url:` line |
| K1 | mine: the fetch-failure `continue` removed | killed: exit 128 |
| K2 | mine: the window never doubles, `window=$window` | **survived**: 14/14, and the thirty-racer test passed with it (3/3, 136 s) (S2) |
| K3 | mine: race pattern narrowed, `cannot lock ref` dropped | killed: 4 checks |
| K4 | mine: the first-line check ignores the id, `!= "# Review "*` | killed: review 22 got exit 0 |
| X1 | the wait no longer capped at what is left | **survived** (N2) |
| X2 | `non-fast-forward` dropped from the race pattern | **survived** (N7; on `main` no test pins it either) |
| X3 | `?ref=$tip` dropped from the `review.md` read | **survived**: the stand-in `gh` drops the query (N7) |
| X4 | the `QA_LOGS_RACE_MS` check removed | killed: the variable check got `0 none` |
| X5 | the window quadruples | killed: a second wait past 0.2 s |

### Item 6, the runs

Each run started at a 1-minute load of 6 or less, or after 4 minutes of waiting; `nice -n 10`; one at a time.

| Run | Start (UTC) | Waited | 1-min load at start | Time | Peak 1-min load | Result |
| --- | --- | --- | --- | --- | --- | --- |
| full 1 | 11:23:16 | 20 s | 5.37 | 482 s | 20.52 | 381/381 |
| full 2 | 11:31:18 | 0 s | 5.20 | 461 s | 24.18 | 381/381 |
| thirty 1 | 11:38:59 | 0 s | 1.53 | 35 s | 12.65 | 3/3 |
| thirty 2 | 11:40:24 | 50 s | 5.15 | 34 s | 19.42 | 3/3 |
| thirty 3 | 11:42:28 | 90 s | 5.51 | 27 s | 14.53 | 3/3 |
| thirty 4 | 11:44:05 | 70 s | 5.50 | 94 s | 31.71 | 3/3 |
| thirty 5 | 11:47:19 | 100 s | 5.62 | 102 s | 34.33 | 3/3 |
| thirty, K2 mutant | 11:53:02 | 240 s | 8.59 | 136 s | 40.81 | 3/3 (K2 survives) |
| full 3, busy | 12:00:39 | 240 s | 8.60 | 948 s | 22.96 | 381/381 |
| full 4, busy | 12:20:28 | 240 s | 6.38 | 903 s | 19.29 | 381/381 |
| thirty 6, busy | 12:35:31 | 0 s | 5.62 | 55 s | 24.04 | 3/3 |
| thirty 7, busy | 12:38:36 | 130 s | 5.40 | 60 s | 22.83 | 3/3 |
| thirty 8, busy | 12:43:37 | 240 s | 7.49 | 86 s | 36.48 | 3/3 |
| thirty 9, busy | 12:49:03 | 240 s | 7.52 | 41 s | 18.87 | 3/3 |
| thirty 10, busy | 12:53:44 | 240 s | 9.23 | 50 s | 25.66 | 3/3 |

"Busy": two `bash -c 'while :; do :; done'` loops of mine at `nice -n 10`, started at 11:56:38 and stopped by their pids at 12:54:34, the moment the block ended. No run failed. The peak load includes the other work on the host. The thirty-racer runs lifted the 1-minute load from 1.5 to 9.2 at their start to 12.7 to 36.5. During full run 1, I also ran small probes. On CI's runner, the thirty-racer test took 17 s and the job 272 s.

## Should fix

**S1. The 240 s deadline is per save, and `qa-log` makes several saves in one 15-minute job.** `save-log.sh:29` says "240 s fits inside the 10 minutes of test-logs and the 15 of qa-log", which holds for one save. `qa-log.yml:46` and `:48` run `archive-pr.sh`, one save per review not yet in `qa-logs`, then the `qa-log.md` save, and `archive-pr.sh` goes on after a failed save. Against a remote that refuses every push as a race, one save now takes 243.3 s (measured with the real numbers), where `main`'s took 34.3 s. I ran the step's saves (three reviews not yet kept, then `qa-log.md`) with a stand-in `gh`: with the deadline at a tenth (`24000 2000 8000`), 103 s (78 s for `archive-pr.sh`, 25 s for `qa-log.md`, each save ending at its deadline); `main`, 129 s. At full scale that is about 4 × 243 = 972 s of saves alone, past the job's 900 s. With two reviews pending, 3 × 243 = 729 s plus the job's other work (its recent runs took 3 to 5 minutes in all) comes to about the limit. `main`'s saves end in about 2 minutes, with a failed step. The last 12 `qa-log` runs archived 0 or 1 review each, so this needs pending reviews and a remote that keeps refusing. `test-logs` fits: its first failed save ends `archive-ci-run.sh` under `set -e`, after about 4 minutes. Its 4 saves (the run, then up to 3 tiers) reach 10 minutes only if three of them each land late in their 240 s. Fix: give a caller that makes several saves one budget, for example `archive-pr.sh` passing a shorter `QA_LOGS_RACE_MS` to the reviews it archives, or `save-log.sh` honouring an absolute deadline the caller sets once. Or state the bound per job in the header and the body.

**S2. No test pins the window's doubling.** The header (`save-log.sh:28`) and the body promise a window "that starts at 2 s and doubles up to 8 s". With `save-log.sh:231` changed to `window=$window` (K2), the 14 new checks pass and the thirty-racer test passes (3/3 in 136 s). `qa.test.sh:208` checks only that each wait stays under its window. The test at `qa.test.sh:209` pins the default string and the header sentence, not the doubling. A cheap, deterministic fix: print the window with each wait (`trying again in 0.153 s (window 0.4 s)`) and pin the sequence 0.1, 0.2, 0.4, 0.4 in the 4 s test.

**S3. Two comments that are not on the keep list.** `qa.test.sh:157` (`# Thirty saves started at once …`) and `qa.test.sh:686` (`# archive-review.sh run again after qa-log.yml archived the review …`). They are not a licence header, a vendor or protocol rule with its link, a lint suppression, a doc comment on a public API, or an issue link (`AGENTS.md`, Rules). Before this PR, the last commit that added a comment to this file was `9cf61d0a`, 60 commits back. Fix: drop them; the `ok` lines already say the same. The new header lines of `save-log.sh` and `archive-review.sh` are the scripts' public descriptions and are fine.

## Notes

**N1. The last line can be untrue when the retries' fetches failed.** After one lost race and 13 failed fetches, the head says `could not push in 4 s (14 attempts, each lost to another push)`, but only 1 push was made (`save-log.sh:223`; `:235` to `:237` count a failed fetch as an attempt). CodeRabbit's comment on line 223 says the same.

**N2. One attempt starts after the deadline, and the cap is not pinned.** The wait is capped at what is left (`save-log.sh:227`), and then the fetch, commit and push run with no second check. The 4 s run ended 7.7 s after the start (about 2 s of scan before the deadline) and the real run after 243.3 s. That is "not much later". X1 (cap removed) survives. CodeRabbit's comment on line 230 asks for a second check.

**N3. A malformed `QA_LOGS_RACE_MS` is checked before the layout** (`save-log.sh:48`). With `QA_LOGS_RACE_MS="1 2"`, a path outside the layout exits 1, not 2. The message says "not three whole numbers" for `1000000000`, which is a whole number but has ten digits.

**N4. Two races on the same folder end differently from the refusal without a race (pre-existing; `main` does the same).** (a) A racer has saved the same bytes at the same path. The loser prints `save-log: nothing changed in <dest>` and exits 0, with no `saved:` or `url:` line. Under `set -e`, `archive-pr.sh:34` (`grep -E '^(saved|url):'`) then ends `archive-pr.sh` with exit 1. (b) A racer has saved part of the same files, with the same bytes. The retry adds its other files into that folder and exits 0 (`saved:`), where without the race it would refuse with "already exists with other content". The cause: `save-log.sh:287` deletes the folder from the work tree, and `checkout -B` (`:234`) does not restore a path whose blob is unchanged, so `[ -e "$tmp/$dest" ]` (`:243`) does not see it. Testing the fetched tree instead (`git cat-file -e "FETCH_HEAD:$dest"`) would make both cases refuse or report as they do without a race. Two real saves of one folder with the same bytes, started together, gave case (a) once in 5 pairs.

**N5. The "archived already" reads fail open** (`archive-review.sh:25` to `:26`). A 404, 500 or rate limit falls back to the old path, which is safe: `save-log.sh` then refuses (exit 1) or finds the same bytes (exit 0). The body's Blast Radius promises exit 0 to a reviewer who runs it after `qa-log`, and does not name this exception. A 200 with an empty body is reported as "holds another review". This is CodeRabbit's pre-merge "debt not declared" warning.

**N6. Two reviews of one commit submitted in the same second share one folder (pre-existing).** The second is never archived. The head now says so ("holds another review", exit 1). `archive-pr.sh:32` counts it "kept already" when it can read the tree, and skips it on every run when it cannot.

**N7. Two more rules that no test pins.** X2: `non-fast-forward` in the race pattern (`save-log.sh:283`), not pinned on `main` either. X3: `?ref=$tip` in the `review.md` read (`archive-review.sh:26`). The stand-in `gh` drops the query, so a read of the default branch, which would always 404, passes the tests.

**N8. `docs/quality/README.md:39` was not updated.** Its exit-1 row still says "the push failed for a reason other than a race". It names neither "lost every race for 240 s" nor a malformed `QA_LOGS_RACE_MS`. The page does not describe `archive-review.sh`'s new exit 0 and exit 1 either. The changed line 139 (2, 4, 6 and 8 s) matches the post-push loop.

**N9. A remote that hangs is still not bounded**, on `main` and here: a fetch to a socket that never answers, and a push that never returns, both ran until my limits. The body says so. The new loop does not change this.

Output (item 5): each lost race prints git's error, cut to 300 characters, as on `main`, now up to 55 times per save instead of 5, plus one `trying again in <s> s` line. The fetch's errors stay hidden (`2>/dev/null`) and a failed retry fetch prints a fixed line. Git prints a remote URL without its user part (`To http://127.0.0.1:<port>/…`, `unable to access 'http://127.0.0.1:<port>/r.git/'`), so `x-access-token:<token>@` does not reach the output, here or on `main`. A failing racer in the thirty-racer test shows its last line, which comes from a local bare repository: a path in the runner's temporary folder and git's text, and no token, because the test unsets `GH_TOKEN`.

The words (item 8): the new header lines of `save-log.sh` match the script, apart from the per-job claim (S1). The review skill on `main` (`.claude/skills/review-pr/SKILL.md`) says nothing that is now untrue: its step 7 runs `archive-review.sh`, which now exits 0 when the review is kept already.

The body (item 9): 38 lines, headings in the fixed order. Its figures match mine where I could check them: `qa-scripts` 4m35s at `7b77fdb`, 381/381, the three wrong versions red, and the red-first logs in its saved evidence (48 files, with nothing internal in them). The thirty-racer test took 27 to 102 s alone here, against the body's 36 to 83 s inside the suite and 42 s alone.

## CodeRabbit

It reviewed `224ef893` (2 comments) and ran a pre-merge check. `save-log.sh:223`, the attempts counted as "lost to another push": valid, N1. `save-log.sh:230`, check the deadline again after the wait: valid, N2. "Technical Debt Is Declared", the fail-open reads in `archive-review.sh`: valid, N5. No finding of its is a Blocker or a Should fix.

## Not verified

- A race on GitHub itself: every race here ran against local bare repositories, and the HTTP cases against a local `git http-backend`. The race patterns cover the messages git gives locally (`fetch first`, `cannot lock ref`). I did not see GitHub's own text for a lost race.
- The author's simulation of 30 saves at about 3 s per try (138 s at most over 400 runs). It is in their saved evidence, but I did not run it.
- I did not run the thirty-racer test against `main`'s script. The author's red-first log shows 5 of 30 failing with `could not push after 5 attempts` and 25 commits.
- `date +%s%3N` and a fractional `sleep` on the runner, except through the `qa-scripts` job's passing 4 s deadline check.
- `qa-log` at full scale: the 15-minute overrun in S1 is from one measured save (243.3 s) times the number of saves, plus the scaled run, not from a 16-minute run.

## The verdict record

```json
{
  "verdict": "pass with conditions",
  "commit": "224ef893afb2557e47faf89a65f16c5fd22a812e",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The 240 s deadline is per save; qa-log makes several saves in one 15-minute job and can pass its limit where main's did not",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 29
        },
        {
          "file": ".github/workflows/qa-log.yml",
          "line": 21
        },
        {
          "command": "probes/qalog-sim.sh, the qa-log step's saves (3 reviews, then qa-log.md) against a remote that refuses every push as a race",
          "output": "head, deadline at a tenth: 103 s (each save ends at its deadline); main: 129 s; one save with the real numbers: 243.3 s"
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/3dc29a30d8488e997c775afd1d4928245786a34c/pr/102/224ef89/review-20261225T125841Z"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "No test pins the window's doubling: K2 (window=$window) passes the new checks and the thirty-racer test",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 231
        },
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 208
        }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "Two comments outside the keep list in qa.test.sh",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 157
        },
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 686
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "After failed retry fetches the last line says every attempt was lost to another push",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 223
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "One attempt starts after the deadline, and the cap at what is left is pinned by no test (X1 survives)",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 227
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "A malformed QA_LOGS_RACE_MS is checked before the layout, so a layout refusal exits 1 instead of 2",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 48
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Pre-existing: a same-folder race prints 'nothing changed' with no saved:/url: line (archive-pr.sh then exits 1), or adds files into another racer's folder",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 243
        },
        {
          "file": "scripts/qa/archive-pr.sh",
          "line": 34
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "The 'archived already' reads fail open to the old path; safe, but the body does not name it (CodeRabbit's pre-merge warning)",
      "evidence": [
        {
          "file": "scripts/qa/archive-review.sh",
          "line": 25
        }
      ]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "Pre-existing: two reviews of one commit in the same second share a folder; the second is never archived",
      "evidence": [
        {
          "file": "scripts/qa/archive-pr.sh",
          "line": 32
        }
      ]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "non-fast-forward in the race pattern and ?ref=$tip in the review.md read are pinned by no test (X2, X3 survive)",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 283
        },
        {
          "file": "scripts/qa/archive-review.sh",
          "line": 26
        }
      ]
    },
    {
      "id": "N8",
      "severity": "note",
      "title": "docs/quality/README.md's exit-1 row does not name a lost race for 240 s or a malformed QA_LOGS_RACE_MS",
      "evidence": [
        {
          "file": "docs/quality/README.md",
          "line": 39
        }
      ]
    },
    {
      "id": "N9",
      "severity": "note",
      "title": "A remote that hangs on fetch or push is still unbounded, on main and here (declared in the body)",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 233
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "main's plan-scope --pr 102: 'Route: none needed (no product path changed).'; four files, no workflow; the merge brings 10 files of main, none of these"
    },
    "tests_added": {
      "result": "pass",
      "reason": "14 new checks in qa.test.sh cover the deadline, the waits, the refetch, the long refusal, the variable and archive-review's three outcomes; 8 of them fail with main's scripts"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's red-first logs (fred-thirty, fred-light, fred-archive, pipe-light in pr/102/7b77fdb/build-20261225T103656Z) and my run: main's scripts fail 8 of the 14 new checks, the head passes 14/14"
    },
    "no_comments": {
      "result": "fail",
      "reason": "qa.test.sh:157 and qa.test.sh:686 add descriptive comments outside AGENTS.md's keep list (S3); the script headers are their public descriptions"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over the 6 commits: no leaks; a fake credential in the remote URL is printed in no line (head and main); no .env tracked; nothing internal in added lines, the body, the author's comments or saved evidence"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "items 2, 3 and 7 run by me: 33 refusal cases against bare repositories (31 identical to main with the variable unset), the loop by run with short and real numbers, archive-review with a stand-in gh (11 cases) and once read-only for real (exit 0, one url line)"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "plan-scope prints 'Route: none needed'; this pull request does not take the fix route"
    }
  }
}
```

Verdict: pass with conditions

