# PR #63 fix round for review 6386096616, head c49d92f

- `repro-376191e.txt`, `repro-head.txt`: K4 (the push lands, then the remote path vanishes; the same save again; other content to that folder), an exported shell function named `env`, and a folder whose `.gitignore` is `*`, on 376191e's save-log.sh and on this head (`tools/repro.sh`).
- `red-376191e-s1.txt`: the new S1 checks (K4, L7, and the same files into a folder that holds them) in a short harness of the suite, run against 376191e's save-log.sh (`tools/short.sh` builds the harness).
- `n3-red-green.txt`: the N3 check on this head and on 376191e's save-log.sh.
- `runs/qa-1.txt` to `qa-3.txt`: the whole of `scripts/qa/qa.test.sh` three times on a clean clone; `runs/summary.txt` has totals, times and loads. `runs/M11.txt`, `M15.txt`, `M16.txt`: the review's mutants, a whole run each (`tools/runs.sh`).
- `gates/`: lint, typecheck, unit tests, the guards' self-test, doc links, plan-scope, pr-title, harness-change, gitleaks over the commits (`tools/gates.sh`).

Paths, ports and the host name are masked; every fake token was made at run time and is masked in printouts.
