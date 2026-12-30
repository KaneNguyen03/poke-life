# Logs of the author's verification of #113 at eed2fa28

- `driver.sh`, `driver-results.tsv`, `compare.py`, `compare.txt`: main against this head, 676 cases. `driver-first.sh` ran the first 367 of them, each reading its big log itself; its "missing" tee was in fact a file that is not executable, and those rows are named so here. `driver.sh` ran the rest and the truly missing tee.
- `mutants.py`, `mutants.txt`: 27 wrong changes, the checks that fail for each. Gate on the load once per nine; the load is written for each.
- `cut.py`: how the changed and new checks were cut out of `qa.test.sh`. `repeat.txt`: ten runs of the cut. `red-main.txt`: the cut with main's script.
- `cost.txt`, `cost-bytes.txt`: time marks and bytes held, sampled about every 0.4 s.
- `real-answers.txt`: one review archived by both scripts from GitHub's real answers.
- `checks-main-ci.txt`, `checks-head-ci.txt`: check lines of CI's qa-scripts for #111's last head and for this one.
- `whole1.txt`, `whole2.txt`, `whole.txt`: the whole self-test here.
