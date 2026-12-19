# #60's three review conditions, checked on main at 78022da

The brief for this harness task asked for a pull request to close S1, S2 and S3 of #60's third review
(https://github.com/KaneNguyen03/poke-life/pull/60#pullrequestreview-6382806084, at 4667e98). #63
(505f810, merged 17 Dec 2026) already closed all three, so no pull request was opened. These logs show
that the bar holds on main at 78022da. Every fake token was made at run time, and every save while
testing went to a throwaway bare repository. Machine paths and ports are masked.

## S1: hooks from the caller's environment (`s1-repro.txt`, `tools/s1-repro.sh`)

The review's two routes come from its `probes3b.py`. Each sets `core.hooksPath` through
`GIT_CONFIG_COUNT`/`KEY`/`VALUE` and runs against a fresh bare remote seeded with one clean save.

| Route | save-log.sh at 4667e98 | save-log.sh on main (78022da) |
| --- | --- | --- |
| `pre-push` hook pushes its own commit (fake token in `leak.txt`, `--no-verify`) | exit 0 `saved:`, hook ran, `leak.txt` on qa-logs, 1 object with the token | exit 0 `saved:`, hook never ran, 0 |
| `post-commit` hook hides a commit behind a `git replace` ref | exit 0 `saved:`, hook ran, `leak.txt` on qa-logs, 1 | exit 0 `saved:`, hook never ran, 0 |

## Mutants (`runs/`, `tools/runs.sh`, `tools/mutate.py`): each run is one whole `qa.test.sh` on 78022da

| Run | What changes | Result | Red check |
| --- | --- | --- | --- |
| control-1, 2, 3 | nothing | 349/349, exit 0 (477, 404, 452 s) | none |
| Q4 | identity comparison removed from `differs()` | 348/349 | S2 a commit whose author is not the scanned identity is refused |
| Q6 | `for _ in range(1000)` becomes `while True` | 348/349 | S3 a fixture search that can never succeed stops at its bound |
| Q7 | the given token is compressed instead of a fresh one per try | 348/349 | S3 the fixture never depends on the token it is given |
| Q8 | `timeout "$fx_limit"` removed from `fx` | 348/349 | S3 a fixture build that hangs is stopped at fx's time limit |
| S1-out | save-log.sh at 4667e98 (the whole fix taken out) | 329/349 | among 20: both S1 checks for the review's routes (pre-push `1 1`, post-commit `0 1`) |

Each run waited for a 1-minute load of 6 or less (its start load is in `runs/summary.txt`).

## Gates on 78022da (`gates/`)

`npm run lint` exit 0, `guards.test.mjs` 90/90 exit 0, `doc-links.test.mjs` 15/15 exit 0, and
`doc-links.mjs --list` exit 0 (38 files, 224 relative links). The scope and title guards judge a pull
request, and there is none. CI on 78022da is all green, including qa-scripts run 50506224887 at 349/349:
https://github.com/KaneNguyen03/poke-life/actions/runs/50506224887

## Not checked here

macOS and git versions other than 2.43.0. On this host, `qa.test.sh:974` cannot make `$t/nogl`, because
`:129` left a file at that path, and `:976` still passes. CI's log shows no such message. That is
outside this task.
