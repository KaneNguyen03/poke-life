# Independent QA review of #77 at 8fefee57a05ec2513bb9673e88cd2fd18a54a8e1

Scratch clone merged with `main` c99d447 (fast-forward), its own database and ports. Every
address, port, database name and path of the host is masked (`<host>:<port>`, `<db>`, `<scratch>`,
`<home>`, `<tmp>`); the `Datasource` line is masked.

- `logs/01…18`: the plan's verification, one file per command, with exit codes.
- `logs/live/`: the plan's live scenario from `npm run db:reset`, with `results.md` (8 of 8 pass).
- `logs/probes/`: the reviewer's own socket and HTTP matrix, spoofing, concurrency, rate limit,
  body lengths, a failing store (probe-only constraint, then the database stopped), the seed
  sandbox's thread, and a cleanup that must leave another sandbox untouched.
- `logs/mutations/`: 23 single wrong changes, each run alone against the named test files, then
  reverted (`run.out`, `results.jsonl`, one log per change with its diff and output).
- `logs/job-breaks/`: one break per CI job the PR touches (lint, typecheck, build, migrate-diff,
  planted self-test without the new case).
- `scripts/`: the probe client (`probe.mjs`), the mutation runner (`mutants.py`), the job breaks,
  the load gate (`step.sh`), the zod length check and the contract check. The state file of the
  probe (it held access tokens) and the password of the two QA users are not kept.
- `notes/`: the reviewer's notes, the design's expectations written before reading the code.
