# PR 107 body and comment 8152191370, claim by claim, against my runs and logs

| Claim | Where | Holds? | Evidence |
| --- | --- | --- | --- |
| `got 1 0 1 1`; the 0 is the second value, `after - before >= 4000` | body Why | yes | main-run-52220082692-a1 extract: `FAIL at its 4 s deadline ... (got 1 0 1 1, want 1 1 1 1)`; main's line 206 order: message, after-before, after-first try, tries |
| The 7 s bound #102's review named (N2) read 1 | body Why | yes | third value 1; review 6508790267 N2 is the 7,000 ms bound |
| The save prints its message only once its own clock reads 4000 ms past its start; a slower runner only adds | body Why | yes | save-log.sh:222-228; my slowed runs of main's block: second value 1 in 3 of 3 |
| 4.52 s between 03:54:03.056 and 03:54:07.580; re-run 4.53 s | body Why | yes | 03:54:03.0558602 to 03:54:07.5795971 = 4.524 s; attempt 2: 04:06:15.2972150 to 04:06:19.8311775 = 4.534 s |
| AWS us-east-1; re-run on Azure | body Why | yes | job logs: `Region: us-east-1`, `Cloud: AWS`; attempt 2 `Region: southcentralus`, `Cloud: Azure` |
| Separate processes read the wall clock more than 0.5 s apart | body Why | inference | N3: the size depends on time between the printed line and `before`, which the log does not stamp |
| Slow git: main's line 206 got `1 1 1 0` (2 tries); window check failed | body Why, comment | yes | ML2, ML3: `1 1 1 0` and the window check; ML1 passed with 3 tries |
| Stand-in date moves 1 ms per reading and by each sleep, writes each reading | body What changed | yes | qa.test.sh:203-213 at head |
| Stand-in refuses a 101st reading; remote refuses a 301st try | body | yes | :205, :197; Y03 and A05 end at 100 readings |
| `timeout -k 5 60`, `before`, `after` gone | body | yes | diff |
| Three checks beside it unchanged byte for byte | body | yes | diff: lines 218-224 unchanged |
| Count stays 400; save-log.sh not changed | body Scope | yes | CI 400/400; `git diff origin/main HEAD -- scripts/qa/save-log.sh` empty |
| `$EPOCHREALTIME` save fails "line 206" with `1 0 0 1` | body Tradeoffs | yes, but the line is 217 at head (N1) | Y08: `1 0 0 1`, no readings |
| No cap on the last wait still passes | body Tradeoffs | yes | A12 passes, last reading +4089 |
| 100 readings need 99 waits under 4 s, expected about 19.5 s | body Tradeoffs | one off (N2) | 98 waits under 3,901 ms; expected 19.35 s; chance 2.2e-56 |
| 20 quiet, 20 slowed runs pass; each stopped at +4001 | body Verification | consistent | mine: 30 of 30; 89 of 90 saves at +4001, one at +4000 |
| Eleven wrong changes each fail "line 206" | body, comment | yes (line 217) | A01-A11 give the comment's values exactly |
| Three whole runs 400/400 | body | see my whole runs | W1-W3 |
| qa-scripts at head printed 401 lines identical to main's green re-run | comment | yes | diff of the ok/FAIL lines: identical, 400 lines, plus the summary line |
| CI at 9dc51426: 25 pass; publish and CodeRabbit skipping | comment | 25 pass, publish skipped; CodeRabbit has since completed | ci-checks.txt |
