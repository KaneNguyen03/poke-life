2026-12-05T04:42:12Z
2026-12-05T04:42:12Z
KaneNguyen03
### QA fixes for review 6200425071

One new commit, `dae300b`, on top of `2fa81ea`. No amend, no force-push. Logs: https://github.com/KaneNguyen03/poke-life/tree/qa-logs/pr/48/dae300b/fix-20261205T043939Z

| Finding | Status | Test (in `eval-results.test.mjs`) | Red | Green, at `dae300b` |
| --- | --- | --- | --- | --- |
| S1 unknown top-level key accepted | fixed | `check rejects an unknown top-level key`; `check rejects a misspelt allure_report key` | both FAIL against the `2fa81ea` module (61/65, exit 1) | pass, 65/65 |
| S1 unknown key in an outcome accepted | fixed | `check rejects an unknown key in an outcome` | FAIL against the `2fa81ea` module | pass |
| N1/M1 `manual` with `source`, `attempt`, `pull_requests` | pinned | `check rejects a file with event manual that has <key>` (3) | mutant "manual checks only `run`" passes the `2fa81ea` tests, 53/53 | the mutant fails these 3 (62/65, exit 1) |
| N1/M2 `metrics: null` | pinned | `check rejects a metrics that is null` | mutant passes 53/53 | the mutant fails it (64/65) |
| N1/M16 `event` outside `[a-z_]+` | pinned | `check rejects an event outside [a-z_]+` | mutant passes 53/53 | the mutant fails it (64/65) |
| N1/M17 Actions shape without `pull_requests`, `run`, `attempt` | pinned | `check rejects an Actions-shape file with no <key>` (3) | mutant passes 53/53 | the mutant fails these 3 (62/65) |
| N2 the writer's rules in the docs | fixed | `docs/quality/README.md`, "What a writer must keep" | n/a | doc-links pass |
| N4 lone surrogate stored as `\ud800` | fixed | `a lone surrogate in evidence is stored as well-formed text` | FAIL against the `2fa81ea` module | pass; `detail` goes through `toWellFormed()` |

The change:
- `isValidResults` accepts only `schema`, `suite`, `commit`, `event`, `ref`, `started`, `cases`, `passed`, `failed`, `outcomes`, `run`, `attempt`, `pull_requests`, `source`, `metrics`, `subject` and `allure_report` at the top level.
- An outcome may hold only `id`, `outcome` and `detail`.
- The check still does not look inside `metrics` and `subject`.
- Both shape literals in the test still pass.

**Local sequence** on a fresh clone of `dae300b` (`scripts/qa/scratch.sh new <full SHA>`, then `clean`):
- `eval-results.test.mjs`: 65/65
- `qa.test.sh`: 185/185
- prettier 3.10.1 on both `.mjs` files, the doc-links test and `--list`: all exit 0
- `plan-scope`: `Route: none needed (no product path changed).`
- gitleaks over `origin/main..HEAD`: 2 commits, no leaks

**Real input at `dae300b`.** None refused, the same counts as before:

| Run | `planted-pr` | `planted-v1` | `planted-db` |
| --- | --- | --- | --- |
| 47151979968 | 52/52 | 18/18 | 21/21 |
| 46387330523 | 52 cases, 50 passed, 2 failed | 16/16 | 20/20 |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

