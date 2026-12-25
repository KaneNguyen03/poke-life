# QA confirmation of #102 at bbad8f5c1c7470566a5e8a21fc46bd4c91045520: logs

A check of words; no run. The runs at 388ed050 stand (pr/102/388ed05/review-20261225T153259Z).

- `01-diff.txt`: the one commit on d18b570b, its parent, its diff, main as an ancestor, the paragraph as it reads.
- `02-words.txt`: the README sentence joined, against the words quoted in review 6508998985 (identical), and the lines before it.
- `03-body-diff.txt`, `pr-body.md`, `author-comment.md`: the body against the one read at d18b570b, and the texts checked.
- `04-run-list-limit.txt`: gh run list's default limit, runs per commit of this PR, the header and README lines that say "every workflow run".
- `05-ci-latest.txt`, `05-ci-runs.txt`: check runs of bbad8f5c (latest of each name), workflow runs, qa-scripts' count, plan-scope's route.
- `06-coderabbit.txt`: CodeRabbit's check run and summary state on this head.
- `07-gitleaks.txt`: gitleaks over the commit.
