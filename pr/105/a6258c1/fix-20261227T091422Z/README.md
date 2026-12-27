# PR #105 at a6258c1: the author's evidence for review 6514116745

Paths of the machine are replaced by `<path>` and `<tmp>`. Long runs used `nice -n 10`, one at a time, each
started at a 1-minute load of 10 or less or after 6 minutes of waiting.

- `runs/`: ten runs of `bash scripts/qa/qa.test.sh` at a6258c1 (`table.md`); runs 1 and 5 failed the
  run-case S1 signal check (N8), each line has a Unix time.
- `checks/archive-checks-at-head.txt`: the archive checks alone at the head (22/22).
- `red/checks-on-e3356420.txt`: the same checks against e3356420's archive-review.sh (15/22).
- `undone/`: M10, M10b, M11 with the new stand-in and M11 with the old one (`versions.py` makes them).
- `real/`: archive-pr.sh of this head on #99, #102, #104 and #98, read only, into a scratch bare
  repository; every saved run log's size in bytes, and the reason for each empty one.
- `probes/gh-and-github.txt`: B1 and S1 reproduced, what the logs endpoint answers, and the gh source lines.
