# QA review of #105 at e33564202c36f9f32a1a628282c2a1fc6c442d44: evidence

Scratch clone of the head (a fast-forward of main d4007533). Scratch paths are written `<scratch>`.
URLs of the form `https://github.com/o/r/tree/<sha>/...` and the item-4 `url:` lines name commits of scratch
bare repositories, not of GitHub.

| File | Item |
| --- | --- |
| 01-scope.txt | 1: diff, merge-tree, plan-scope, pr-title, harness-change, doc-links, guards self-test |
| 02-races.txt | 2: 40 + 40 pairs of archive-review.sh racing, 16 pairs of archive-pr.sh, pair 1106 in full |
| 02c-exit-statuses.txt | 2: every exit archive-review.sh can end with, directly and through archive-pr.sh |
| 02d-tee-fails.txt | 2/6: a failing tee with save-log.sh exit 3 (CodeRabbit's inline comment) |
| 03-gh-logs.md | 3: gh on the runner (2.107.0) and on the host (2.45.0), the 410, the job-level zip, cancelled jobs |
| 03b-run-list-and-log-reads.txt | 3: 21 probes of the run list and the log read |
| 04-compare.txt | 4: #99, #102, #104 built by the head into a scratch repository, against the real qa-logs; totals |
| 05-06-job-and-error-lines.md | 5 and 6 |
| 07-mutants.txt, mutants/ | 7: focused runner, the author's eight and three of mine, outputs |
| 08-run-case-s1.md, steady/ | 8: ten whole runs, and the run-case S1 signal case |
| 09-sentences.md | 9 |
| 10-hygiene.txt | 10 |
| probes/ | the harness, stub gh, save-log stand-in, gh wrapper and probe scripts, item-4 outputs and gh call lists |
