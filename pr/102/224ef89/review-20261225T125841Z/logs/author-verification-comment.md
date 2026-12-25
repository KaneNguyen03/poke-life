Verification at `7b77fdb`. Evidence: [`pr/102/7b77fdb/build-20261225T103656Z`](https://github.com/KaneNguyen03/poke-life/tree/e7305511048c8b52437efea7e58e464d4d9ae52c/pr/102/7b77fdb/build-20261225T103656Z) (saved with `main`'s `save-log.sh`).

- CI at this head: all 25 jobs pass. These are `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-e2e`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck` and `unit`. `publish` is skipped by its workflow, and CodeRabbit shows "skipping".
- The `test-logs` runs that archived this head's CI (8, all success) ran on `main` at `78c379b`, so they used `main`'s `save-log.sh`. Two of them lost one race and landed on the retry. `qa-log` runs only on `main`, so no run of it belongs to this pull request.
- Steady: 20 local runs of `qa.test.sh`, 381/381 each, the last 10 under two busy loops. The slowest run took 1614 s. The thirty-racer test took 36 to 83 s inside the suite and 42 s alone.
- Two fixes beyond the brief, both found by the thirty-racer test, each with a test that is red on `main`:
  - A retry whose shallow fetch failed (`couldn't find remote ref qa-logs` while the ref moves) died at `checkout --orphan` with exit 128.
  - The race check `printf '%s' "$err" | grep -q`, run under `pipefail`, read a `fetch first` error as "not a race" when grep exited first. That happened to 2 of 30 racers in one local run, at load 4.8.
- `main` has moved to `0a62b9f` (#101 and the ops fixes). Nothing there touches these four files, and the branch merges cleanly. It is not updated here.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

