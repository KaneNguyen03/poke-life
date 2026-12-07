### QA fixes for review 6217110668

Three new commits on `f59df52`: `d955764` (S1, N1), `ce1dc2e` (S2) and `dbb3d26` (two bugs in the S1 change, found while testing it). No amend, no force-push. Evidence: https://github.com/KaneNguyen03/poke-life/tree/qa-logs/pr/51/dbb3d26/fix-20261207T165120Z

| Finding | Status | Red at `f59df52` | Green at `dbb3d26` |
| --- | --- | --- | --- |
| S1 a failing link check prints the stub report link | fixed: `ran` replaces tailnet-range addresses, `.ts.net` hosts and the report-server prefix with placeholders, and keeps the rest of each line, so the reader still sees which check failed and the mismatch | gitleaks finds the link in the printed output; `save-log.sh` exits 3 | a stub file failing with the ten refused samples plus a link after an escaped newline prints each case and mismatch; gitleaks finds nothing; `save-log.sh` to the scratch remote keeps it |
| S2 a timed-out signal case leaves its script running | fixed: `cleanup()` SIGKILLs the process group of each script the case started, and each `hanging-*` stub by its recorded pid after checking its command line; `until` and `within` say what they waited for; the signal cases have `{ timeout: 120000 }` | 10 s after the case's `finally`, the script and its `sleep 20` still run | a new case lets a wait time out with logging `uptime`, `docker` and `npm` stubs on `PATH`; no process of the run is left, and nothing calls those after the `finally` |
| N1 the five `ran` call sites | pinned: one check counts exactly five | the review's O8 passes 214/214 | O8 fails it (got 4, want 5) |
| N3 the body | corrected: the red first attempts were `7e94bc6` and `88124d6`, and commits are named by SHA | n/a | n/a |

Each of the review's mutants is still caught on `dbb3d26`, with no process left behind:
- K1, the database armed before the load wait: the load gate fails;
- K2, TERM leaving the suite running: the load gate and both TERM cases fail;
- K3, the database left behind: both TERM cases fail;
- K4, a nap without `child=$!`: the load gate fails;
- D1, destroy before `stop_children`: both TERM cases fail.

Changing `nap 20` to `nap 21` now fails the load gate after 60 s with `timed out after 60000 ms waiting for the load wait's sleep 20, before SIGINT`, and leaves no process.

On a fresh clone of `dbb3d26`, both runs started at a load under 1:
- `node --test scripts/qa/allure.test.mjs`: 36/36;
- `qa.test.sh`: 222/222;
- prettier, gitleaks over `origin/main..HEAD` and the comment grep: all clean.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

