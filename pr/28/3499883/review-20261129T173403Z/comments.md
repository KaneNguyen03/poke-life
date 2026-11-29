## Comment 7259402740 at 2026-11-29T17:04:40Z

https://github.com/KaneNguyen03/poke-life/pull/28#issuecomment-7259402740

### Evidence for SF1–SF6

**Self-test** (`bash scripts/qa/qa.test.sh`):
```
ok   M1 a path outside the layout exits 2
ok   M1 .. in a path exits 2
ok   layout ci/<date>/<workflow>-<run>-<attempt>-<sha7> is saved
ok   the old layout ci/<date>/<run>-<sha7> is still accepted
ok   M2 saving to an existing folder exits 1
ok   a review folder is saved
ok   M4 history only grows (first commit is an ancestor of the tip)
ok   M4 three saves, three commits
ok   M3 a folder holding a GitHub token exits 3 (may not be kept)
ok   a folder holding the value of $GH_TOKEN exits 3
ok   S1 without gitleaks nothing is saved (exit 1)
ok   S1 and the message says why
ok   S1 and the folder is not on the branch
ok   M8 an entropy match in run-123.log is kept (masked test data)
ok   M8 a GitHub token in run-125.log is refused
ok   three saves at once all exit 0
ok   M4 and all three folders are on the branch (a force push would drop one)
ok   M4 save-log.sh never force-pushes (the branch protection refuses it too)
ok   M5 S4 both JUnit reports kept, from test-reports and test-reports-api
ok   S4 a .js file and a 3 MB file are dropped and recorded
ok   M6 summary.md shows failures=1
ok   B1 M7 test-logs has no concurrency group (a group cancels pending archives)
ok   M9 the unit job writes JUnit reports
ok   M9 the api job writes JUnit reports
ok   S3 test-logs passes the run attempt to the archive
ok   SF1 a shot.png that is really text (holding a token) is refused
ok   SF1 a .zip that is not a zip is refused, even with nothing secret in it
ok   SF1 and the message says what it really is
ok   SF1 a real PNG carrying a token in its text is refused
ok   SF1 a trace.zip whose network.har holds a token is refused
ok   SF1 a clean PNG and a clean trace.zip are saved
ok   N5 QA_LOGS_REPLACE on a log folder is refused
ok   N5 and nothing was merged into the folder
ok   qa-log.md is saved
ok   and QA_LOGS_REPLACE=qa-log.md regenerates it
ok   the regenerated copy is the one on the branch
ok   N4 a push refused by a hook exits 1
ok   N4 after one attempt, not five
ok   N4 and says it was not a race
ok   N1 twelve 2 MB reports fit in 25 MB, the thirteenth does not
ok   N1 and the thirteenth is recorded as over the total
ok   N2 N3 SF1 kept: a real PNG and a 9 MB trace zip, nothing else
ok   N2 an 11 MB trace zip is dropped as over 10 MB
ok   N3 a zip not named trace*.zip is dropped
ok   SF1 a .png that is text is dropped, with the reason
ok   SF1 a trace .zip that is not a zip is dropped
ok   archive-ci-run.sh archives a run through the stub
ok   N11 the folder is the attempt asked for (ci-500-2-abcdef0)
ok   meta.json holds the attempt, the PR and the job conclusions
ok   N7 failed-jobs.log is cut at 5 MB
ok   a run with no artifacts says so
ok   N6 a download error exits 1 instead of recording no artifacts
ok   N6 and nothing is saved, so a later run can archive it
ok   SF2 archive-pr.sh exits 0 although one review is refused and one fails
ok   SF2 N9 one saved, one kept already, one withheld, one skipped
ok   N9 the new review is archived
ok   SF2 the refused review is recorded as withheld, naming the rule
ok   SF2 and the record holds no token
ok   SF3 the stranger's review and the one without the QA line are not archived
ok   SF2 the review that failed to fetch is reported as skipped
ok   qa-log.mjs builds the table through the stub
ok   SF3 N8 the row has 8 cells, whatever the title, run name and status say
ok   SF3 no text from GitHub is outside a code span (no forged link)
ok   SF3 SF4 the verdict is the exact last line of QA review 6, not the stranger's later fail
ok   N10 every workflow run on pull requests or a schedule is in test-logs.yml
ok   qa-log.mjs unit tests (qa-log unit tests: 7/7 passed)
qa scripts self-test: 66/66 passed
```

