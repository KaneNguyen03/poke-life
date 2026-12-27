Evidence for PR 106 at c80acb08 (based on main d4007533). runs.tsv: one line per run (phase, n, load at start, gate wait, UTC, seconds, exit, last line, FAIL lines).
old = main's test with tools/... slowed git stand-in (sleep 0.2 s per call); quiet/standin/busy = the new test (instrumented-copy.diff adds timing only); order-*.txt = start mark, signal, end mark, return per run.
mut-* = the new test against mutants/*.diff of run-case.sh (T6: the stub's end-mark line removed from the test); mainmut-M1 = main's test with the TERM trap removed.
qa = bash scripts/qa/qa.test.sh at c80acb08; check-* = guards, gitleaks, npm run lint. busy-block.txt: the one busy block (two loops, nice 10, killed by pid).
