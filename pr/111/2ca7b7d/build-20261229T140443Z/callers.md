| Caller | What it passes | What it reads back | Meets which rule, and what it does |
| --- | --- | --- | --- |
| `archive-ci-run.sh` (`test-logs`, by hand) | a folder at `ci/…`, then one per scored tier at `evals/…` | the exit code only (`set -e`) | 1: exit 1 as before. 3, part: exit 1 now ends the script, so the job goes red (`main`: exit 0). 3, whole: exit 0 as before |
| `archive-review.sh` | a folder at `pr/…/review-…` | exit code, and a line that starts `saved:` | 1: exit 1, asks `qa-logs` as before. 3, whole: `saved:`, so exit 0 at once (`main`: `nothing changed`, then it asked `qa-logs` and printed its own `url:` line). 3, part: exit 1, then asks `qa-logs`: exit 0 if the folder's `review.md` is this review's, else 1 |
| `archive-pr.sh`, a withheld review | a folder of one file, `withheld.txt` | a line that starts `saved:` or `url:` | 1: skipped, as before. 3, whole: counted as withheld (`main`: skipped). 3, part: cannot occur, one file |
| `rebuild-run-logs.sh` | `QA_LOGS_FILL` | exit 3 and its findings; exit 0 with `saved:` | 1 only: "not saved", as before |
| `qa-log.yml`, the QA log | `QA_LOGS_REPLACE=qa-log.md` | the exit code | 1 only: the step fails, as before |
| `eval-trend.mjs --save` | `QA_LOGS_REPLACE=evals/review/trend.md` | the exit code, handed on | 1 only, as before |
| By hand (four skills, `evals/review/README.md`) | a folder | a person or an agent reads the output | 1, 3: the messages the script had |

No caller sets `QA_LOGS_RACE_MS`, so none meets rule 2. Only `qa.test.sh` sets it.
