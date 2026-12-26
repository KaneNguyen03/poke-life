# PR #105 at e335642: the author's evidence

Paths of the machine are replaced by `<path>` and `<tmp>`. Every long run used `nice -n 10`, one at a time,
and started when the 1-minute load was 10 or less, or after 6 minutes of waiting.

- `runs/`: 12 runs of `bash scripts/qa/qa.test.sh`, each line with a Unix time. Runs 5 and 8 failed one check of
  `evals/review/run-case.test.mjs` ("the stub session never ended"); `run-case-alone-*.txt` are that file alone.
- `checks/new-checks-at-head.txt`: the 11 new checks alone at the head. `red/new-checks-on-main.txt`: the same
  against main's archive-pr.sh and archive-review.sh.
- `undone/`: each new check undone alone (`versions.py` makes each version), and what failed.
- `real/`: archive-pr.sh of this head on #98, #100, #101 of the real repository, read only, saves into a
  scratch bare repository: `archive-pr-plain.txt`, and `archive-pr-forced.txt` with the tree and contents
  reads refused so every review is built; `run-log-counts.txt` compares the folders with qa-logs.
- `probes/gh-expired-log.txt`: how gh reports an expired log, and the 1,000-run cap.
