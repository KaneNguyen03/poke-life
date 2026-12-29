# Real run of scripts/qa/rebuild-run-logs.sh on qa-logs

Run on 28-29 December 2026 by an agent for the operator, from `main` at `007f4852bd04f7e86e422ce0f1bc4b1c44912e3c`.

## Step 1: the checkout

- `git rev-parse HEAD` = `git rev-parse origin/main` after a fetch: `007f4852bd04f7e86e422ce0f1bc4b1c44912e3c`.
- `git status --porcelain`: empty. `git diff origin/main -- scripts/qa`: empty. No file of the checkout was edited.

## Step 2: before anything was written

- `git remote get-url origin`: `https://github.com/KaneNguyen03/poke-life.git`.
- `GITHUB_REPOSITORY`, `QA_LOGS_REMOTE`, `QA_LOGS_FILL`, `QA_LOGS_RACE_MS`: each unset.
- Allowance: 4947 of 5000 remaining.
- Temporary folder: 11 GB free of 96 GB. Memory: 2209 MB available of 11927 MB, no swap. Load 28.09.
- No process of `rebuild-run-logs.sh` was running.
- `gh`, `git`, `gitleaks`, `python3`, `jq`: present.
- "Before" clone of `qa-logs`: tip `78fba781619827c9a9f4bee60222afc48f31311e`; 36774 files; 732 run logs of 0 bytes in 126 review folders.

## Step 3: one folder

`pr/15/b79ca82/review-20261129T124246Z` (2 empty run logs of 2), at 23:04:05Z, load 26.49. Exit 0, 118 s, 5 requests.
Both logs filled (123522 and 20518 bytes); commit `1039eaac`, one parent `78fba781`; one record added; no other path
changed, removed or added (`step3-one-folder.txt`).

## Step 4: all folders

Command: `ulimit -v 8388608; nice -n 10 scripts/qa/rebuild-run-logs.sh --all 2>&1 | tee <log>`.

- First start 23:07:23Z, load 18.88. A command in the agent's harness may run at most 2 h; at about 2.5 min per folder
  the run needed about 5 h. To keep it from being killed at an arbitrary point, the agent sent SIGTERM to the
  script's pid at 23:15:47Z, right after `pr/101/b927db4` was saved (`url:` line), while it was reading
  `pr/101/cdbfd6d/review-20261225T013254Z` (requests only). Exit 143; no summary lines (`step4-run1.log`). It had
  saved 3 folders: 24 filled, 2 never had a log.
- Second start 23:15:59Z, load 23.44, detached with `setsid nohup`, same command. Ended 02:50:57Z, exit 1 (the
  expected `pr/76/4153e81`). Its summary:

```
rebuild-run-logs: 123 folders: 121 saved, 1 with nothing to rebuild, 1 failed, 0 not reached
rebuild-run-logs: run logs: 615 filled (116827208 bytes), 0 expired, 88 never had a log, 0 withheld, 1 failed, 2 recorded already
rebuild-run-logs: 827 requests to GitHub in 12869 s, one at a time, at least 1 s apart; allowance at the start 4964, lowest 4171, at the end 4750
```

Six pushes lost a race with other saves and were made again by `save-log.sh`; all landed.

## Step 5: against the "before" clone

New tip `a325f8ff64c7e22dd81a0ae64c2b60eac213317e` (`step5-verify.txt`).

- History only grew: `78fba781` is an ancestor of `a325f8ff`; 144 new commits, each with one parent.
- No path of the "before" is missing; none renamed.
- Every file that was not a 0-byte `run-<id>.log` is byte for byte the same (same blob id and mode).
- New paths: 479. 125 are records `pr/<n>/<sha7>/review-<UTC>.rebuild-<UTC>.md`, each beside an existing review
  folder. 354 came from 19 commits of other saves meanwhile: 17 by `github-actions[bot]` (ci/ and evals/ for runs on
  `d441c37`, `007f485`, `9dc5142`), 2 under the operator's account (`f1eda1f7` "add pr/107/9dc5142/review-20261229T000835Z",
  `e77d4981` "review 6538180624 on #107 at 9dc5142").
- The 125 rebuild commits: each adds one record of its folder and modifies only that folder's run logs.
- Counts: 125 folders rebuilt (1 + 3 + 121). 641 run logs filled, 122505882 bytes; every size equals its record's
  line. 0 expired. 0 withheld. 1 failed: `pr/76/4153e81/review-20261219T213148Z`, run 50539844264, "its attempt 2
  started at 2026-12-19T21:37:41Z, after the folder was saved"; not saved, no record.
- 0-byte run logs that remain from the "before": 91. 90 recorded as never had a log (skipped runs), 1 the pr/76 run
  above (`step5-still-empty.txt`).
- Requests: step 3, 5; first start, not printed (stopped before its summary); second start, 827. Allowance: 4947 at
  step 3's start, lowest 4171, 4750 at the end. Requests one at a time, no rate-limit pause or refusal.
- Time: step 3 118 s; first start 8 min 25 s; second start 12869 s (3 h 34 min). Load 18.88 and 23.44 at the starts.
- The folder being read at the SIGTERM, `pr/101/cdbfd6d/review-20261225T013254Z`: no commit touched it between the
  stop and the second start's commit `dac087bb` (23:17:21Z), which added its record ("run 51690375776: never had a
  log") and changed nothing else; its one empty log is still 0 bytes, as the record says.

## Step 6: dry run, read only

`--dry-run` on `pr/15/b79ca82/review-20261129T124246Z`, `pr/101/cdbfd6d/review-20261225T013254Z`,
`pr/50/63b1f0d/review-20261207T014724Z`: each "nothing to rebuild"; 0 requests; exit 0 (`step6-dry-run.txt`).

## Not verified

- The number of requests of the first start.
- Whether the first start's temporary folder was removed by its EXIT trap on SIGTERM (its name was not logged).
