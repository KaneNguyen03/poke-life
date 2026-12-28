| New check | Red under |
| --- | --- |
| rebuild: --dry-run asks GitHub and reports each folder, and writes nothing to qa-logs | D-dry-ignored, X-exit-always-0, I-save-each-log |
| rebuild E1: a run with failures in it exits 1, and qa-logs only grows | X-exit-always-0 |
| rebuild E1: only the empty run logs that GitHub still has change, and one record is added beside each folder; nothing else is changed, removed or renamed | W-wrong-run, K-no-keep-log, L-expired-written, I-save-each-log, f8-drop-whole-folder |
| rebuild E2: each empty log is filled with its own run's log, read from the zip as archive-review.sh reads it | K-no-keep-log, f8-drop-whole-folder |
| rebuild E3: a filled log has its NUL bytes stripped, its scope= value masked and its text made valid UTF-8, as a log saved today | W-wrong-run, K-no-keep-log, f8-drop-whole-folder |
| rebuild kinds: the record names each run asked: filled, expired (HTTP 410), never had a log (an empty zip), failed | S-all-run-logs, W-wrong-run, K-no-keep-log, E-expired-as-never, N-empty-zip-as-expired, I-save-each-log, f8-drop-whole-folder |
| rebuild: the record says the size filled, the reviewed commit, and where the bytes came from | K-no-keep-log, R-no-commit-in-record, I-save-each-log, f8-drop-whole-folder |
| rebuild E2: an expired log, a log never had, a zip cut short, a re-run and a run GitHub does not list each stay empty | W-wrong-run, L-expired-written |
| rebuild E2: a zip cut short, a run re-run after the folder was saved, and a run not on the reviewed commit are failures, with why | W-wrong-run, K-no-keep-log, A-no-attempt-check, U-unlisted-asked, f8-drop-whole-folder |
| rebuild E2 E6: no log is asked for a run re-run after the folder was saved or not on the reviewed commit | A-no-attempt-check, U-unlisted-asked |
| rebuild: --all takes review folders only | F-all-folders |
| rebuild E6: requests go one at a time with a 1 s pause before each but the first, and the allowance is read before the first and at the end | D-dry-ignored, S-all-run-logs, A-no-attempt-check, U-unlisted-asked, P-no-pause, Z-no-end-read, I-save-each-log |
| rebuild: the summary counts each kind | D-dry-ignored, S-all-run-logs, W-wrong-run, K-no-keep-log, E-expired-as-never, N-empty-zip-as-expired, C-expired-counted-failed, I-save-each-log, f8-drop-whole-folder |
| rebuild E6: the summary gives the requests and the allowance at the start, lowest and end | D-dry-ignored, S-all-run-logs, A-no-attempt-check, U-unlisted-asked, Z-no-end-read, I-save-each-log |
| rebuild E5: a second run changes nothing: it never asks again a log recorded as expired or never had, says so, and saves no folder whose runs all failed again | X-exit-always-0, S-all-run-logs, W-wrong-run, K-no-keep-log, L-expired-written, M-notes-ignored, G-failed-final, f8-drop-whole-folder |
| rebuild E5: a folder rebuilt already is left as it is and said so, without a request | S-all-run-logs, O-no-empty-branch, f8-drop-whole-folder |
| rebuild E2: a failed run is asked again by the next rebuild and filled once; a log filled already is never asked or filled again | X-exit-always-0, S-all-run-logs, W-wrong-run, K-no-keep-log, M-notes-ignored, G-failed-final, f8-drop-whole-folder |
| fill E1: a run log that is not empty is never overwritten: exit 1, nothing pushed | f1-overwrite |
| fill E1: and it says why | f1-overwrite |
| fill E2: a log filled already is never filled again with other bytes | K-no-keep-log, f1-overwrite, f8-drop-whole-folder |
| fill E1: a file other than a run log or a record is refused (exit 2) | K-no-keep-log, f1-overwrite, f2-any-name |
| fill E1: a run log the folder does not hold is not added | K-no-keep-log, f1-overwrite, f3-add-run-log |
| fill E1: a record that exists is never overwritten | K-no-keep-log, f1-overwrite, f3-add-run-log, f4-record-overwrite, f8-drop-whole-folder |
| fill E1: a record goes only beside a review folder that exists | K-no-keep-log, f1-overwrite, f3-add-run-log, f4-record-overwrite, f5-record-anywhere |
| fill E3: a fill that is not text is refused (exit 3) and nothing, not even not-kept.txt, is written | K-no-keep-log, f1-overwrite, f3-add-run-log, f4-record-overwrite, f5-record-anywhere, f6-not-text-kept |
| fill: QA_LOGS_FILL names the path given, a pr/<n>/<sha7> folder, or nothing is saved (exit 2) | K-no-keep-log, f1-overwrite, f3-add-run-log, f4-record-overwrite, f5-record-anywhere, f7-fill-any-path |
| rebuild E3: a log the secret scan flags is never kept: it stays empty, and the folder's other logs are saved | W-wrong-run, H-no-withheld-retry, f8-drop-whole-folder |
| rebuild E3: the record names the rule, and the refusal prints the rule, not the line | W-wrong-run, H-no-withheld-retry, f8-drop-whole-folder |
| rebuild E3: a withheld log is never asked again | S-all-run-logs, W-wrong-run, M-notes-ignored, Q-withheld-asked-again, H-no-withheld-retry, f8-drop-whole-folder |
| rebuild E5: a run killed half-way leaves the folders saved before it whole and the folder it was reading untouched | W-wrong-run, I-save-each-log, f8-drop-whole-folder |
| rebuild E5: run again, it finishes the folder it was killed in and neither asks nor changes the folder done before | W-wrong-run, f8-drop-whole-folder |
| rebuild E6: a refusal with retry-after waits that many seconds once and asks that request once more | W-wrong-run, RA-retry-after-ignored |
| rebuild E6: a refusal with x-ratelimit-remaining 0 waits until x-ratelimit-reset once and asks once more | D-dry-ignored, W-wrong-run, I-save-each-log, RS-reset-ignored |
| rebuild E6: a 429 with neither header waits one minute once and asks once more | D-dry-ignored, W-wrong-run, I-save-each-log, RN-no-minute, RL-429-not-limited |
| rebuild E5 E6: a second refusal stops the run: one wait, one more try, no other request, and the folder it was reading is not saved | D-dry-ignored, X-exit-always-0, T-stop-still-saves, I-save-each-log, RA-retry-after-ignored, RT-three-tries |
| rebuild E6: three failed requests in a row stop the run, with no wait and no retry | D-dry-ignored, X-exit-always-0, T-stop-still-saves, I-save-each-log, RT-three-tries, ST-no-streak-stop |
| rebuild E6: with 2000 or fewer requests left, by the rate-limit endpoint or by a response's headers, the run pauses until the reset before it asks | D-dry-ignored, I-save-each-log, RT-three-tries, FL-no-floor, HD-headers-ignored |
| rebuild: a folder that is not a review folder, no folder, or --all with folders is a wrong call (exit 2) | V-any-folder |
