## Why

- On 24 December, attempt 1 of `test-logs` run 51627924348 on `main` failed with `save-log: could not push after 5 attempts`. Its logs were fine: every loser waited the same `attempt * 2` s, collided again, and gave up after about 30 s.
- `archive-review.sh` ended with exit 1 when `qa-log.yml` had archived the review first: save-log rightly refused the folder, but the reviewer read that as a failure.

## What changed

- `scripts/qa/save-log.sh`: a push that loses a race waits a random time, drawn from a window of 2 s that doubles up to 8 s, and tries again on the new tip until **240 s** after the first try. Each wait prints `trying again in <s> s (window <w> s)`. After 240 s it exits 1 with `could not push in 240 s (pushes lost to a race: <n>; retries that could not fetch qa-logs: <m>)`. A retry whose fetch fails waits and tries again; on `main` it died with exit 128. The race check reads git's error from a here-string: under `pipefail`, `printf | grep -q` (also on `main`) took a long `fetch first` error for "not a race". `QA_LOGS_RACE_MS` (three whole numbers, checked) lets the self-test shorten the times.
- `scripts/qa/archive-review.sh`: once it knows the folder, it reads `review.md` there at the tip of `qa-logs`. First line `# Review <id> on #<n>` for this review: one `url: <permanent link> (review <id> on #<n> is archived already)` line, nothing pushed, exit 0. Another review there: exit 1. Otherwise it saves, as before.
- `docs/quality/README.md`: the post-push fetch's own waits; an exit-1 row that names every check that ends `save-log.sh` with 1; what `archive-review.sh` answers.

## Scope

`scripts/qa/save-log.sh`, `scripts/qa/archive-review.sh`, `scripts/qa/qa.test.sh`, `docs/quality/README.md`. Harness only; no workflow file.

## Tradeoffs

- **The 240 s are per save, and two jobs make several.** `test-logs` (10 min) makes up to four, the run's and one per planted tier, and stops at the first that fails: a remote that refuses every push as a race ends it after one save, in about 4 min. `qa-log` (15 min) makes one per review not yet kept, then `qa-log.md` and the trend page, and goes on after a failed review save. Against a remote that refuses every push as a race, three such reviews and `qa-log.md` take more than 960 s, and the job runs into its limit; `main`'s saves end in about 2 min. This pull request adds no budget shared across saves.
- What such a `qa-log` run leaves unsaved, the next merge's run saves: it archives every review not yet kept and rebuilds both pages. That is not true of `test-logs`: what a failed archive did not save stays out of `qa-logs` (the whole attempt when the run's own save failed, a planted tier's scored results when a later save failed) until its `test-logs` run is re-run or `archive-ci-run.sh` is run by hand.
- The `url:` prefix keeps `archive-pr.sh` working: it treats exit 0 as `saved` and greps `^(saved|url):` under `set -e`. A review archived by hand between its tree listing and its call is counted as saved, not as kept already.
- A remote that hangs without answering is not bounded, as before. The thirty-racer test lifts a two-core machine's load to between 22 and 32 for under 80 s.

## Blast Radius

From the merge on, every `test-logs`, `qa-log` and hand-run save uses the new loop: a race is retried for up to 240 s per save, with one `trying again` line per retry. Any other push error, and every refusal before the push, still ends the save at once with the same status and message. A reviewer who runs `archive-review.sh` after `qa-log` archived the review gets exit 0 and the link, except when GitHub cannot be asked (a 404 on the tip, a 500, a rate limit): it then falls back to the old path, and can end with exit 1 ("already exists with other content"), having overwritten nothing. Until the merge, the `test-logs` runs that archive this pull request's CI check out `main`, and `qa-log` runs only on `main`.

## Verification

At `ac5e382`; the review round's red runs and checks are in the verification comment.
- Closing round at `d18b570`, wording only: [verification comment](https://github.com/KaneNguyen03/poke-life/pull/102#issuecomment-8070333049).
- Confirmation round at `bbad8f5`, one README sentence: [verification comment](https://github.com/KaneNguyen03/poke-life/pull/102#issuecomment-8071008198).
- `bash scripts/qa/qa.test.sh`, two runs, `nice -n 10`, one at a time: 383/383 in 566.9 s and 587.5 s (start load 6.68 and 5.44; peak 26.8 and 22.4). The thirty-racer test took 55 s and 43 s inside them.
- Thirty-racer test alone, three runs: 56.9, 42.2 and 77.3 s, each 3/3 (start load 6.74, 6.73, 6.57; peak 24.0, 22.7, 31.5).
- Red: the window check against the window that never doubles (K2) got `0.100 0.100 0.100 0.100 0`; the fetch-failure check against `224ef893`'s script got `1 0 1`, whose last line was `(17 attempts, each lost to another push)` after 1 push and 16 failed fetches.
- Earlier, at `7b77fdb`: red first on `main`, three wrong versions red, 20 runs 381/381 ([evidence](https://github.com/KaneNguyen03/poke-life/tree/e7305511048c8b52437efea7e58e464d4d9ae52c/pr/102/7b77fdb/build-20261225T103656Z)).
- `guards.test.mjs`, `plan-scope`, `pr-title`, `harness-change`, `doc-links.mjs`, `npm run lint`: each exit 0. CI: 25 jobs pass, `publish` and CodeRabbit skipped; `qa-scripts` 383/383 in 4m53s.

🤖 Generated with [Claude Code](https://claude.com/claude-code)



