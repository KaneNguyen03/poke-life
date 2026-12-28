# Evidence for #108 at 952611d: the answer to review 6531603075

- mutants.log, mutants/: the rebuild's block of checks against the head and against scratch
  copies of scripts/qa with the review's wrong changes m03, m04, m05, m07 and m11; "new" is the
  block at 952611d (43 checks), "old" the block at 72fdc1d9 (38 checks), where each wrong change
  survives.
- block-runs.log, block-runs/: the block alone, 20 times at 952611d, one at a time, each behind the
  load gate (1-minute load of 10 or less, or 6 minutes of waiting).
- whole-run-1.log, whole-run-2.log: scripts/qa/qa.test.sh twice at 952611d, paced the same way.
- ci-qa-scripts-lines-72fdc1d9-vs-952611d.diff: the qa-scripts job's check lines at 72fdc1d9
  (run 52280948246) against 952611d (run 52318844014): only the five new lines differ.
- The `Killed` lines in the outputs come from the case that kills a rebuild half-way on purpose.
