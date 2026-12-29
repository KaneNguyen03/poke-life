# Review 6540965937 on #107

- Reviewed commit: `d441c37d56e61dae883adae736b487ceb13ca1c6`
- Submitted: 2026-12-29T06:27:46Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/107#pullrequestreview-6540965937

Independent QA review (confirmation) by a Claude Opus 5.5 agent working for Kane, of commit d441c37d56e61dae883adae736b487ceb13ca1c6, run in a scratch clone of the head on the operator's shared build machine.

Pass: the head is GitHub's merge of `007f4852` and `9dc51426` with the tree `git merge-tree` gives, the race block is byte for byte as at `9dc51426`, pull request 108's lines in the retry loop read no time and wait for nothing, the eleven deadline breaks fail the check at the merged head with the values they gave at `9dc51426`, and the new Tradeoffs bullet closes S1 truthfully.

## What I ran

All runs one at a time under `nice -n 10`, each started at a 1-minute load of 10 or less or after 6 minutes of waiting; the load is the one at each start. Every run of a `save-log.sh` ran in a subshell under `ulimit -v 8388608` and `timeout -k 5 600` (whole file: `timeout -k 5 3600`). The race block is cut as before: lines 1-16, `save()`, the `logs` line, then lines 173-224 (10 checks).

| Check | Command | Result |
| --- | --- | --- |
| The merge | `git log -1 --format='%P %T' d441c37d`; `git merge-tree --write-tree 007f4852 9dc51426` | parents `9dc51426` and `007f4852`; tree `6b8b7b85` both ways; GitHub reports the commit `verified: true` |
| Compare from `9dc51426` | `git diff --stat 9dc51426 d441c37d` | 6 files, `main`'s: `docs/quality/README.md`, `archive-review.sh`, `qa.test.sh` +149, `rebuild-run-logs.sh`, `run-log.sh`, `save-log.sh` +37 −5 |
| Compare from `main` | `git diff --stat 007f4852 d441c37d` | `scripts/qa/qa.test.sh` +17 −6 only |
| Race lines | `cmp` of lines 173-224 at `9dc51426` and at the head | identical; #108's test lines start at line 811 |
| Guards | `plan-scope --pr 107`; `pr-title` | exit 0 (`Route: none needed`); exit 0 |
| Secrets, comments | `gitleaks git . --log-opts=origin/main..HEAD`; `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | no leaks; only the two stand-in shebangs |
| CI at `d441c37d` | check runs | every job green; `qa-scripts` (run 52416177199): `qa scripts self-test: 443/443 passed`, its 443 result lines identical to `main`'s `qa-scripts` at `007f4852` (run 52402840024); publish skipped; CodeRabbit skipped ("No files to review") |
| Race block at the head | 10 runs | 10/10 each (load 8.8-17.4, 31-130 s) |
| Wrong changes at the head | 13 runs, table below | all eleven of the author's fail the deadline check with their `9dc51426` values; Y07 and Y11 pass, as the new bullet says |
| Whole `qa.test.sh` at the head | 3 runs | 443/443 in 2,917 s (load 31.0 at its start, 6 min waited); a second run reached my own 3,600 s bound inside the last check ("Allure guard and video self-test") with 442 ok lines and no FAIL, the load having risen to 60 during it; run again, 443/443 in 1,959 s (load 12.0). Every finished line is identical to `main`'s `qa-scripts` at `007f4852` |
| N2's expected sum | exact mean of `RANDOM * w / 32768` rounded down, over the 98 waits | 19,300.4 ms |

Stand-in readings in the ten block runs (30 racing saves): 18 to 33 readings per save (cap 100); last reading +4001 in 29 saves and +4000 in one; tries on the racing remote per run 39 to 60 (cap 300).

**Wrong changes in a copy of the merged `save-log.sh`** (race block; the deadline check's four values, line 217):

| Change | Load | Deadline check | At `9dc51426` |
| --- | --- | --- | --- |
| A01 deadline removed | 18.5 | `0 1 1 1` | `0 1 1 1` |
| A02 halved | 16.6 | `1 0 1 1` | `1 0 1 1` |
| A03 doubled | 14.2 | `1 1 0 1` | `1 1 0 1` |
| A04 ignored after the first retry | 18.9 | `0 1 1 1` | `0 1 1 1` |
| A05 counted again at each try | 14.8 | `0 1 0 1` (100 readings) | `0 1 0 1` |
| A06 one try | 16.3 | `1 0 1 0` | `1 0 1 0` |
| A07 two tries | 9.5 | `1 0 1 0` | `1 0 1 0` |
| A08 message removed | 10.0 | `0 1 1 1` | `0 1 1 1` |
| A09 count wrong | 19.7 | `0 1 1 1` | `0 1 1 1` |
| A10 words changed | 18.1 | `0 1 1 1` | `0 1 1 1` |
| A11 1 s late | 20.1 | `0 1 1 1` | `0 1 1 1` |
| Y07 one more real second per retry | 14.8 | passes, block 10/10 | passes |
| Y11 a 5 s wait before `exit 1` | 29.4 | passes, block 10/10 | passes |

## Where the two pull requests meet

- Pull request 108's change of `save-log.sh` adds `QA_LOGS_FILL`. Inside the retry loop it adds a `fill` branch before the existing-folder test and a `tgit reset -q --hard` in place of `rm -rf` after a lost race, both only when `QA_LOGS_FILL` is set; the racing saves do not set it. None of its lines reads time or waits. The deadline, the wait and the window (lines 243-256 at the head) are the lines of `9dc51426`.
- The merged `save-log.sh` calls `date` twice, both `date +%s%3N` (lines 243 and 246), and `sleep` twice (255 and 310, the second only after a push that landed). The stand-in answers both forms.
- No check of the merged file but the race block calls `racing`, puts `$t/clock` on its `PATH`, or reads `clock.*` or `racing.tries`. Pull request 108's checks (lines 811-960) use their own stand-ins under `$R/bin` and their own remotes.

## Blockers

None.

## Should fix

None. S1 is closed: the new bullet under `## Tradeoffs` says what I found (a wait after the deadline message, or a wait longer than the one printed, is seen by no check), and its figures are mine: Y11 on `main`'s block `1 1 0 1`, Y07 caught by `main`'s window check. At the merged head both pass the block 10/10 again.

