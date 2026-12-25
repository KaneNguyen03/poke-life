# QA confirmation of #102 at d18b570b590c7fd16808e4c3317c1cc263cc6e69: logs

A check of words; no run. The runs of the re-review at 388ed050 stand (pr/102/388ed05/review-20261225T153259Z).

- `01-diff.txt`: the one commit on 388ed050, its parent, its diff, the PR's files against main c3a0618e, and that main is an ancestor.
- `02-body-diff.txt`: the body now against the body read at 388ed050.
- `pr-body.md`, `author-comment.md`: the texts checked.
- `03-ci.txt`, `03-ci-latest.txt`: check runs of d18b570b (every run, then the latest of each name), the workflow runs, qa-scripts' count.
- `04-guards-ci.txt`: plan-scope's route and pr-title's line from CI's latest pr-guards run.
- `05-hygiene.txt`: gitleaks over the commit, the changed lines as they read at the head.
- `06-coderabbit.txt`: CodeRabbit's state on this head when the review was posted.
- `07-archive-review-rest-reads.txt`, `runlist.sh`: archive-review.sh with review.md absent and one later read failing (run list, a run log, a run's details, the comments), stand-in gh.
