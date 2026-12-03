# QA re-review of #44 at 62ed98c4050e5f03acc54bfc2a87ba32d7dfe9fa (merged with origin/main f05dde9: no-op)

- `verify-summary.log`, `10-npm-ci.log` … `17-test-int.log`: npm ci, lint, typecheck, unit, build, lint, db:reset, test:int.
- `01-product-diff.txt`, `02-diff-since-68e68f1.txt`: the diff from 68e68f1 (five files; product files lose 11 comment lines and gain nothing).
- `03-added-comments.txt`: every comment line the PR adds against origin/main.
- `04-plan-scope.log`, `05-pr-checks.log`: scope and CI on this head.
- `06-authz-run{1,2,3}.log`: the authz matrix file three times.
- `07-planted-s3.txt`, `planted-s3/`: the S3 planted case.
- `mutants/`: summary.tsv and one log per mutant (diff, load, command, exit, output).
- `scripts/`: the scripts above. `author-reply.md`: the author's answer read.