## Notes

- **N1. My correction.** My first review's 19.35 s was wrong: each wait is rounded down, so its mean is (w − 1)/2, and the 98 waits sum to 19,300.4 ms on average. The body's "about 19.3 s" is right.
- The earlier N1, N2 and N3 are closed as written: "the deadline check" in Tradeoffs, Verification and the comment, with a closing line in the comment that names the correction and line 217; 98 waits under 3,901 ms with a chance of 2.2 × 10⁻⁵⁶; and the wall-clock sentence in `## Why`, which now says only what the log shows.
- **N2.** N4 of my first review stands as a limit both heads share (`scripts/qa/save-log.sh:243`), not taken by the operator's decision.

## The items of the brief

1. Merge: two parents `9dc51426` and `007f4852`, tree `6b8b7b85` equal to `merge-tree`; the compare from `9dc51426` holds `main`'s six files only; the race block's 52 lines are unchanged.
2. Meeting point: #108 sits inside the retry loop only behind `QA_LOGS_FILL`; it reads no time and waits for nothing; `date` is called only as `+%s%3N`; no other check reaches the stand-ins or their files.
3. Bites: all eleven wrong changes fail at the merged head with their `9dc51426` values.
4. Words: S1's bullet true and whole; N1-N3 closed; "This pull request adds and removes no check" true (the head's 443 lines equal `main`'s 443); the comment's corrected line and its closing line true; the body is 37 lines with the six headings in order.
5. Steady: the block 10 times at 10/10; whole file 443/443 twice (2,917 s at load 31.0, 1,959 s at 12.0) plus one run stopped by my 3,600 s bound at 442/443 with no failure, under a load that reached 60; CI's run is the third pass.
6. Hygiene: every CI job green on `d441c37d`, `qa scripts self-test: 443/443 passed`; CodeRabbit skipped the head ("No files to review"), so no new finding.

## Not verified

- The author's single runs of Y07 and Y11 at `d441c37d`: I ran my own instead (results above).
- A wall clock that steps back: I did not touch the clock.

My first review's runs stand for everything the merge did not change (the stand-ins, the neighbours, the chance of the 100-reading cap, my other wrong changes).

Logs: https://github.com/KaneNguyen03/poke-life/tree/fb3c795ae2cab7fa4c47daf2081180fbb0e29360/pr/107/d441c37/review-20261229T062541Z

## Verdict record

```json
{
  "verdict": "pass",
  "commit": "d441c37d56e61dae883adae736b487ceb13ca1c6",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "My first review's 19.35 s was wrong; the waits round down and the 98 waits average 19.30 s, as the body now says",
      "evidence": []
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The first review's N4 (deadline taken before the scan or at the first retry) stays a limit both heads share, not taken by decision",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 243
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "against main 007f4852 the head changes only scripts/qa/qa.test.sh (+17 -6); the head is GitHub's merge of 9dc51426 and 007f4852 with the merge-tree tree 6b8b7b85; plan-scope exit 0"
    },
    "tests_added": {
      "result": "pass",
      "reason": "the change is the test; at the merged head all eleven deadline breaks fail the deadline check with their 9dc51426 values"
    },
    "failing_first": {
      "result": "pass",
      "reason": "unchanged since 9dc51426: main's check failed by chance (run 52220082692 attempt 1, got 1 0 1 1) and the new check fails on every named break, re-run here on the merged save-log.sh"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the only added lines with # are the two stand-in shebangs"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks git over origin/main..HEAD: no leaks; logs redacted and scanned by save-log.sh"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "my first review's runs stand for what the merge did not change; re-run here at the merged head: the race block 10 times, 13 wrong changes, the whole file to completion twice"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix pull request: plan-scope prints Route: none needed"
    }
  }
}
```

Verdict: pass

