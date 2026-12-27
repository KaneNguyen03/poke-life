# PR #105 at 2a96764: the author's evidence for review 6521702723 (S1, S2)

Paths of the machine are replaced by `<path>` and `<tmp>`. Long runs used `nice -n 10`, one at a time, each
started at a 1-minute load of 10 or less or after 6 minutes of waiting.

- `wrong/before-at-a6258c1.log`: X2 and X3 at a6258c1, both 22/22 (they survive).
- `wrong/after-at-2a96764.log`: at 2a96764, X2, X3, the fix undone (U1), M11, M10, M10b, X1 and X5, each
  failing at least one check; `versions.py` makes each version, one `<name>.txt` per run.
- `checks/archive-checks-at-head.txt`: the archive checks alone at the head, 23/23.
- `runs/`: three runs of `bash scripts/qa/qa.test.sh` at 2a96764; run 1 failed only the run-case S1 signal check (N5).
