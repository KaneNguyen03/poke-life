# PR #63 build evidence, head 376191e

- `probes-main.txt`, `probes-head.txt`: the review's two probes, my GIT_EXEC_PATH route and N1 the other way round, each against a fresh throwaway bare remote, on main's save-log.sh (6b7598c) and on this head (`tools/probe.sh`).
- `red-main-new-checks.txt`: the new save-log checks run against main's save-log.sh.
- `runs/qa-1.txt` to `qa-5.txt`: the whole of `scripts/qa/qa.test.sh` five times on a clean clone; `runs/summary.txt` has totals, times and loads. `runs/Q4.txt`, `Q6.txt`, `Q7.txt`, `Q8.txt`: the review's mutants, a whole run each (`tools/runs.sh`).
- `verify.txt`: saves over HTTPS (git http-backend on loopback, self-signed certificate) and to a local remote, with and without caller configuration; five rounds of two saves at once; the gh credential through the script's environment (`tools/verify.sh`).
- `qa-logs-tree.txt`: the whole of qa-logs at b0ba2942, read-only, saved with this head's script to a throwaway remote (`tools/tree.sh`).
- `gates/`: lint, typecheck, unit tests, guard self-tests, doc links, plan-scope, pr-title, harness-change, gitleaks over the commits.

Paths, ports and the host name are masked; every fake token was made at run time and is masked in printouts.
