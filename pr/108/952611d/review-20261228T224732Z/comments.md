## Comment 8161644557 at 2026-12-28T19:23:21Z

https://github.com/KaneNguyen03/poke-life/pull/108#issuecomment-8161644557

Verification of 952611d (the answer to review 6531603075). Logs: https://github.com/KaneNguyen03/poke-life/tree/4a37abbf40afec7d482920f34f5310a1c69b4787/pr/108/952611d/fix-20261228T192141Z

Changed since 72fdc1d9 (`git diff --stat 72fdc1d9..952611d`): `docs/quality/README.md` (25 lines) and `scripts/qa/qa.test.sh` (20 lines added), nothing else. No script under `scripts/qa/` but `qa.test.sh` changed.

### The findings

| Finding | What I did | Commit |
| --- | --- | --- |
| S1, a run on another `head_sha` | case `rebuild S1: a run GitHub lists on another commit is never asked for its log …`: run 112 listed on `2222222` is not asked, stays 0 bytes, the record says `failed: the run is completed on 2222222`, and the folder's run 111 is filled | 952611d |
| S1, a run not `completed` | case `rebuild S1: a run that is not completed is never asked for its log …`: run 113 `in_progress` is not asked, stays 0 bytes, the record says `failed: the run is in_progress on 1111111` | 952611d |
| S1, `total_count` 101 | case `rebuild S1: a commit with more than 100 runs (total_count 101) fails its folder after one list …`: no log asked, the folder unchanged, no record beside it | 952611d |
| N1, a run log that is a link | case `fill N1: a run log that is a link, even to an empty file, is never filled: exit 1, nothing pushed` | 952611d |
| N1, a plain 403 | case `rebuild N1: a 403 that names no rate limit fails its run at once: one request, no wait, no retry, and the record says why` | 952611d |
| N2 | "An empty run log saved since `f57034a8` …". Reproduced first: `pr/105/e335642/review-20261226T113119Z` was saved at 11:33 on 26 Dec, after that review, with 10 empty logs | 952611d |
| N3 | the docs' command is now `git ls-tree -r --name-only qa-logs \| grep -E '^pr/[0-9]+/[0-9a-f]{7}/review-[0-9TZ]+\.rebuild-'`. Reproduced first on `qa-logs` at 773ce611: the old pattern lists 123 files, all under my evidence's `records/`; the new one lists 0 | 952611d |
| N4 | the body: "1.5 to 3 h: my scratch pass took 94 min, and 123 saves at the review's 75 to 125 s each take up to 3 h. About 900 requests: one `--all` asks about 124 lists, 729 logs and 44 allowance reads (my 990 counted 63 invocations, each reading the allowance at its start and end)" | body |
| N6, N7, N8, N9, N10 (the three limits) | one line each in `docs/quality/README.md`, under "Its limits", where a reader of a rebuilt folder looks: a kill leaves its temporary folder; the re-run folder makes every `--all` exit 1; a token value in a log leaves the whole folder unsaved and asked again; `--all` also records skipped runs of folders saved since #105; two rebuilds at once are not safe; more than 100 runs on a commit fails its folder; it reads the named repository while `save-log.sh` pushes to the checkout's `origin`. The body's Tradeoffs points there | 952611d |

### Each new case, red with its wrong change (the reviewer's m03, m04, m05, m07, m11)

Each wrong change was made in a scratch copy of `scripts/qa/`, and the rebuild's block of checks ran against it. Before the new cases, each survives the block: 38/38 for every one of the five, reproduced at 72fdc1d9's `qa.test.sh`. With them:

| Wrong change | Block | The failing line |
| --- | ---: | --- |
| m03, no `head_sha` check | 42/43 | `FAIL rebuild S1: a run GitHub lists on another commit … (got 1 1 33 0 log of run 111, want 1 0 0 1 log of run 111)`: run 112 asked once and filled with 33 bytes, no record line |
| m04, no `completed` check | 42/43 | `FAIL rebuild S1: a run that is not completed … (got 1 33 0, want 0 0 1)` |
| m05, `.total_count <= 1000` | 42/43 | `FAIL rebuild S1: a commit with more than 100 runs (total_count 101) … (got 1 33 1 0, want 0 0 0 1)`: asked, filled, a record added |
| m07, a fill accepts a link | 42/43 | `FAIL fill N1: a run log that is a link … (got 3 <tip> 0, want 1 <tip> 1)`: the pre-push check stops it with exit 3, not the fill's own refusal |
| m11, any 403 a rate limit | 39/43 | `FAIL rebuild N1: a 403 that names no rate limit … (got 2 1 0 0, want 1 0 0 1)`: a 60 s wait and a second request; the stop that follows leaves the folder unsaved, so the three S1 cases fail too |

