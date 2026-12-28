# Build evidence for #108 at bb64272

Scratch rebuild of every review folder of qa-logs that held an empty run log, into a scratch copy
of qa-logs (never the real branch), with scripts/qa/rebuild-run-logs.sh at this head. The `url:`
and `commit:` lines in the rebuild log name commits of that scratch copy, which are not on GitHub.

- scratch-rebuild.log: every batch: load, disk, each folder's runs, save-log.sh's lines, summary.
  The first batch was killed at 60 s on purpose; the driver was stopped once in batch 2 and resumed
  at two folders a batch.
- second-full-pass.log: `--all` over the rebuilt scratch copy: nothing saved.
- diff-check.txt: the scratch copy against a clone of the real qa-logs taken before the run.
- folders.md: per folder, runs filled and bytes, never had a log, expired, failed.
- records/: the 123 records the rebuild wrote beside the folders (the folder path, / as _).
- sample-ten-runs.txt: ten filled logs against main's archive-review.sh fetch and against
  actions/jobs/<id>/logs.
- mask-probe.txt, scan-demo.txt: the masks and the secret scan on real logs.
- mutants.md, check-mutants.md, mutants.log, focused-runs.log: each new check red under its
  wrong change.
- full-runs.log: the three whole runs of qa.test.sh at the head (and the one cut by a session end).
- ci-checks-bb64272.txt, ci-qa-scripts-bb64272.txt: CI on the head.
