## Why

Before #105, `archive-review.sh` saved an empty `run-<id>.log` whenever codebox's gh 2.45 printed no log, and a folder that exists is never refilled. On 28 December 730 of the 1,673 run logs in review folders were empty, in 124 folders. GitHub keeps a log for 90 days: the oldest are lost from late February 2027.

## What changed

- `scripts/qa/rebuild-run-logs.sh [--dry-run] (--all | <review folder> ...)`: fills each empty run log from the run's log zip and says what each one was: filled, expired (HTTP 410), never had a log (the zip holds no file), withheld (the secret scan flags it) or failed, with why.
- `scripts/qa/run-log.sh`: the fetch, zip read and masks, moved out of `archive-review.sh`, which sources it and makes the same request with the same messages. The rebuild uses the same functions.
- `save-log.sh`, `QA_LOGS_FILL=pr/<n>/<sha7>`: fills only run logs of 0 bytes and adds only a new `review-<UTC>.rebuild-<UTC>.md` beside a review folder, after every check a save runs today. The pre-push check confirms nothing else changed. Unset, `save-log.sh` behaves exactly as before.
- One commit per folder holds its fills and its record. A log recorded as expired, never had a log or withheld is never asked again. Requests go one at a time, at least 1 s apart, pausing at 2,000 left. A rate limit gets one wait and one retry, then the run stops.
- `qa.test.sh`: 38 checks with a stand-in gh. `docs/quality/README.md`: "Run logs saved empty".

## Scope

`scripts/qa/` and `docs/quality/README.md` only. The real `qa-logs` branch got only this build's evidence folder, through `main`'s `save-log.sh`; every fill went to a scratch copy.

## Tradeoffs

- The record sits beside the folder, `pr/<n>/<sha7>/review-<UTC>.rebuild-<UTC>.md`, so the fills and the record land in one commit. Kane confirms the place before the real run.
- One run list per folder (`actions/runs?head_sha=`) confirms that each run belongs to the reviewed commit and was not re-run after the folder was saved: 124 extra requests.
- A run re-run after its folder was saved is reported as failed, not read by attempt. One exists: `pr/76/4153e81`, run 50539844264.
- Each save checks out the whole 416 MB branch, as every save does today: about 1.5 min per folder.

## Blast Radius

The real run writes about 123 commits to `qa-logs`. Each fills only 0-byte run logs of one review folder and adds one record beside it: 641 logs, 122,505,882 bytes, 123 records (scratch figures). It deletes, renames and rewrites nothing; history only grows. About 1.5 h and about 990 GitHub requests.

## Verification

Full tables: https://github.com/KaneNguyen03/poke-life/pull/108#issuecomment-8147917696. Logs: https://github.com/KaneNguyen03/poke-life/tree/655c7cf0a1e6be88b2d0b7bd96319bbc1e9637cb/pr/108/bb64272/build-20261228T092619Z

- Scratch rebuild of all 124 folders into a scratch copy of `qa-logs`: 641 filled, 88 never had a log, 0 expired, 0 withheld, 1 failed (re-run). Compared with a clone taken before: only those 641 files changed, all 0 bytes before; 123 records added; nothing removed or renamed; history only grew.
- Ten runs (#15 to #105): byte for byte what `main`'s `archive-review.sh` saves, and 55 of 55 job sections equal to `actions/jobs/<id>/logs`.
- Killed mid-save, stopped mid-batch, run again: each folder whole or untouched. A second full pass: 3 requests, no commit.
- 39 mutants, each turning checks red; every new check red under one. `qa.test.sh` at bb64272: 438/438 twice, 437/438 once (the run-case S1 case), 436/438 once at load 37 (two race timing checks). CI: `qa-scripts` 437/438, failing only the 4 s race check; 24 other jobs green.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

