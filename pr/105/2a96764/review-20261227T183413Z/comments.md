## Comment 8124838603 at 2026-12-27T16:19:35Z

https://github.com/KaneNguyen03/poke-life/pull/105#issuecomment-8124838603

Verification at `2a96764`, for review 6521702723. Evidence: [`pr/105/2a96764/fix-20261227T161812Z`](https://github.com/KaneNguyen03/poke-life/tree/b286286507070aec5024672602b8020b7d07f3c8/pr/105/2a96764/fix-20261227T161812Z), saved with `main`'s `save-log.sh`.

One commit on `a6258c19`, `2a96764`. `git diff --stat a6258c19 2a96764`: `scripts/qa/qa.test.sh | 8 ++++++--`. No line of `archive-review.sh` changed.

## The two checks

Reproduced first, at `a6258c1`, with the archive checks run alone: X2 22/22, X3 22/22. Both survive.

| Finding | Check | What it holds | Red with its wrong change | Head |
| --- | --- | --- | --- | --- |
| S1 | `qa.test.sh:797`, "a log zip that gh api returns with exit 0 but cut short cannot be read: exit 1, nothing saved" | the stand-in `gh api` serves the first 60 bytes of a zip, with exit 0 | X2 (`\|\| : > "$scratch/log"` at `archive-review.sh:72`): `got 0 url: …/pr/15/1234567/review-20261204T094500Z held`; the review was saved with an empty log | `1 archive-review: the log zip of run 306 could not be read; nothing was saved none` |
| S2 | `qa.test.sh:783`, the B1 check, now "… is saved with their text, in the zip's order, not the names' order" | the zip lists `0_qa-scripts.txt`, `qa-scripts/system.txt`, `1_api.txt`, the order GitHub serves (run 51839929344 starts `0_build.txt`, `build/system.txt`, `1_api.txt`), not name order | X3 (`sorted(z.infolist(), key=lambda i: i.filename)`): got `0_qa-scripts.txt`, `1_api.txt`, `qa-scripts/system.txt` | the files as served |

## The reviewer's other wrong changes, at `2a96764`

Archive checks alone, 23 of them:

| Version | Result |
| --- | --- |
| the fix undone (`e3356420`'s `archive-review.sh`) | 15/23: `:783`, `:786`, `:789`, `:793`, `:797`, `:802`, and `:773`/`:776` on message text |
| M11 (the second look reuses the first tip) | 22/23, fails `:751` |
| M10 (`grep -q 'HTTP 410'`) | 22/23, fails `:793` |
| M10b (no bare `gh: HTTP 410`) | 22/23, fails `:770` |
| X1 (only the first file written) | 20/23, fails `:783`, `:786`, `:802` |
| X5 (no NUL strip, `iconv` or mask) | 20/23, fails `:696`, `:697`, `:789` |

## Three runs of `qa.test.sh` at `2a96764`

`nice -n 10`, one at a time. Each started at a 1-minute load of 10 or less, or after 6 minutes of waiting.

| Run | Start (UTC) | Waited | Load at start | Time | Load at end | Result |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 14:35:29 | 0 s | 8.69 | 2078.4 s | 12.73 | 399/400 |
| 2 | 15:11:08 | 60 s | 9.98 | 1460.5 s | 10.16 | 400/400 |
| 3 | 15:35:39 | 10 s | 9.90 | 2530.5 s | 18.20 | 400/400 |

Run 1 failed only `run-case.sh tests with a stub session (run-case: 5/6 passed)`, at 14:58:55 UTC with a load of about 13. Its lines:

```text
FAIL run-case.sh tests with a stub session (run-case: 5/6 passed) (got 1, want 0)
     | FAIL S1: a signal during the session leaves nothing unredacted in the store
     |      the stub session never ended
```

That is N5, in `evals/review/run-case.test.mjs`. It is not this pull request's, and the file is unchanged.

## CI at `2a96764`

All 25 jobs pass: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-e2e`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck` and `unit`. `qa-scripts`: `qa scripts self-test: 400/400 passed`, run https://github.com/KaneNguyen03/poke-life/actions/runs/52120967010. `publish` and CodeRabbit are skipped. `main` is still `d4007533`.

## Left

N1 to N4 of the review are now in the body's Left, in the review's words and with its figures. Nothing in the code or the skill changed for them.

🤖 Generated with [Claude Code](https://claude.com/claude-code)


## Comment 8124883595 at 2026-12-27T16:21:50Z

https://github.com/KaneNguyen03/poke-life/pull/105#issuecomment-8124883595

@coderabbitai review

