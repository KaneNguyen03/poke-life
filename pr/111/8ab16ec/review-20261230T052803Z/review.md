# Review 6555826744 on #111

- Reviewed commit: `8ab16ec9204396beee517821d6792dbdc586ddce`
- Submitted: 2026-12-30T05:28:03Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/111#pullrequestreview-6555826744

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 8ab16ec9204396beee517821d6792dbdc586ddce, run in a scratch clone on codebox (two shared cores, 1-minute load 11 to 44 beside the runs).

**The three rules do what they say, no correct save is refused, and every save that no longer lands is one the chosen rule refuses. One sentence that #109 put on `main` is made untrue by this pull request's own new check, so the pass has one condition: correct that sentence.**

## What I ran

Every save I tried went to a scratch bare repository. `main` is `5ad6b592`.

| Check | Result |
| --- | --- |
| Merge | Parents `2ca7b7d4` and `5ad6b592`. Tree `924472b2` equals `git merge-tree --write-tree 5ad6b592 2ca7b7d4`. Both scripts are byte for byte as at `2ca7b7d4`; in `docs/quality/README.md` every difference from it is `main`'s |
| Guards | `plan-scope --pr 111` ("none needed"), `pr-title`, guards self-test 132/132, `doc-links` and its self-test 15/15, `no-env-files`, `gitleaks` over the range: each exit 0. `harness-change` read from CI |
| State of the path × mode, `main` beside the head | 66 cases, 132 saves (table below) |
| `QA_LOGS_RACE_MS` | 22 malformed forms × 3 modes × good and bad path: good path exit 1 on both; bad path exit 1 on `main`, 2 at the head. No value was evaluated and nothing was saved |
| Deadline | real clock and stand-in clock (below) |
| Callers | 11 cases per script with a stub `gh` (below) |
| 20 of the author's cases, first five by SHA-256 of the case name in each kind | 40 rows, all equal to the author's. One row (`fill forever inside good`, `main`) hit my 600 s bound under load; its second run gave the author's row |
| The 20 race and variable checks | `main`'s script 16/20, the four the author names. Head: 30 runs of 30 |
| Whole `qa.test.sh` | Twice: 448/448 in 4,845 s (load 20.9 at the start) and 448/448 in 2,846 s (load 14.7). CI's `qa-scripts` on this head: 448/448, the same check names |
| CI on `8ab16ec9` | every job `success`; `publish` skipped |

**What the folder test reads.** `parent` is empty only on a first try whose fetch failed or found no branch; `git cat-file -e ":<path>"` then asks the index, which is empty there, so the answer is "no such path". A retry whose fetch fails never reaches the test. In every other case `parent` is the fetched commit.

| State of the path | `main` | Head |
| --- | --- | --- |
| No branch; new path; its parent folder exists (folder, file, page, replace) | lands | lands |
| There before: same bytes | `saved:`, no commit | same |
| There before: other bytes, fewer files, more files, other files; a file where a folder is, a folder where a file is | exit 1, untouched | same |
| Replace: page there before, or landed meanwhile | written | same |
| Fill: empty log there before; another file landed meanwhile in the same folder | filled, the other file kept | same |
| Landed meanwhile: same bytes | exit 0, `nothing changed` | exit 0, `saved:` and `url:` |
| Landed meanwhile: **fewer files** | exit 0, the rest **added** | exit 1, untouched |
| Landed meanwhile: other bytes, more files, other files, file against folder | exit 1, untouched | same |
| First fetch fails, folder there before with fewer files | exit 0, the rest **added** to it | exit 1, untouched |
| Any of these with the retry's fetch failing once | as above | as above |

The two bold rows are the only saves `main` lands and the head refuses, and both are the chosen rule. The second also closes a hole in `main` that the author does not mention: one failed first fetch let a save add files to an old folder.

**Deadline.** On a clock that only `sleep` moves, in 3 of 3 saves each, `main` begins a fetch and a push at exactly the deadline and the head begins none; with a look 1 ms before the deadline, the head still tries. On the real clock with a slowed fetch, no fetch began after the deadline in 6 saves of each script (see N1 for pushes).

