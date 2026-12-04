# QA re-review of #46 at 141f1b2a853c6458f30581f9eb315107a050e22b (merged with origin/main e39fa28: no-op)

Ports, database names and tokens are masked.

- `01-diff-since-426337a.txt`: one commit, one test file.
- `02-plan-scope.log`, `03-pr-checks.log`, `05-comments.txt`: scope, CI, comments.
- `verify-summary.log`, `10-npm-ci.log` … `17-test-int.log`: npm ci, lint, typecheck, unit, build, lint, db:reset, test:int.
- `mutants/`: n01, n02, n13, n14, n14b and n15, each with its diff, load, command, exit and output.
- `torn-{head,n14}.*`, `torn-summary.txt`: 200 reads racing a transition, on head and under n14.
- `04-read-race-run{1..5}.log`, `04-read-race-5-runs.txt`: the read-race tests five times, with the leftover check after each.
- `pr-body.md`: the PR body as read through the API. `author-reply.md`: the author's answer.
- `scripts/`: every script, to replay.
