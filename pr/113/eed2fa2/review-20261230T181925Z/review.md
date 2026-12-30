# Review 6564498119 on #113

- Reviewed commit: `eed2fa288266bab27cf74d7aba823fe5289ce70f`
- Submitted: 2026-12-30T18:19:25Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/113#pullrequestreview-6564498119

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit eed2fa288266bab27cf74d7aba823fe5289ce70f, run in scratch clones on codebox against scratch bare remotes with a stub `gh`.

Pass with conditions. Both rules work in every case I ran and no review archived today is lost, but no check in CI holds the stderr half of rule 1, and the body says that half changes no outcome, which is not true.

Logs: [scripts and outputs](https://github.com/KaneNguyen03/poke-life/tree/46497b7de84adf939a4892b3ac3362e3e69ec697/pr/113/eed2fa2/review-20261230T181756Z) (`README.md` lists each file).

## What I ran

| Check | Result |
| --- | --- |
| Scope | one single-parent commit on `3d159e96`, three files; `save-log.sh`, `archive-pr.sh`, `run-log.sh`, `rebuild-run-logs.sh` and the workflows are `main`'s; `merge-tree` with `main` equals the tree tested |
| `plan-scope --pr 113`, `pr-title`, `harness-change`, guards self-test, `doc-links` and its self-test, `no-env-files`, `gitleaks git` over the range | each exit 0; "none needed"; 132/132; 15/15 |
| CI on this head | every job passed, `publish` skipped; `qa-scripts`: `451/451 passed`. CodeRabbit: no actionable comments |
| The three new checks alone, ten times | 10 of 10 (5/5 each), 35 to 98 s, load 15.6 to 21.4, 6.5 to 6.9 GB free |
| Whole `qa.test.sh`, run 1 | 451/451, 1,108 s, load 18.57 |
| Whole `qa.test.sh`, run 2 | 451/451, 2,323 s, load 10.31 |

No timeout or failure had to be repeated. One step was run again for a fault of mine: my first driver for item 11 built its `tee` states wrongly. Its results were thrown away.

### Rule 1: the exit code, `main` > head

A stand-in `save-log.sh` gives the ending; each cell was run at both scripts. "Limit" is `ulimit -f`.

| The save ends with | output kept | reader gone | disk full | file at its limit | stdout closed | stderr closed | both closed |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0, `saved:`, landed | 0 > 0 | 141 > 0 | 1 > 0 | 153 > 0 | 1 > 0 | 0 > 0 | 1 > 0 |
| 0, no `saved:`, nothing landed | 1 > 1 | 141 > 1 | 1 > 1 | 153 > 1 | 1 > 1 | 1 > 1 | 1 > 1 |
| 0, silent, landed | 0 > 0 | 141 > 1 | 1 > 1 | 153 > 1 | 1 > 1 | 0 > 0 | 1 > 1 |
| 1, nothing landed | 1 > 1 | 1 > 1 | 1 > 1 | 1 > 1 | 1 > 1 | 1 > 1 | 1 > 1 |
| 1, landed | 0 > 0 | 141 > 1 | 1 > 1 | 153 > 1 | 1 > 1 | 0 > 0 | 1 > 1 |
| 2 | 2 > 2 | 2 > 2 | 2 > 2 | 2 > 2 | 2 > 2 | 1 > 2 | 1 > 2 |
| 3 | 3 > 3 | 141 > 3 | 1 > 3 | 153 > 3 | 1 > 3 | 1 > 3 | 1 > 3 |
| killed by a signal | 137 > 137 | 137 > 137 | 137 > 137 | 137 > 137 | 137 > 137 | 1 > 137 | 1 > 137 |

The remote holds the same at both scripts in every cell. Where stdout is lost and stderr is not, the head's stderr says the output was lost, except where the save printed nothing.

With the real `save-log.sh` and a review that quotes a made-up token, `main` > head: `tee` works 3 > 3, `tee` fails 1 > 3, `tee` missing 127 > 3, `tee` ends early 141 > 3. Nothing was saved and the token was in no output. The head prints the same redacted lines as `main`, the `save-log:` line now on stdout.

### After `trap '' PIPE XFSZ`

What runs: the `printf`, the test for `saved:`, `archived` (two `gh api` calls, each read whole by `$(…)`, and `echo`), and the `rm -rf` of the exit trap. There is no pipeline there, so no reader can end early. The two `gh` calls do start with both signals ignored (read from `/proc/<pid>/status`). The second question gives the same exit code and lines at both scripts for a folder with this review (0), with another review (1), without `review.md` (1) and absent (1).

### What a person sees

- A real save that loses two real races and lands: `main` shows each retry as it happens (+18, +19, +32 s, on stderr), the head shows all seven lines at the end, on stdout.
- A save that hangs until `timeout` kills the script: `main` shows what was printed so far, the head shows nothing (N1). The `qa-log` job's own log does not change: `archive-pr.sh:34` already puts both streams in one file.

### Rule 2, to the byte (my own logs, ordinary lines)

| Logs | Handed to `save-log.sh` by `main` | By the head |
| --- | --- | --- |
| 104,857,599 | whole | whole, the same sha256 |
| 104,857,600 | whole | whole |
| 104,857,601 | whole | `log left out: the log of run 3 is 104857601 bytes, over GitHub's limit of 104857600 bytes for one file` |
| 104,857,599 and 104,857,601 | both whole | the first whole, the record for the second |
| 104,857,601 and 104,862,600 | both whole | a record for each |

- **Real save, exactly the limit, ordinary lines, at the head: saved**, 489 s at load 15.5 to 20.8, largest process 301 MB. The blob on the remote has the sha256 and size of the file that was measured: `save-log.sh` rewrites nothing, so a file measured at the limit cannot grow over it.
- The same size on one line: `gitleaks did not finish in 120 s; nothing was saved`, exit 1, at `main` and at the head, as the author says.
- `stat` fails: exit 1, nothing saved. `stat` ends 0 with no number: N2.
- `archive-pr.sh` with a failing `tee`, a limit of 2,000 bytes in a copy of the head and a remote that refuses a larger blob, over three reviews (log over the limit, a token, a good one). `main`: `1 saved, 0 kept already, 0 withheld, 2 skipped`, and the same two skipped at the next merge. Head: `2 saved, 0 kept already, 1 withheld, 0 skipped`, then `3 kept already`.

### Wrong changes

The author's list by position 1, 4, 7 … 25, and the last; then twelve of mine. A = the refusal under a failing `tee`, B = the lost output, C = the three run logs. For changes to rule 1, C was not run.

| Wrong change | Red |
| --- | --- |
| `main`'s script | A, B, C |
| the pipe through `tee` back; the save's code ignored | A, B |
| the code taken from the printing; `trap` without `PIPE`; no `trap`; `trap` after the printing; the loss said with exit 0 | B |
| findings of a refusal not printed | A, B |
| limit one more; one less; 50 MiB; `-lt` for `-le`; size taken before `keep_log`; record and log in one file; both kept side by side; last run only; the log's start quoted in the record | C |
| **stderr left live, stdout alone held** | **none (S1)** |
| **the last `\|\| true` dropped** | **none (S1)** |
| `trap` before the save; `saved:` matched anywhere in a line; a failed `stat` read as 0 | none (N6) |

### The driver

Every fifth part of each kind (rule 1, rule 2, both, no difference), five each, with my own stand-ins: 20 of 20 give the author's exit codes and the same kind of difference. The seven order cases, ten runs each: `main` prints three different orders of the same lines, this head one. It is a race on `main`. Recounted from the author's table: 676 cases, 465 differ, 416 + 18 + 24 + 7, 941 left out (532 + 304 + 105), 27 wrong changes with 26 caught, largest run log 1,579,599 bytes. All correct. The body has 40 lines and its six headings in order. The departures weaken none of these: my sizes and hashes for the 100 MiB logs come from my own files.

### `/dev/full`

Safe as written. The check opens it for writing only (`exec 8> /dev/full`), as the script's stdout; no tool is given its name to read, and a read of that descriptor would fail. It is there on the workflow's runner: CI's own run gives `3:1` for it. The two other ways would be enough: in every wrong change that turned B red, one of them was red too.

In a correct script nothing in the three checks depends on speed: `wait $!` returns once the reader has ended, and `ulimit -f 1024` meets a file that is already 1 MiB. By the author's figure, which I did not measure again, they hold at most 212 MB of disk. The folder is removed on exit, also after a failed check; only a `SIGKILL` leaves it.

## Blockers

None.

## Should fix

**S1. No check holds the stderr half of rule 1.** `scripts/qa/qa.test.sh:833`. The rule is that both streams are held, so that a stream that cannot be written does not change the outcome. Two wrong changes undo that and leave the new checks green: `2>&1` dropped at `archive-review.sh:82`, and the last `|| true` dropped at line 84. With the first, the real `save-log.sh` and a made-up token:

```text
stderr closed: head exit 3 | head without 2>&1 exit 1 | main exit 1
stderr full:   head exit 3 | head without 2>&1 exit 1 | main exit 1
both streams in one file at its size limit: 3 | 153 | 153
```

The last row is how `archive-pr.sh:34` calls the script, so a refused review would be skipped again, not withheld. Smallest change I tried, in the lost-output check: the stand-in becomes `#!/bin/sh -e` and first prints `save-log: a note` on stderr; after the `for c in 0 1 2` loop one run with `ENDS=3` sends both streams to descriptor 8, and its exit code, 3, joins the expected text. Run against the cut-out checks: this head passes, both wrong changes turn B red (the last run ends 153 and 1), and `main` stays red.

**S2. One sentence of the body, and its row in the comment, are not true.** Body, Verification: "One passes: holding stdout only and leaving stderr live, which changes no outcome." Comment 8224560976: "only the order and the stream of the lines change". Tried against the three cases above. True words: "One passes: holding stdout only and leaving stderr live. It changes the order and the stream of the lines and, where stderr cannot be written, the outcome: a refused review ends with exit 1, not 3." If S1 is fixed on this pull request, the sentence becomes "all 27 fail a check".

## Notes

- **N1 (a limit).** `docs/quality/README.md:47`, the header and the body say the messages are printed when the save ends. They do not say that a script killed before that shows none of them; `main` shows those printed so far. True words to add: "a script killed before the save ends shows none of it". A timer or a live copy would be a new rule.
- **N2.** `archive-review.sh:80`: when `stat` ends 0 and prints no number, the test fails with an error and the record replaces a log that is fine (`… is  bytes, over GitHub's limit …`), exit 0. I got this only from a stand-in; a real `stat -c %s` prints a number or fails.
- **N3.** `archive-review.sh:85`: a stderr line that begins with `saved:` in a save that ends 0 now gives exit 0 with nothing landed (`main`: 1). Only a stand-in does this: no message of `save-log.sh` on stderr begins so.
- **N4.** `.claude/skills/review-pr/SKILL.md:204` says: "`archive-review.sh` keeps the review, the PR comments and the log of every CI run on the reviewed commit, each read from the run's log zip, on `qa-logs`." It is untrue for a log over the limit, and was already for one GitHub no longer has. True words: "…and the log of every CI run on the reviewed commit, each read from the run's log zip, on `qa-logs`; a log GitHub no longer has, or one over 100 MiB, leaves one line in its place." The coordinator decides, since an edit there asks for a paid eval.
- **N5.** Body, Tradeoffs: with its own output lost, a review found after the save "still ends with exit 1, as on `main`". The head ends 1; `main` ends 1, 141 (reader gone) or 153 (file at its limit). True words: "still ends with a failure, as on `main`".
- **N6.** Three more wrong changes pass every check: the `trap` set before the save, `saved:` matched anywhere in a line, and a failed `stat` read as 0. I found no message of `save-log.sh` for which the second changes the outcome, and did not look further into the first; the third hands the log over whole, as on `main`.
- **N7.** `qa.test.sh:850` removes the log of exactly the limit before the real save, so it shows that log handed over, not saved. Its name says so. I saved one for real, above.

## Departures from my brief

- More cases with a 100 MiB log than the six it allows: eight of mine at the limit, and eleven runs of check C for the wrong changes and `main`. One at a time, never under 5.9 GB free.
- Two small test logs of about 2,000 bytes were made with `head -c` from `/dev/zero`, which my brief excludes. Both reads were bounded.
- The cut-out checks ran under a limit of 1,500 s as a whole, not 600 s for each script, and three probes of killed scripts had no memory limit.

## Not verified

- GitHub's own refusal of a file over 100 MiB, the exact byte at which it refuses, and its answers to a push. No large file was pushed to GitHub. Until GitHub refuses one, the number rests on its page.
- A real 410 or 404 for a log.
- A runner whose disk is nearly full, and the author's 46 s, 212 MB and 5.7 s for the three checks.
- The lint, build, unit and database jobs were read from CI, not run here: no file they cover changed, apart from formatting.

```json
{
  "verdict": "pass with conditions",
  "commit": "eed2fa288266bab27cf74d7aba823fe5289ce70f",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "no check loses stderr: rule 1 undone for stderr leaves qa-scripts green",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 833
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "the body says the one surviving wrong change alters no outcome; it turns exit 3 into 1",
      "evidence": [
        {
          "command": "the head without 2>&1, a review quoting a made-up token, archive-review.sh 9 7 2>&-",
          "output": "exit 1, nothing withheld (this head: exit 3)"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "a save killed before it ends shows none of its messages (a limit)",
      "evidence": [
        {
          "file": "docs/quality/README.md",
          "line": 47
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "a stat that ends 0 without a number writes the record over a good log; not seen from a real stat",
      "evidence": [
        {
          "file": "scripts/qa/archive-review.sh",
          "line": 80
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "a line saved: on the save's stderr now counts; save-log.sh prints none",
      "evidence": [
        {
          "file": "scripts/qa/archive-review.sh",
          "line": 85
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "the review skill's sentence on run logs is not true for a left-out log",
      "evidence": [
        {
          "file": ".claude/skills/review-pr/SKILL.md",
          "line": 204
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "with the script's output lost, main ends 141 or 153 in some cells, not 1 as the body says",
      "evidence": [
        {
          "command": "main, a save that lands and prints nothing, stdout's reader gone / at its size limit",
          "output": "exit 141 / 153"
        }
      ]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "three more wrong changes pass every new check",
      "evidence": [
        {
          "file": "scripts/qa/archive-review.sh",
          "line": 85
        }
      ]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "a log of exactly the limit is shown handed whole, not saved, by the check; the real save works here",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 850
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "one single-parent commit on 3d159e96, three files; plan-scope --pr 113 exit 0, none needed; every other script and workflow is main's byte for byte"
    },
    "tests_added": {
      "result": "pass",
      "reason": "three checks, one for the refusal, one for the lost output, one for the limit; S1 names what they miss"
    },
    "failing_first": {
      "result": "pass",
      "reason": "with main's script all three fail in my run (2/5), with the head's they pass (5/5, ten of ten)"
    },
    "no_comments": {
      "result": "pass",
      "reason": "added comments are the script's header and GitHub's file limit with its link"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks git over origin/main..HEAD exit 0, no env file tracked, nothing internal in an added line"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "items 2 to 7 of the brief run on scratch remotes with a stub gh; GitHub's own refusal of a file stays unproven"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not the fix route: plan-scope prints Route: none needed"
    }
  }
}
```

Verdict: pass with conditions

