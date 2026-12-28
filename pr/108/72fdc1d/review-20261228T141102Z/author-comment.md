Verification of bb64272 (tables for the body). Logs: https://github.com/KaneNguyen03/poke-life/tree/655c7cf0a1e6be88b2d0b7bd96319bbc1e9637cb/pr/108/bb64272/build-20261228T092619Z (runs 4 and 5 are in this comment only)

### The count, by my read of `qa-logs` (tip b8eb884b, 28 December 04:01 UTC)

| | Run logs | Review folders |
| --- | ---: | ---: |
| `run-<id>.log` in review folders | 1,673 | |
| of them 0 bytes | 730 | 124 |
| 0 bytes in folders saved before the first review of #105 (26 Dec 11:31 UTC) | 719 | 122 |
| of those, folders holding a `success` or `failure` run among them (the review's "89") | | 89 |

The review's 719 is mine at its time. Its 89 counts only the folders with an empty log of a run that ended `success` or `failure`; 33 more held only skipped or cancelled ones. The 11 since: 10 in `pr/105/e335642/review-20261226T113119Z` (the review's own folder, saved two minutes after it by `main`'s script of then), and 1 skipped run in `pr/105/a6258c1`, saved by the fixed script and empty by right.

### The three kinds, by what GitHub answered (scratch rebuild, 28 December 04:11-05:46 UTC)

| Kind | How it is known | Runs | By conclusion (the folder's `ci-runs.txt`) |
| --- | --- | ---: | --- |
| filled | `GET …/actions/runs/<id>/logs` follows the redirect to a zip that holds files | 641 (122,505,882 bytes) | 636 success, 2 failure, 3 cancelled |
| never had a log | the same request returns a zip that holds no file | 88 | 81 skipped, 7 cancelled |
| expired | the request answers HTTP 410 | 0 | none is older than 90 days yet |
| failed | the run was re-run 6 min after its folder was saved, so its log is not the one the folder missed | 1 | `pr/76/4153e81/review-20261219T213148Z`, run 50539844264 (cancelled, then re-run) |

Per folder (filled and bytes, never had, expired, failed): `folders.md` in the logs; each folder's record, as the real run would write it: `records/`.

### Against a clone of the real `qa-logs` taken before the run

| Check | Result |
| --- | --- |
| history | before (b8eb884b) is an ancestor of after; 123 commits, 0 merges |
| changed files | 641, every one a 0-byte `run-<id>.log` before; none 0 bytes after |
| added files | 123, every one `pr/<n>/<sha7>/review-<UTC>.rebuild-<UTC>.md`; none inside a review folder |
| deleted or renamed | 0 |
| commits touching more than one folder | 0 |

### Each filled log is the right one (10 runs, #15 to #105)

| Run (folder) | Bytes | `main`'s `archive-review.sh` fetch | `actions/jobs/<id>/logs`, job by job |
| --- | ---: | --- | --- |
| 46262918245 (`pr/15/b79ca82/review-20261129T124246Z`) | 20518 | same bytes | 1 of 1 jobs equal |
| 46265839354 (`pr/17/1ebf83a/review-20261129T142620Z`) | 225788 | same bytes | 7 of 7 jobs equal |
| 46897605490 (`pr/38/3d08225/review-20261203T084446Z`) | 115422 | same bytes | 5 of 5 jobs equal |
| 47329660203 (`pr/46/141f1b2/review-20261204T132257Z`) | 395837 | same bytes | 7 of 7 jobs equal |
| 48637169905 (`pr/55/f03f743/review-20261210T222255Z`) | 140846 | same bytes | 5 of 5 jobs equal |
| 50002679945 (`pr/62/2f8c967/review-20261217T090030Z`) | 556598 | same bytes | 8 of 8 jobs equal |
| 50594619608 (`pr/80/3a6e41a/review-20261220T084403Z`) | 606044 | same bytes | 8 of 8 jobs equal |
| 51522570823 (`pr/91/4f37dc3/review-20261224T075156Z`) | 682332 | same bytes | 5 of 5 jobs equal |
| 51660169773 (`pr/100/04b65e5/review-20261224T220408Z`) | 681151 | same bytes | 8 of 8 jobs equal |
| 51884568790 (`pr/105/e335642/review-20261226T113119Z`) | 16515 | same bytes | 1 of 1 jobs equal |

Masks: no filled log holds a `scope=` value after `?`, `&` or `;` (all 641 searched), and the 30 largest, read again raw, had no NUL byte or invalid UTF-8 for the masks to change. So no real log shows a mask at work; the check `rebuild E3: a filled log has its NUL bytes stripped, its scope= value masked and its text made valid UTF-8` does, through the same `keep_log`. The scan: a gitleaks wrapper on one real fill (`pr/105/e335642`, 9 logs) recorded `save-log.sh`'s own flags and logs config, and each filled log scanned under its `run-<id>.log` name (`scan-demo.txt`).

### Stopped and started

| Step | What the scratch repository held after it |
| --- | --- |
| first 3 folders, killed by `timeout` at 60 s, during the first folder's save | unchanged (tip b8eb884b) |
| the full pass, its driver stopped by hand in batch 2 during a save | 3 folders saved whole (`pr/100/04b65e5`, `pr/100/8fcd7b3`, `pr/101/b927db4`); the folder being saved untouched |
| resumed | folders done already: `nothing to rebuild`, 0 requests; the rest saved |
| a second full pass (`--all`) | tip unchanged (85b942cd); 74 folders `nothing to rebuild`; the one failed run asked again, `not saved`; 3 requests |

### The requests

990 requests to GitHub for the rebuild (977 in the summaries of 63 invocations, 13 in the two stopped ones), 04:11:45 to 05:45:56 UTC, one at a time and at least 1 s apart (60 a minute at most against the 900 points a minute of the secondary limit). Allowance: 4,933 at the start, 4,490 at the lowest, 4,811 at the end; it never neared the 2,000 floor. The verification probes made 118 more (75, 30 and 13).

### Checks: each new one red with its wrong change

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

All 38 new checks are red under at least one of them (`check-mutants.md` in the logs). Each mutant ran the new checks with the rest of the suite's preamble, one after another, in five paced runs (`mutants.log`); the head passes them all, 38 of 38.

### `qa.test.sh` at the head

| Run | Head | Start (UTC) | 1-min load at start | Time | Result |
| --- | --- | --- | ---: | ---: | --- |
| 1 | 06b6c78 (bb64272 then removed two comment lines of `qa.test.sh`) | 06:03:36 | 1.59 | 1,263 s | 438/438 |
| cut | bb64272 | 07:41:36 | 16.60 | | cut at 31 checks when my session ended at 07:46 |
| 2 | bb64272 | 08:16:27 | 5.50 | 843 s | 438/438 |
| 3 | bb64272 | 08:31:00 | 9.53 | 1,680 s | 437/438: `run-case.sh tests with a stub session (run-case: 5/6 passed)`, its line `FAIL S1: a signal during the session leaves nothing unredacted in the store` / `the stub session never ended`: the case the brief names for a branch on `f57034a8` (#106 is not in this branch) |
| 4 | bb64272 | 09:05:04 | 36.79 (54 during it) | 3,190 s | 436/438: `at its 4 s deadline, not sooner and not much later, after more than two tries, and says so (got 1 1 1 0, want 1 1 1 1)` and `the window starts at 0.1 s and doubles up to its 0.4 s cap ... (got 0.100 0.200 0.400 0.400 0, want 0.100 0.200 0.400 0.400 1)`: two race checks that time a save from outside, which another pull request is fixing |
| 5 | bb64272 | 10:14:54 | 13.48 | 2,410 s | 438/438 |

CI's `qa-scripts` on bb64272 (run 52248958017) failed the same 4 s deadline check (`got 1 0 1 1`) and nothing else, 437/438; every rebuild and fill check passed there. Not re-run.

Guards at bb64272: `node scripts/guards/guards.test.mjs` 94/94, exit 0; `plan-scope.mjs --title … --body-file …` `Route: none needed`, exit 0; `pr-title.mjs` exit 0; `npm run lint` exit 0; `doc-links.mjs --list` exit 0 (40 files, 243 links), `doc-links.test.mjs` 15/15, exit 0.