**Mutation run.** Each mutant is applied alone in its own clone, `qa.test.sh` runs, and the clone is dropped. The second batch was rerun after the tests for SF1-mime, SF4-last and SF4-since were added.
```
N1 KILLED ['N1 twelve 2 MB reports fit in 25 MB, the thirteenth does not (got 13, want ', 'N1 and the thirteenth is recorded as over the total (got 2, want 0)']
N2 KILLED ['N2 N3 SF1 kept: a real PNG and a 9 MB trace zip, nothing else (got real.png', 'N2 an 11 MB trace zip is dropped as over 10 MB (got 1, want 0)']
N3 KILLED ['N2 N3 SF1 kept: a real PNG and a 9 MB trace zip, nothing else (got other.zi', 'N3 a zip not named trace*.zip is dropped (got 1, want 0)']
N4 KILLED ['N4 a push refused by a hook exits 1 (got 128, want 1)', 'N4 and says it was not a race (got 1, want 0)']
N5 KILLED ['N5 QA_LOGS_REPLACE on a log folder is refused (got 0, want 2)', 'N5 and nothing was merged into the folder (got 0, want 128)']
N5b SURVIVED []
N6 KILLED ['N6 a download error exits 1 instead of recording no artifacts (got 0, want ', 'N6 and nothing is saved, so a later run can archive it (got 0, want 128)']
N7 KILLED ['N7 failed-jobs.log is cut at 5 MB (got 6000011, want 5242880)']
N8 KILLED ['SF3 N8 the row has 8 cells, whatever the title, run name and status say (go', 'SF3 SF4 the verdict is the exact last line of QA review 6, not the stranger']
N9 KILLED ['SF2 N9 one saved, one kept already, one withheld, one skipped (got 1, want ', 'N9 the new review is archived (got 128, want 0)']
N10 KILLED ['N10 every workflow run on pull requests or a schedule is in test-logs.yml (']
N11 KILLED ['archive-ci-run.sh archives a run through the stub (got 1, want 0)', 'N11 the folder is the attempt asked for (ci-500-2-abcdef0) (got 128, want 0']
SF1-depth KILLED ['SF1 a trace.zip whose network.har holds a token is refused (got 0, want 3)']
SF1-strings KILLED ['SF1 a real PNG carrying a token in its text is refused (got 0, want 3)']
SF1-keep KILLED ['N2 N3 SF1 kept: a real PNG and a 9 MB trace zip, nothing else (got fake.png', 'SF1 a .png that is text is dropped, with the reason (got 1, want 0)']
SF2-stop KILLED ['SF2 archive-pr.sh exits 0 although one review is refused and one fails (got', 'SF2 N9 one saved, one kept already, one withheld, one skipped (got 1, want ']
SF2-code KILLED ['M3 a folder holding a GitHub token exits 3 (may not be kept) (got 1, want 3', 'M8 a GitHub token in run-125.log is refused (got 1, want 3)']
SF3-owner KILLED ['SF3 SF4 the verdict is the exact last line of QA review 6, not the stranger', 'qa-log.mjs unit tests (qa-log unit tests: 6/7 passed) (got 1, want 0)']
SF3-line KILLED ['SF2 N9 one saved, one kept already, one withheld, one skipped (got 1, want ', "SF3 the stranger's review and the one without the QA line are not archived "]
SF3-owner-pr KILLED ['SF2 N9 one saved, one kept already, one withheld, one skipped (got 1, want ', "SF3 the stranger's review and the one without the QA line are not archived "]
SF3-bracket KILLED ['qa-log.mjs unit tests (qa-log unit tests: 6/7 passed) (got 1, want 0)']
SF4-gate KILLED ['qa-log.mjs unit tests (qa-log unit tests: 5/7 passed) (got 1, want 0)']
SF1-mime KILLED (rerun): SF1 a .zip that is not a zip is refused, even with nothing secret in it
SF4-last KILLED (rerun): qa-log.mjs unit tests 6/7
SF4-since KILLED (rerun): qa-log.mjs unit tests 6/7
```
N5b (`[ "$replace" != "$dest" ]` → `[ -z "$replace" ]`) is equivalent: the new guard at the top already refuses any `QA_LOGS_REPLACE` other than `qa-log.md` for `qa-log.md`, so the two conditions agree on every input that reaches them.

**SF3, rendered by GitHub** (`gh api markdown -f mode=gfm`) for a title, run name, status description and verdict line all set to `evil | name ](https://evil.example) [l](https://evil.example) a\|b`:
```
header cells: 8  data cells: 8
links to evil.example: 0
hrefs: https://github.com/o/r/actions/runs/5, https://github.com/o/r/pull/7, https://github.com/o/r/pull/7#pullrequestreview-9, https://github.com/o/r/tree/x/pr/7/bbbbbbb/review-20261129T000000Z
```

**SF4: `qa-log.mjs --from 11` on the real repository (read-only), the verdict column:**
```
| [#11] `pass with conditions (older form)`
| [#12] `pass with conditions (older form)`
| [#13] `pass (older form)`
| [#14] `pass (older form)`
| [#15] `pass with conditions (older form)`
| [#16] `fail`
| [#17] `pass (older form)`
| [#18] `pass with conditions (older form)`
| [#19] `pass (older form)`
| [#20] no review yet
| [#21] no review yet
| [#22] `fail`
| [#23] no review yet
| [#24] `fail (older form)`
| [#25] no review yet
| [#26] no review yet
```
That run was before the older-form gate was added; the form is not on `main` yet, so every review still counts as older form and the output is the same.

**Note.** On this host gitleaks takes about 3 s of wall time per call (0.6 s CPU), so the self-test takes about 2 minutes here. The `qa-scripts` job on this PR shows the time on a runner.


