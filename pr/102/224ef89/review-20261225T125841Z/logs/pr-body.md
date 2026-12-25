## Why

- On 24 December, attempt 1 of `test-logs` run 51627924348 on `main` failed with `save-log: could not push after 5 attempts`. Its logs were fine: every loser waited the same `attempt * 2` s, collided again, and gave up after about 30 s.
- `archive-review.sh` ended with exit 1 when `qa-log.yml` had archived the review first: save-log rightly refused the folder, but the reviewer read that as a failure.

## What changed

- `scripts/qa/save-log.sh`: a push that loses a race waits a random time, drawn from a window of 2 s that doubles up to 8 s, and tries again on the new tip until **240 s** after the first try. Then exit 1, with `could not push in 240 s (<n> attempts, each lost to another push)`. Each wait is printed. A retry whose fetch of `qa-logs` fails waits and tries again; on `main` it fell into the empty-remote path and died with exit 128. The race check reads git's error from a here-string: under `pipefail`, `printf | grep -q` (also on `main`) took a long `fetch first` error for "not a race", for two of thirty racers in one local run. `QA_LOGS_RACE_MS` (three whole numbers, checked) lets the self-test shorten the times.
- Why 240 s: `test-logs` allows 10 min, and a save that never lands ends `archive-ci-run.sh` there, so setup, a scan at its 120 s limit and 240 s fit with room to spare. `qa-log` allows 15 min and goes on after a failed review save, so two saves at the deadline plus its GitHub reads still fit. A simulation of 30 saves at once, with GitHub's ~3 s per try, drained in 138 s at most over 400 runs; the old schedule lost at least one save in every run.
- `scripts/qa/archive-review.sh`: as soon as it knows the folder's name, it reads `review.md` there from the tip of `qa-logs`. If its first line is `# Review <id> on #<n>` for this review, it prints one line, `url: <permanent link> (review <id> on #<n> is archived already)`, pushes nothing and exits 0. If it holds another review: exit 1. Otherwise it saves, as before.
- `docs/quality/README.md`: the one sentence that said the post-push fetch used "the push's back-off" now gives its own waits.

## Scope

`scripts/qa/save-log.sh`, `scripts/qa/archive-review.sh`, `scripts/qa/qa.test.sh`, `docs/quality/README.md`. Harness only; no workflow file.

## Tradeoffs

- The `url:` prefix keeps `archive-pr.sh` working: it treats exit 0 as `saved` and greps `^(saved|url):` under `set -e`. A review archived by hand between its tree listing and its call is counted as saved, not as kept already.
- A remote that refuses every push as a race now holds a save for 240 s instead of ~30 s.
- A remote that hangs without answering is not bounded by this change, as before.
- The thirty-racer test takes 36 to 83 s inside `qa.test.sh` here (42 s alone) and lifts a two-core machine's load to about 20 for that time.

## Blast Radius

From the merge on, every `test-logs`, `qa-log` and hand-run save uses the new loop. A race is retried for up to 240 s and prints one `trying again in <s> s` line per retry. Any other push error, and every refusal before the push, still ends the save at once with the same status and message. A reviewer who runs `archive-review.sh` after `qa-log` archived the review gets exit 0 and the link. Until the merge, the `test-logs` runs that archive this pull request's CI check out `main` (`workflow_run`), so they use `main`'s `save-log.sh`, and `qa-log` runs only on `main`. `qa-scripts` runs this head's tests, against local bare repositories only.

## Verification

All at `7b77fdb`. Evidence: [`pr/102/7b77fdb/build-20261225T103656Z`](https://github.com/KaneNguyen03/poke-life/tree/e7305511048c8b52437efea7e58e464d4d9ae52c/pr/102/7b77fdb/build-20261225T103656Z).
- Red first, `main`'s two scripts against this head's tests. Thirty racers: 5 of 30 end with `could not push after 5 attempts`, 25 commits. Refetch: exit 128. 130 KB refusal: "not a race". Deadline: no deadline line, over its bound. Waits: the same. Pin and bad `QA_LOGS_RACE_MS` tests fail too. "Archived already" gives exit 1 (`already exists in qa-logs with other content`); "another review" gives exit 1 with save-log's message. "Not archived" saves on `main` too, as it should.
- Three wrong versions, each red. A fixed wait (`pause=$window`) gives `same`. Without the deadline: exit 124 at the test's 60 s guard. Folder name alone: exit 0 for review 22.
- Steady: 20 runs of `qa.test.sh`, `nice -n 10`, one at a time, each started at load 6 or less or after 4 min (4.4 to 8.3). Runs 11 to 20 had two busy loops, stopped by pid. 381/381 every run; slowest 1614 s (a plain run behind other agents' work), CI `qa-scripts` 4m35s.
- Nothing loosened: `qa.test.sh` only gains lines, and every existing refusal test passes unchanged (M1, M2, M3, S1, S2, S4, N4, N5, N6, K4, L7 and the rest).
- `guards.test.mjs` 94/94, `plan-scope` (Route: none needed), `pr-title`, `harness-change`, `doc-links.mjs`, `npm run lint`: each exit 0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