**Callers.**

| Caller, after a lost race | `main` | Head | As the author says |
| --- | --- | --- | --- |
| `archive-ci-run.sh`, part | exit 0, completed | exit 1, untouched | yes |
| `archive-ci-run.sh`, whole | exit 0 | exit 0 | yes |
| `archive-review.sh`, part with this `review.md` | exit 0, completed | exit 0 on the `url:` line ("archived already"), stays short | yes |
| `archive-review.sh`, whole | asks `qa-logs` again, exit 0 | exit 0 on `saved:`, does not ask again | yes |
| `archive-pr.sh`, withheld note against the same note | 1 skipped | 1 withheld | yes |
| `archive-pr.sh`, withheld note against a fuller folder, or a save elsewhere | 1 skipped; 1 withheld | same | yes |
| `QA_LOGS_REPLACE=qa-log.md` (`qa-log.yml`'s line), `eval-trend.mjs --save`, `rebuild-run-logs.sh` | written | same | yes |

After the partial folder, the next `archive-pr.sh` prints `kept already` and changes nothing, and `archive-review.sh` run again prints the `url:` line: the folder stays short for good. The cost is as the author states it and the page says it ("One saved short stays short").

**Wrong changes.** The author's 17: each turns red the checks the author's table names. Mine and #109's:

| Change | Red among the 20 |
| --- | --- |
| gives up 0.5 s early; gives up when the wait exceeds the time left | "at its 4 s deadline" |
| a part counts as saved; only one file of the folder is asked for | the partial-folder check |
| same bytes refused on a retry | the byte-for-byte check |
| ten digits taken | the variable check |
| the test skipped on the first try | none of the 20; M2 of the whole file: both of its checks red |
| the test skipped for a single file | none of the 20; the page checks of the whole file: "without QA_LOGS_REPLACE it is never overwritten" red |
| the test skipped for a single file on a retry only | **none** (N3) |
| a try allowed at exactly the deadline | **none** (N3) |
| the clock read before the wait, giving up only after it | none: no try starts late, one more message line is printed |
| the variable judged after the scan | none: the path is still judged first |
| #109: deadline taken at the first retry | **three checks red** (S1) |
| #109: deadline before the scan; 1 s real time per wait; 5 s after the message | none, as the page says |
| #109: doubled deadline (control) | "at its 4 s deadline", and the new deadline check |

**Chance.** Computed over the stand-in clock: a correct save has at least 11 retries, so the count over 6 always holds, and it exhausts the 100 readings with a chance of about 3 in 10^14. The lines of the two logs are counted, not ordered.

**CodeRabbit** has one finding on this head: make `> 4000` (`scripts/qa/qa.test.sh:222`) `>= 4000`. Not valid. The stand-in clock moves 1 ms after each reading, so a correct try that reads 3999 is logged as 4000, and one that begins at 4000 is logged as 4001. The proposed test would fail a correct script in about 1.5 % of runs.

## Should fix

**S1. `docs/quality/README.md:144-145` is no longer true.** #109 wrote: "A deadline taken at a wrong moment passes too: before the secret scan, so the save gives up early by the scan's time, or at the first retry, so late by the first push's time." With the deadline taken at the first retry, this head's checks fail: "a second save draws other waits", "a save whose one push lost a race" and "the window starts at 0.1 s" are red (16 of 19; a fourth check is not even printed). Run twice, the same three each time; under `main`'s own checks the same change leaves every deadline check green. The cause is this pull request's new line in the racing remote's hook: during the first push the clock's log is still empty, the subtraction is a syntax error, and the hook ends without its race refusal. The half about the secret scan is still true (20/20).

Words that are true: "A deadline taken before the secret scan passes too, so the save gives up early by the scan's time. One taken at the first retry does not: the racing remote's hook needs a reading of the clock from before the first push."

## Notes

**N1. "starts no further fetch or push" (PR body, `What changed`) is not true of a push.** A try that begins in time can push after the deadline: on the real clock with a slowed fetch, 4 of the head's 6 saves began a push 981 to 8,278 ms after it. The script's header ("no retry starts at or after the deadline") and the page are right. True words: "starts no further try; a try begun in time may still push after it". A look before the push would be a new stop: a limit, not asked for here.

**N2. The driver has 178 cases, not 179.** The 179th line of its table is the text "replace part: cannot occur". So 64 are the same, not 65, and "nine more" is eight. The 114 differences are right.

**N3. Two wrong changes pass every race check.** A try at exactly the deadline is seen in about 1.5 % of runs, and the folder test skipped for a single file on a retry in none. The first is one millisecond; no caller saves a single file without `QA_LOGS_REPLACE`. A check for either is a limit, not asked for here.

**N4. A partial folder without this review's `review.md` ends that review's archive.** `archive-review.sh` exits 1, and from then on `archive-pr.sh` prints `kept already` by the path, so the review is never archived. `main`'s retry completed it. The author gives the exit 1, not what follows. No script here writes such a folder, so I found no way to it but by hand.

## Not verified

- A race on GitHub itself with this script, and GitHub's own timing: unproven until one happens after the merge.
- A remote that hangs.
- `harness-change` locally (read from CI); the author's 15 pairs and 5 real-clock saves were read in the logs, not repeated.

Logs: [runs, tables, wrong changes and drivers](https://github.com/KaneNguyen03/poke-life/tree/c6269551afec696718937f1d9445ad809f8beee4/pr/111/8ab16ec/review-20261230T052645Z) (`README.md` lists each file).

**Checklist**

| Item | Result | Evidence |
| --- | --- | --- |
| `scope` | pass | three files, each in ## Scope; plan-scope --pr 111 exits 0 ("none needed"); nothing beyond the three rules |
| `tests_added` | pass | five new checks and one changed; each rule undone turns at least one red |
| `failing_first` | pass | main's script fails 4 of the 20 race and variable checks, the head none; the author's log shows it and I repeated it |
| `no_comments` | pass | the only comment lines added are in save-log.sh's header, a doc comment the repository keeps |
| `no_secrets` | pass | gitleaks over 5ad6b592..8ab16ec9: no leaks; no tracked .env; nothing internal in an added line |
| `live_scenario` | pass | 132 saves over every state of the path, the deadline on two clocks and every caller, on scratch remotes; a race on GitHub itself stays unproven |
| `regression_case` | n/a | plan-scope prints "Route: none needed", not "Route: fix" |

```json
{
  "verdict": "pass with conditions",
  "commit": "8ab16ec9204396beee517821d6792dbdc586ddce",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "docs/quality/README.md:144-145: a deadline taken at the first retry no longer passes the checks",
      "evidence": [
        {
          "file": "docs/quality/README.md",
          "line": 145
        },
        {
          "command": "the 20 race and variable checks with the deadline taken at the first retry",
          "output": "mut-T1 at the head: cut: 16/19 passed, 3 FAIL, twice; mut-T2 (before the scan): 20/20"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "PR body: \"starts no further fetch or push\" is not true of a push in a try begun in time",
      "evidence": []
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The driver has 178 cases, 64 the same, not 179 and 65",
      "evidence": []
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Two wrong changes pass every race check: a try at exactly the deadline, and the folder test skipped for a single file on a retry",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 222
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "A partial folder without this review's review.md ends that review's archive for good",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "three files, each in ## Scope; plan-scope --pr 111 exits 0 (\"none needed\"); nothing beyond the three rules"
    },
    "tests_added": {
      "result": "pass",
      "reason": "five new checks and one changed; each rule undone turns at least one red"
    },
    "failing_first": {
      "result": "pass",
      "reason": "main's script fails 4 of the 20 race and variable checks, the head none; the author's log shows it and I repeated it"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the only comment lines added are in save-log.sh's header, a doc comment the repository keeps"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over 5ad6b592..8ab16ec9: no leaks; no tracked .env; nothing internal in an added line"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "132 saves over every state of the path, the deadline on two clocks and every caller, on scratch remotes; a race on GitHub itself stays unproven"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "plan-scope prints \"Route: none needed\", not \"Route: fix\""
    }
  }
}
```

Verdict: pass with conditions

