| Mutant | Wrong change | Checks red (of 38) |
| --- | --- | ---: |
| `D-dry-ignored` | `--dry-run` saves anyway | 9 |
| `X-exit-always-0` | the run exits 0 whatever failed | 6 |
| `S-all-run-logs` | every run log is asked, not only the empty ones | 8 |
| `W-wrong-run` | each empty log is filled with the first run's log | 16 |
| `K-no-keep-log` | the log is kept as read: no NUL strip, no UTF-8 cleanup, no mask | 16 |
| `E-expired-as-never` | a 410 is recorded as never had a log | 2 |
| `N-empty-zip-as-expired` | an empty zip is recorded as expired | 2 |
| `R-no-commit-in-record` | the record leaves out the reviewed commit | 1 |
| `L-expired-written` | an expired log gets `log expired` written into it | 3 |
| `A-no-attempt-check` | a run re-run after the folder was saved is filled | 4 |
| `U-unlisted-asked` | a run GitHub does not list on the commit is asked and filled | 4 |
| `F-all-folders` | `--all` takes live, fix and build folders too | 1 |
| `P-no-pause` | no pause between requests | 1 |
| `C-expired-counted-failed` | the summary counts expired as failed | 1 |
| `Z-no-end-read` | the allowance is not read at the end | 2 |
| `M-notes-ignored` | records are not read: everything is asked again | 3 |
| `Q-withheld-asked-again` | a withheld log is asked again | 1 |
| `G-failed-final` | a failed run is recorded as final, never asked again | 2 |
| `O-no-empty-branch` | a folder with no empty log is asked anyway | 1 |
| `H-no-withheld-retry` | a folder with one flagged log is not saved at all | 3 |
| `T-stop-still-saves` | a stopped run still saves the folder it was reading | 2 |
| `I-save-each-log` | each log is saved as soon as it is read (a folder half-filled on a kill) | 13 |
| `RA-retry-after-ignored` | retry-after is not honoured | 2 |
| `RS-reset-ignored` | x-ratelimit-reset is not honoured | 1 |
| `RN-no-minute` | with neither header, it waits 1 s, not a minute | 1 |
| `RT-three-tries` | a third try after the second refusal | 3 |
| `RL-429-not-limited` | a 429 is not taken as a rate limit | 1 |
| `ST-no-streak-stop` | failed requests in a row never stop the run | 1 |
| `FL-no-floor` | the 2,000 floor is ignored | 1 |
| `HD-headers-ignored` | x-ratelimit-* response headers are ignored | 1 |
| `V-any-folder` | any argument is taken as a folder | 1 |
| `f1-overwrite` | save-log fill: a non-empty run log may be overwritten | 9 |
| `f2-any-name` | save-log fill: any file name is accepted | 1 |
| `f3-add-run-log` | save-log fill: a run log the folder does not hold is added | 5 |
| `f4-record-overwrite` | save-log fill: an existing record may be overwritten | 4 |
| `f5-record-anywhere` | save-log fill: a record beside a folder that does not exist | 3 |
| `f6-not-text-kept` | save-log fill: a file that is not text goes to not-kept.txt | 1 |
| `f7-fill-any-path` | save-log fill: any path is accepted | 1 |
| `f8-drop-whole-folder` | save-log fill: the pre-push check expects the whole folder replaced | 17 |