No new case rests on a clock: none reads a time, and the stand-in `sleep` records its argument. The one date in them is a fixed `run_started_at` on attempt 1, which the script compares only for a later attempt.

### The block, 20 times at 952611d

One run at a time, `nice -n 10`, each started at a 1-minute load of 10 or less or after 6 minutes of waiting. All 20: 43/43, 115 to 336 s, load at start 10.00 to 22.17.

| Run | Start (UTC) | Load at start | Waited | Time | Result |
| ---: | --- | ---: | ---: | ---: | --- |
| 1 | 15:08:17 | 16.24 | 361 s | 194 s | 43/43 |
| 2 | 15:17:32 | 16.52 | 361 s | 197 s | 43/43 |
| 3 | 15:26:50 | 15.82 | 361 s | 191 s | 43/43 |
| 4 | 15:36:02 | 20.94 | 361 s | 213 s | 43/43 |
| 5 | 15:45:36 | 17.87 | 361 s | 165 s | 43/43 |
| 6 | 15:54:22 | 15.46 | 361 s | 164 s | 43/43 |
| 7 | 16:03:07 | 11.69 | 361 s | 135 s | 43/43 |
| 8 | 16:11:22 | 16.24 | 361 s | 168 s | 43/43 |
| 9 | 16:20:11 | 15.89 | 361 s | 137 s | 43/43 |
| 10 | 16:28:30 | 21.73 | 361 s | 312 s | 43/43 |
| 11 | 16:39:44 | 16.36 | 362 s | 235 s | 43/43 |
| 12 | 16:49:45 | 16.38 | 366 s | 224 s | 43/43 |
| 13 | 16:59:30 | 16.05 | 361 s | 180 s | 43/43 |
| 14 | 17:08:32 | 22.17 | 362 s | 183 s | 43/43 |
| 15 | 17:17:35 | 13.19 | 360 s | 336 s | 43/43 |
| 16 | 17:29:12 | 18.59 | 361 s | 217 s | 43/43 |
| 17 | 17:38:50 | 14.35 | 361 s | 117 s | 43/43 |
| 18 | 17:46:48 | 12.57 | 361 s | 135 s | 43/43 |
| 19 | 17:51:03 | 10.00 | 120 s | 163 s | 43/43 |
| 20 | 17:59:46 | 13.81 | 360 s | 115 s | 43/43 |

### `qa.test.sh`, twice at 952611d

| Run | Start (UTC) | Load at start | Time | Result |
| ---: | --- | ---: | ---: | --- |
| 1 | 18:06:42 | 9.98 | 2,018 s | 443/443 |
| 2 | 18:41:50 | 9.85 | 1,736 s | 443/443 |

No check failed in either, the 4 s deadline and race-window checks included.

Every other check prints the same line as at 72fdc1d9: the `qa-scripts` job logs of 72fdc1d9 (run 52280948246, 438 lines) and 952611d (run 52318844014, 443 lines) differ only by the five new lines. 438 → 443.

### Guards, CI, CodeRabbit

- `guards.test.mjs` 94/94, exit 0; `plan-scope.mjs` `Route: none needed`, exit 0; `pr-title.mjs` exit 0; `npm run lint` exit 0; `doc-links.mjs --list` exit 0 (40 files, 243 links); `doc-links.test.mjs` 15/15, exit 0.
- CI on 952611d, all green: CI (52318844184), docs (52318844273), pr-guards (52318844004), agent-guard (52318843990), qa-scripts (52318844014, 443/443), planted-defects (52318844213), defect-register (52318844254), Release (52318843992); publish and CodeRabbit skipping.
- One reply on each of CodeRabbit's two threads: line 81 (left as a nit, with why) and line 229 (named as a limit).


## Comment 8161737529 at 2026-12-28T19:26:56Z

https://github.com/KaneNguyen03/poke-life/pull/108#issuecomment-8161737529

@coderabbitai review

