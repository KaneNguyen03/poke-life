# QA review of #46 at 3911b5e7c8fd512d1e41f73b6665b1bfaf5c34b2 (merged with origin/main d80528b: no-op)

Ports, database names and tokens are masked.

- `00-expectations.md`: what each fix must do, written before reading the code.
- `verify-summary.log`, `10-npm-ci.log` … `17-test-int.log`: npm ci, lint, typecheck, unit, build, lint, db:reset, test:int.
- `01-plan-scope.log`, `02-pr-title.log`, `03-pr-checks.log`, `04-added-comments.txt`, `07-gitleaks.log`: scope, title, CI, comments, secrets.
- `05-authz-run{1,2,3}.log`: the authz matrix file three times.
- `20-live-run.out` and the live folder: PR 8's live scenario on the built API.
- `probes/P1…P3`: the 8 s holds (a row lock on a transition, an UPDATE that sleeps, the expiry job meeting it).
- `probes/pool-{head,main,head-pool-timeout-5s}.json`: a starved pool (a table lock pins all 10 connections) and 50 concurrent reads, on head, on main's API code, and on head with the pool's connect timeout raised to 5 s.
- `probes/small-pool-{1000,5000}.*`: a test-only two-connection pool with the API's 1 s timeout and a 5 s timeout.
- `probes/patch-me-limit.txt`: 62 PATCH /me by one user.
- `qa46-run1.*`: races (25 rounds each), and N5 over every actor x outcome x target.
- `cancel-cleanup-{head,main}.*`: owner cancel against sandbox cleanup, 50 rounds on each.
- `06-snapshot-variant*.log`: the read-race test with the lock on order_events, on head, n02 and n01.
- `mutants/`: summary.tsv and one log per mutant (diff, load, command, exit, output); baseline.log.
- `scripts/`: every script, to replay. `pr-body.md`, `author-evidence.md`, `author-comment2.md`: what was read.
