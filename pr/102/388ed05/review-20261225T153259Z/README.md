# QA re-review of #102 at 388ed050e457c8b845765e04c5241ee4759b7fc7: logs

Host paths are written `<scratch>`, `<tmp>` and `<home>`. Every race ran against local bare repositories.

- `logs/01-moved.txt`: what moved since 224ef893, the six commits, the merge commit and its files, merge-tree.
- `logs/02-refusals-{224ef89,head}/`, `02-refusals-diff.txt`: 33 refusal cases with 224ef893's and the head's save-log.sh (empty diff).
- `logs/03-focus-head-try.txt`: the 16 new and changed checks alone at the head.
- `logs/04-mutants.txt`, `04-mutant-*.txt`: K2, three wrong windows, a wider draw, the old last line, two miscounts.
- `logs/05-counts-head/`, `05-counts-head-real/`: the last line's counts against the stand-in's (every push lost, one lost then failed fetches, mixed; real numbers).
- `logs/06-ci.txt`: check runs of 388ed050, qa-scripts' job and log lines, gitleaks over the branch.
- `logs/07-runs/`: the paced runs: 10 focused (5 under busy loops, `busy.pids`), 2 full qa.test.sh, 3 thirty-racer; `summary.txt`, `*.load`, kept outputs, `waits.txt`.
- `logs/08-archive-head/`: archive-review.sh and archive-pr.sh with a stand-in gh, 13 cases (A8b: rate limit on every read).
- `logs/09-qa-log-step-sim.txt`: the qa-log step's saves against a remote that refuses every push not as a race.
- `logs/10-exit1-paths.txt`: every `exit 1` of the head's save-log.sh.
- `logs/11-test-logs-partial.txt`: archive-ci-run.sh on a planted run whose tier save loses every race.
- `logs/12-unwritable-tmpdir.txt`: save-log.sh with a TMPDIR it cannot write.
- `logs/13-comments.txt`, `14-guards.txt`, `14-doc-links-list.txt`: comments, guards.
- `logs/pr-body.md`, `author-verification-comment.md`: the texts reviewed.
- `probes/`: the scripts that made these logs.
