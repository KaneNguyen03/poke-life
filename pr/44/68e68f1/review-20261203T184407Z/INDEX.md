# QA review of #44 at 68e68f1c6a59a4c281a4ac4ad74b5220f3c7313c (merged with origin/main f05dde9: no-op)

Run on codebox in a scratch clone (`scripts/qa/scratch.sh new 68e68f1…`), database project `poke-life-clone-345d57`.

- `00-derived-rules.md`: the payment table written from design §5.3–§5.5 before reading the code.
- `verify-summary.log`, `02-lint.log` … `08-test-int.log`: lint, typecheck, unit, build, lint, db:reset, test:int.
- `09-pr-checks.log`: CI on this head (the full job logs are kept by archive-review.sh).
- `10-plan-scope.log` … `18-scheduler-unit.log`: scope, merge tree, gitleaks, defect register, v1 checks, contracts parse, npm audit, lockfile, scheduler unit run.
- `authz/matrix.txt`: 152 calls of `POST /payments/:orderId/simulate` (7 callers × 11 targets × 2 outcomes, owner last) with before/after snapshots.
- `races-run1.*`, `races-run2.*`: six race pairs × 25 rounds each, twice (`scripts/races.int.test.ts`).
- `badrows/`: bad rows planted with psql, one expiry tick of the running API, the routes against them, and the API log.
- `process/`: built API with no database; SIGTERM during a run (8 s and 3 s holds); database stopped mid-run.
- `twoproc/`: two API processes on one database; a declined key's replay; the `writes` limit driven to 429.
- `mutants/`: `summary.tsv` and one log per mutant (diff, load at start, command, exit, output); `baseline.log`.
- `planted/`: the S3 case as is (CAUGHT), with its test skipped (SURVIVED), and its patch against the authz matrix alone.
- `independent-reads/`: three read-only reviews run by sub-agents of this reviewer (races, later PRs, fresh eyes); every point used in the review was re-checked here.
- `scripts/`: every script above, to replay.
- `pr-*.md`, `pr38-*.md`, `pr30-review.md`: the PR body, comments, reviews and the earlier reviews read.
