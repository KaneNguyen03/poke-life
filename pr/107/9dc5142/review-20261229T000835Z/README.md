# Independent QA review of PR 107 at 9dc5142688862eb111f0558c5f431b6d3ef52c4d

- `runs.tsv`: every paced run (label, 1-minute load at start, wait, exit, seconds, result, stand-in readings of `racing 1`).
- `runs/`: each run's output; `runs/<label>.clock.logN.rel.txt`: each racing save's readings, relative to its first.
- `mutants.tsv`, `mutants/*.diff`: the wrong changes of `save-log.sh` and what each run printed.
- `probe/`: the scripts that cut the race block (`gen.sh`), paced the runs (`driver.sh`, `runone.sh`), made the wrong changes (`mut.py`) and computed the chance of the 100-reading cap (`chance.mjs`).
- `*-extract.txt`, `*-result-lines.txt`: lines from the CI job logs of run 52220082692 (attempts 1 and 2) and of the head's qa-scripts job.
- `sentences.md`: the body and the comment, claim by claim.
- `Q01-ulimit-4g-gitleaks-panic.txt`: the first run, under `ulimit -v 4194304`; gitleaks panicked at start, so it proves nothing.
Paths are redacted: `<scratch>` is the review's scratch folder, `<tmp>` a test's temporary folder.
