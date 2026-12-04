# QA re-review of #46 at 426337a97ab7bcc0684f4fa15d5781c680180d3d (merged with origin/main e39fa28: no-op)

Ports, database names and tokens are masked.

- `01-diff-since-3911b5e.txt`: what changed since the last review, split from what the merge of main brought.
- `02-plan-scope.log`, `03-pr-checks.log`: scope and CI on this head.
- `verify-summary.log`, `10-npm-ci.log` … `17-test-int.log`: npm ci, lint, typecheck, unit, build, lint, db:reset, test:int.
- `mutants/`: n01, n02, n13 and n07 on this head, each with its diff, load, command, exit and output.
- `fixcheck.txt`: two possible test fixes for n13, each on head and under n13 and n02.
- `04-transitions-run{1..5}.log`, `04-transitions-5-runs.txt`: the transitions file five times, with the leftover check after each.
- `scripts/`: every script, to replay. `pr-body.md`, `author-reply.md`: what was read.
