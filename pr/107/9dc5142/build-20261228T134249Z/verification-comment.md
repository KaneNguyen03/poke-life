Verification at `9dc51426`. Every run below ran one at a time under `nice -n 10`, and started at a 1-minute load of 10 or less, or after 6 minutes of waiting. The load given is the one at each run's start. Every run used `save-log.sh` as on `main`, byte for byte, except the wrong changes. Race checks were cut out of `qa.test.sh` as lines 1-16 (with `here`/`repo` from the environment), `save()`, the `logs` line, then from `git init … racing.git` to the `QA_LOGS_RACE_MS` check: 10 checks. The single-check runs take the racing remote, its hook, `racing 1` and line 206: 3 checks.

**Which condition failed on `main`.** Attempt 1 of run 52220082692 printed `got 1 0 1 1`. In order, the values are the message, `after - before >= 4000`, `after - first try < 7000`, and tries `> 2`. The second read 0. The log puts 4.52 s between `03:54:03.056` (the line before `before`) and `03:54:07.580` (the line before `after`). The green re-run, on Azure, took 4.53 s.

**The old check, slowed** (`main`'s line 206):
- Under a stand-in `git` first on `PATH` that waits 0.1 s before each call: 4 of 5 fail, each `1 1 1 0` with 2 tries (load 21.1, 37.9, 55.6, 28.9). The fifth passed with 3 tries (load 20.6). `after - before` was 10.7 to 26.5 s; `after - first try` was 3.4 to 4.8 s.
- `main`'s whole race block under the same stand-in (load 11.8): line 206 `1 1 1 0`, and "the window starts at 0.1 s…" got `0.100 0.200 0.400 0.400 0`, because `racing 1` drew one wait only. 8/10.
- Under the two busy loops (load 25.9): 1 run fitted in the block after the new ones, and it passed with 3 tries.
- 5 of 7 slowed runs failed, each on the try count. None read 0 in the second value: slowing the runner never broke "not sooner".

**The new check.** "Record" is what the stand-in `date` wrote down for `racing 1`.
- 20 quiet runs of the race block: 20 of 20 pass, 10/10 each (load 2.9 to 15.4). In every run, each of the three racing saves stopped at its own reading +4001 ms. `racing 1` made 20 to 28 readings.
- 10 runs slowed by the 0.1 s `git` stand-in (load 24.6, 20.5, 29.3, 17.5, 18.0, 15.7, 18.3, 13.4, 17.1, 14.3): 10 of 10 pass, 71 to 100 s each. Each stopped at +4001, with the reading before at +3714 to +3993, after 20 to 27 tries.
- 10 runs under two busy loops of mine (`nice -n 10`, 13:30:48 to 13:40:23 UTC, the one block, stopped by their pids; load 17.6, 30.4, 25.7, 22.2, 20.9, 20.2, 20.1, 21.8, 20.1, 25.2): 10 of 10 pass, 30 to 97 s each. Each stopped at +4001, with the reading before at +3766 to +3993, after 19 to 29 tries.
- The whole race block under the 0.1 s `git` stand-in (load 16.1): 10/10, neighbours included.

**Wrong changes, one at a time, in a scratch copy of `save-log.sh`** (race block; line 206's values):
- Deadline removed (lines 226-229): `0 1 1 1`. The save dies at its first wait past the deadline, `sleep 0.-01`, which GNU `sleep` also refuses ("invalid time interval"). With the cap on the last wait removed too, so that it never gives up: `0 1 0 1`, ended by the stand-in's 101st reading (333 s at load 14.9).
- Deadline halved: `1 0 1 1`. Doubled: `1 1 0 1`.
- Deadline ignored after the first retry (`&& [ "$attempt" = 2 ]`): `0 1 1 1`. Counted again at each try: `0 1 0 1`, at 100 readings.
- One try only: `1 0 1 0`. Two tries only: `1 0 1 0`.
- Message removed, its count wrong (`$attempt` for `$lost`), its words changed: `0 1 1 1` each.
- Gives up 1 s late (`-le -1000`): `0 1 1 1`.
- Survives: the cap on the last wait removed (stopped at +4039).
- Passes, as it should: `-lt 0` for `-le 0`.

**Time read or waits made another way** (each run bounded by my own `timeout -k 5 600`):
- Time from `$EPOCHREALTIME`: `1 0 0 1`, no readings. The same with one try only: `1 0 0 0`. The same, counted again at each try: `0 0 0 1`, ended when the remote refused its 301st try (300 recorded).
- Waits through `/usr/bin/sleep`: `0 0 1 1`, ended at 100 readings. The same with the deadline removed: `0 0 1 1`.
- Both, never giving up: `0 0 0 1`, ended in 176 s of its 600 s bound. With no readings and real waits, the remote's try limit is the only bound left to end it.

**Nothing else moved.** The PR's `qa-scripts` ([run 52238078977](https://github.com/KaneNguyen03/poke-life/actions/runs/52238078977)) printed 401 lines identical to the green re-run on `main` (attempt 2 of run 52220082692). That is 400/400.

**Three whole runs at this head**, one at a time: 400/400 in 2,746 s (load 22.7), 1,971 s (16.6) and 2,164 s (16.7). Each run's 401 lines match `main`'s CI.

**Guards and lint** (exit codes): `pr-title.mjs` 0, `plan-scope.mjs` 0 ("Route: none needed"), `harness-change.mjs` 0, `guards.test.mjs` 0 (94/94), `no-exists-only-tests.mjs` 0, `gitleaks git` over `origin/main..HEAD` 0, `npm run lint` 0 (load 13.2).

**CI at `9dc51426`**, 25 pass:
- [52238078977](https://github.com/KaneNguyen03/poke-life/actions/runs/52238078977): qa-scripts.
- [52238078996](https://github.com/KaneNguyen03/poke-life/actions/runs/52238078996): pr-title, plan-scope, secret-scan, harness-change, guards-selftest.
- [52238079085](https://github.com/KaneNguyen03/poke-life/actions/runs/52238079085): lint, typecheck, unit, api, build, e2e, audit, migrate-diff.
- [52238079087](https://github.com/KaneNguyen03/poke-life/actions/runs/52238079087): planted-defects, -db, -e2e, -v1, planted-runner-selftest, review-scorer-selftest.
- [52238079024](https://github.com/KaneNguyen03/poke-life/actions/runs/52238079024): deploy-script, image.
- [52238078975](https://github.com/KaneNguyen03/poke-life/actions/runs/52238078975): defect-register. [52238079037](https://github.com/KaneNguyen03/poke-life/actions/runs/52238079037): agent-guard. [52238079043](https://github.com/KaneNguyen03/poke-life/actions/runs/52238079043): docs-links.
- Skipping: publish, CodeRabbit.
