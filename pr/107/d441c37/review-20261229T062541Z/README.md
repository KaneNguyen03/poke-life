# Independent QA review (confirmation) of PR 107 at d441c37d56e61dae883adae736b487ceb13ca1c6

- `runs.tsv`: every paced run (label, 1-minute load at start, wait, exit, seconds, result, readings of `racing 1`, tries).
- `runs/`: each run's output and each racing save's stand-in readings, relative to its first.
- `mutants/*.diff`, `mutants.txt`: the wrong changes of the merged `save-log.sh` and the values each printed.
- `save-log-108.diff`: `save-log.sh` from 9dc51426 to the head (pull request 108's change).
- `*-result-lines.txt`: the result lines of `qa-scripts` at the head (run 52416177199) and on main at 007f4852 (run 52402840024).
- `static.txt`, `ci-checks.txt`, `n2-expected.txt`: merge, guards, secrets, comments; CI; the expected sum of the 98 waits.
Paths are redacted: `<scratch>` is the review's scratch folder, `<tmp>` a test's temporary folder.
