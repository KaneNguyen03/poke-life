# Review 6538180624 on #107

- Reviewed commit: `9dc5142688862eb111f0558c5f431b6d3ef52c4d`
- Submitted: 2026-12-29T00:13:56Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/107#pullrequestreview-6538180624

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 9dc5142688862eb111f0558c5f431b6d3ef52c4d, run in a scratch clone on the operator's shared build machine (the head merged with `main` 913215a4, tree identical to the head's).

Pass with one condition: the changed check is now deterministic (no run of mine came near any of its bounds, and every deadline break the body names fails it), but the stand-in clock no longer sees real time the save spends outside `date` and `sleep`, so two wrong changes that `main`'s checks caught now pass the race block, no other check holds them, and the body does not say so (S1).

## What I ran

All runs one at a time under `nice -n 10`, each started at a 1-minute load of 10 or less or after 6 minutes of waiting; the load is the one at each start. Every run of a `save-log.sh` (changed or not) ran in a subshell under `ulimit -v 8388608` and `timeout -k 5 600` (whole file: `timeout -k 5 3600`). My first run under `ulimit -v 4194304` proves nothing: gitleaks 8.30.1 panicked at start (`allocator_unix: failed to reserve memory`), so every save stopped before its race loop (3/9; kept as `Q01-ulimit-4g-gitleaks-panic.txt`). The race block is cut as the author describes: lines 1-16, `save()`, the `logs` line, then lines 173-224 at the head (173-213 on `main`): 10 checks.

