# Independent QA re-review of #77 at 1b0e07c796d33bf4559bf9fc6e4e60307a527729

Scratch clone of the head (it already contains `main` `29ed617`), its own database and ports. Every
address, port, database name and host path is masked (`<host>:<port>`, `<port>`, `<db>`,
`<scratch>`, `<home>`, `<tmp>`); the `Datasource` line is masked.

- `logs/01…14`: the verification, one file per command, with exit codes.
- `logs/live/`: the plan's live scenario from `npm run db:reset` (8 of 8), and the API's log for the
  whole session (the failure probes' `chat_send_failed` lines are in it).
- `logs/probes/`: the reviewer's socket and HTTP matrices, refusal acks, rate limit, inbox paging
  (cursor thread moved, a tie, malformed cursors), message order in one millisecond, a failing
  insert and a stopped database, and a cleanup that leaves another sandbox untouched.
- `logs/mutations/`: the review's five survivors run again (m06, m15, m17, m22, m23) and six new
  wrong changes on the fix commits (n1 to n6), one log each with its diff and output.
- `logs/job-break-unit.log`, `logs/n4-v7-check.txt`: the unit job's break; v7 monotonicity and cost.
- `scripts/`: the probe client and the runners. The probe's state file (access tokens) and the QA
  users' password are not kept. `mutants.py` and `jobbreaks.sh` are the first round's, kept for
  reference.
