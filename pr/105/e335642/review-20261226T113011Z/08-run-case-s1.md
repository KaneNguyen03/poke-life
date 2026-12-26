# evals/review/run-case.test.mjs, "S1: a signal during the session ..." (not touched by #105)

What it waits for (run-case.test.mjs:205-217): `runCase` is a `spawnSync` of run-case.sh with
`{ timeout: 2000, killSignal: 'SIGTERM' }`. The stub session is a `docker` stand-in that, in mode `slow`,
writes `<mark>.started`, sleeps 4 s, then writes `<mark>`. After spawnSync returns the test waits up to
15 s for `<mark>`, then asserts it exists ("the stub session never ended").

run-case.sh traps TERM (`trap 'exit 143' TERM`, line 25); bash runs the trap after the foreground command.
Before it starts the session it clones the scratch tree, checks out two branches, applies and commits the
patch, expires the reflog, runs `git gc --prune=now`, makes a bare repository and pushes (lines 27-45).
SIGTERM is sent 2,000 ms after the spawn whatever run-case.sh is doing. When that setup takes more than
2 s, the trap ends run-case.sh before the stub starts, so `<mark>` is never written and the wait is futile.

Instrumented copy (one console.log after the wait), whole file run alone, paced:
  probe 1 09:12:53 load 14.31: spawnSync 5455 ms, status 143, started true, ended true  -> 6/6
  probe 2 09:19:09 load 17.50: spawnSync 2141 ms, status 143, started false, ended false -> 5/6, "the stub session never ended"
  probe 3 09:25:13 load 8.96:  spawnSync 6204 ms, status 143, started true, ended true  -> 6/6

A fix could start from: send the signal after `<mark>.started` exists (spawn asynchronously, wait for
`.started`, then kill), instead of at a fixed 2 s; or assert `.started` first so that a session that never
started is told apart from one that never ended.