| Check | Command | Result |
| --- | --- | --- |
| Scope | `git log --format='%H %P' origin/main..HEAD`; `git diff --stat origin/main HEAD` | 3 commits, one parent each, on `913215a4`; 1 file, `scripts/qa/qa.test.sh` +17 −6; `save-log.sh`, `review-verdict.mjs`, `archive-review.sh` identical to `main` |
| plan-scope | `node scripts/guards/plan-scope.mjs --pr 107` | exit 0, `Route: none needed (no product path changed).` |
| pr-title | `PR_TITLE=… node scripts/guards/pr-title.mjs` | exit 0 |
| harness-change | `node scripts/guards/harness-change.mjs --base origin/main --head HEAD` (no token) | exit 0, lists `scripts/qa/qa.test.sh`; label `harness` is on the PR |
| guards self-test | `node scripts/guards/guards.test.mjs` | 94/94, exit 0 |
| Secrets | `gitleaks git . --log-opts=origin/main..HEAD -c .gitleaks.toml`; `git ls-files` | no leaks, exit 0; only `.env.example` tracked |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | two `#!/bin/sh` lines: the stand-ins' shebangs, not comments |
| Merge | `git merge-tree --write-tree origin/main 9dc51426` | `7996704c…`, the head's own tree |
| CI at `9dc51426` | check runs on the commit | 25 jobs pass (pr-guards ran twice, both green); publish skipped; CodeRabbit completed. `qa-scripts` (run 52238078977): `qa scripts self-test: 400/400 passed`, its 400 result lines identical to `main`'s green re-run (run 52220082692 attempt 2) |
| `main`'s failure | job log of run 52220082692 attempt 1 | `got 1 0 1 1`: the second value, `after - before >= 4000`; AWS us-east-1; 4.524 s between the two lines around the save (re-run on Azure: 4.534 s) |
| Chance of the 100-reading cap | exact convolution of the save's own draws (`chance.mjs`) | 2.2 × 10⁻⁵⁶ per save |
| Race block at the head, quiet | 20 runs | 20/20 at 10/10 (load 13.0-22.8, 73-218 s) |
| Race block, my 0.1 s `git` stand-in | 10 runs | 10/10 at 10/10 (load 9.7-21.6, 132-273 s) |
| `main`'s race block, same stand-in | 3 runs | 1 pass; 2 fail `1 1 1 0` (2 tries) and the window check; the second value read 1 each time |
| Wrong changes of `save-log.sh` | 26 runs, table below | 11 of the author's reproduce their values; see S1 and N4 for the survivors |
| Whole `qa.test.sh` at the head | 3 runs | 400/400 each: 2,451 s (load 16.8), 2,086 s (15.9), 2,276 s (11.8); each run's 400 result lines identical to `main`'s green CI re-run |
| `main` moved | `git merge-tree --write-tree origin/main 9dc51426`; race block cut from that tree, 1 run | `main` is now `007f4852` (#108, merged while I ran); the PR is behind it and merges cleanly; lines 173-224 are unchanged in the merge, #108 changes no `date` or `sleep` line of `save-log.sh`; race block on the merged tree 10/10 (load 18.8). `main`'s own `qa-scripts` there: 443/443 |

Every reading the stand-in wrote for the 30 head runs (90 racing saves): 19 to 29 readings per save (cap 100); the last at +4001 ms in 89 saves and +4000 in one; the reading before it at +3615 to +3999. Tries on the racing remote, all three saves of one run together: 40 to 53 (cap 300).

**Wrong changes** (one at a time in a copy of `save-log.sh`, whole race block; the deadline check's four values at line 217, or line 206 for the `main` rows):

| Change | Load | Deadline check | Other check that fails |
| --- | --- | --- | --- |
| A01 deadline removed | 12.7 | `0 1 1 1` | "…could not fetch… says so at its deadline" |
| A02 deadline halved | 9.6 | `1 0 1 1` | none |
| A03 deadline doubled | 9.8 | `1 1 0 1` | none |
| A04 deadline ignored after the first retry | 13.7 | `0 1 1 1` | could-not-fetch check |
| A05 deadline counted again at each try | 15.4 | `0 1 0 1` (100 readings) | could-not-fetch check |
| A06 one try | 13.6 | `1 0 1 0` | 5 more |
| A07 two tries | 14.9 | `1 0 1 0` | 3 more |
| A08 message removed | 11.4 | `0 1 1 1` | could-not-fetch check |
| A09 count wrong (`$attempt` for `$lost`) | 10.0 | `0 1 1 1` | could-not-fetch check |
| A10 words changed | 19.9 | `0 1 1 1` | could-not-fetch check |
| A11 gives up 1 s late (`-le -1000`) | 16.0 | `0 1 1 1` | could-not-fetch check |
| A12 no cap on the last wait | 13.1 | passes (+4089) | none: survives, as the body says |
| A13 `-lt 0` for `-le 0` | 15.3 | passes | none: equivalent, as the body says |
| Y01 deadline taken before the gitleaks scan | 18.1 | passes | none: survives (N4) |
| Y02 deadline taken at the first retry | 13.1 | passes | none: survives (N4) |
| Y03 the wait not made (`: "$pause"`) | 14.3 | `0 0 1 1` (100 readings) | could-not-fetch check |
| Y04 the window not doubling | 9.4 | passes | the window check, `0.100 0.100 0.100 0.100 0` |
| Y05 a retry that does not fetch | 9.9 | `0 0 1 0` | 6 more (the save exits 0) |
| Y06 milliseconds given to `sleep` as seconds | 18.0 | `1 1 0 0` | 3 more |
| Y07 an extra real 1 s wait at each retry (`/usr/bin/sleep 1`) | 26.0 | passes | **none** (S1) |
| Y07 on `main` | 19.9 | passes | the window check, `0.100 0.200 0.400 1` |
| Y08 time read through `$EPOCHREALTIME` | 18.2 | `1 0 0 1`, no readings | none: as the body says |
| Y09 the window starts at its cap | 17.1 | passes | "a second save draws other waits" and the window check |
| Y10 the wait not random (`window / 2`) | 19.5 | passes | "a second save draws other waits", `1 same 0` |
| Y11 a 5 s wait after the deadline message, before `exit 1` | 20.8 | passes | **none** (S1) |
| Y11 on `main` | 17.9 | `1 1 0 1` | none |

## Blockers

None.

## Should fix

- **S1. The stand-in clock hides real time spent outside `date` and `sleep`, and the body does not say so.** `scripts/qa/qa.test.sh:215` gives the racing saves a clock that moves only when the save reads it or calls `sleep`; `:217` judges those readings only. A save that says it gave up and then waits 5 s before `exit 1` (Y11) passes all 10 checks of the race block at the head; on `main` the same change fails line 206 with `1 1 0 1` ("not much later", `after - first try < 7000`). A save that waits one real second more than it prints at each retry (Y07) passes all 10 checks of the race block at the head; on `main` the window check caught it (`0.100 0.200 0.400 1`, too few tries in 4 s). No other check of the file holds either (I ran these two in the race block; by `grep`, the deadline message is reached only through `racing`, and the file's other time bounds, `SECONDS` at lines 296, 300 and 495, time the fixture builder and a hanging gitleaks): the thirty racers and the refetch and long-refusal saves run on the real clock but only ask that a save lands. Body, `## Tradeoffs`, names `$EPOCHREALTIME` and the uncapped last wait, not this. To close: one bullet under `## Tradeoffs` saying that real time the save spends outside its own `date +%s%3N` readings and `sleep` waits (a wait after the message, or a wait longer than the one it prints) is no longer seen by any check of the file. A real-time bound back in the check would be a new rule, not asked here; name it as a limit if you take none.

## Notes

- **N1. The body and the comment point at line 206 for the new check.** At the head the deadline check is `scripts/qa/qa.test.sh:217`; 206 is `main`'s. "fails line 206 (`1 0 0 1`)" (Tradeoffs), "Each fails line 206" (Verification) and "line 206's values" (comment) mean line 217. To close: name it by line 217 or by its name.
- **N2. The 100-reading figure is one wait off.** A correct save reaches the stand-in's 101st reading only if the 98 waits drawn after readings 2 to 99 add up to under 3,901 ms (readings 1-100 all before the deadline). Body says 99 waits under 4 s, expected about 19.5 s; for 98 it is 19.35 s. The conclusion holds: the exact chance is 2.2 × 10⁻⁵⁶ per save (`chance.mjs`), and my 90 saves made at most 29 readings.
- **N3. "More than 0.5 s apart" is an inference the log does not fix.** What the log and the code prove: the save printed its message only at a reading 4,000 ms or more after its own first reading, which came after `before`, and `after` came after its exit; so `after - before < 4000` needs the wall clock to read lower in a later process (a step back, or one wrong reading) by more than the time from `before` to the save's first reading plus from its last reading to `after`. A slow runner cannot do it: my 3 slowed runs of `main`'s block read 1 in that value each time, 2 failing on the try count. The size depends on how long `cat`, `chmod` and `date` took between the printed line and `before`; the log stamps only printed lines. It cannot show whether the clock stepped, nor by how much. To close, optionally: "by more than the save's own time before its first reading and after its last, about 0.5 s if the commands before `before` were quick".
- **N4. Two wrong moments for the deadline pass both `main`'s check and this one.** Y01 (deadline taken before the gitleaks scan: in real use it gives up early by the scan's time, up to its 120 s limit) and Y02 (taken at the first retry: late by the first push's time). Under the stand-in no time passes before the race loop; on `main`, `before` is read before the save starts, so its check could not see them either. Pre-existing; a limit, not a change for this PR.

## The items of the brief

1. Scope: one file, three single-parent commits on `913215a4`, `save-log.sh` byte for byte `main`'s; guards and self-test exit 0.
2. `main`'s failure: the 0 is the second value; the account is the one the log supports (N3 on its size); I could not make that value read 0 here by any honest means: it needs the wall clock to go back, and I did not touch the clock.
3. What it rests on, and the runs: below; nothing came near a bound.
4. Bites: 11 of the author's breaks give their values; of mine, Y03, Y05, Y06 fail the changed check, Y04, Y09, Y10 fail a neighbour, Y01, Y02 survive both heads (N4), Y07, Y11 survive only at this head (S1).
5. Real time: S1.
6. Neighbours: the three checks beside it are unchanged lines, still test their names, and are now deterministic (the window check needs 4 waits in 4 s: the first three can add up to 697 ms at most); no other check gets the stand-in on its `PATH` or reads `clock.*` or `racing.tries`; CI's 400 lines are `main`'s.
7. Steady: three whole runs at the head, 400/400 each (2,451 s at load 16.8, 2,086 s at 15.9, 2,276 s at 11.8); no check failed.
8. Sentences: N1, N2, N3; the rest hold (table in the log, `sentences.md`).
9. Hygiene: no comment added; body 35 lines with the six headings in order; nothing internal in the diff; CodeRabbit reviewed `9dc51` with no actionable comments.

What the changed check still rests on: the save reading time only through `date +%s%3N` and waiting only through `sleep` (anything else fails it: Y08, or hides from it: S1); the stand-in's 100 readings (a correct save: chance 2.2 × 10⁻⁵⁶; at most 29 seen); the racing remote's 300 tries, counted over the three saves (at most 53 seen; a correct save cannot reach it before the 100 readings); bash's `RANDOM` for the waits (only "a second save draws other waits" rests on two saves drawing different first three waits, as on `main`); gitleaks' real 120 s limit before each save's race loop and the job's 10 minutes, as on `main`; the stand-ins first on `PATH`, put there by `racing` alone; one process at a time writing `clock.now` (the save's own shell; git and the hook call neither stand-in).

## Not verified

- The author's 10 runs under two busy loops: I ran no busy loop (the brief forbids mine); my slowed runs use a `git` stand-in that waits 0.1 s per call.
- A wall clock that steps back during `main`'s check: I did not set or fake the clock.
- The job's behaviour on GitHub's runners beyond the one CI run at the head.

Logs: https://github.com/KaneNguyen03/poke-life/tree/f1eda1f78ce3452aa7f2a5d8f72e358e7ca22d7d/pr/107/9dc5142/review-20261229T000835Z

## Verdict record

```json
{
  "verdict": "pass with conditions",
  "commit": "9dc5142688862eb111f0558c5f431b6d3ef52c4d",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The stand-in clock hides real time spent outside date and sleep (a 5 s wait after the message, a longer real wait per retry); main caught both, no check does now, and the body does not say so",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 217
        },
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 215
        },
        {
          "command": "race block with save-log.sh changed to sleep 5 before exit 1 at the deadline (Y11): head, then main",
          "output": "head: block 10/10 passed; main: FAIL at its 4 s deadline ... (got 1 1 0 1, want 1 1 1 1)"
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/f1eda1f78ce3452aa7f2a5d8f72e358e7ca22d7d/pr/107/9dc5142/review-20261229T000835Z"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "Body and comment name line 206 for the new check; at the head it is line 217",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 217
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The 100-reading cap needs 98 waits under 3,901 ms, not 99 under 4 s; chance 2.2e-56 per save",
      "evidence": []
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "'More than 0.5 s apart' rests on the commands before 'before' being quick; the log cannot fix the size",
      "evidence": []
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Deadline taken before the scan or at the first retry passes both main's check and this one (pre-existing limit)",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "one file, scripts/qa/qa.test.sh (+17 -6), three single-parent commits on 913215a4; plan-scope exit 0, Route: none needed; save-log.sh unchanged"
    },
    "tests_added": {
      "result": "pass",
      "reason": "the change is the test: the deadline check now judges the stand-in clock; every deadline break the body names fails it (A01-A11 reproduce the comment's values)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "main's check fails by chance on run 52220082692 attempt 1 (got 1 0 1 1) and under a slowed git (1 1 1 0, 2 of 3 of mine); the new check fails on each of the eleven wrong changes in the author's comment, reproduced"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the only added lines with # are the stand-ins' #!/bin/sh shebangs"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks git over origin/main..HEAD: no leaks; only .env.example tracked; logs redacted and scanned by save-log.sh"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "items 3-6 run by me: 20 quiet and 10 slowed race-block runs pass, 26 wrong changes, neighbours and stand-in reach checked; S1 from that run"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix pull request: plan-scope prints Route: none needed"
    }
  }
}
```

Verdict: pass with conditions

