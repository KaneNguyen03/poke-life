# QA re-review of #94 at a12ca24e245239221906368ec1e815b07988f36d

Reviewer: a Claude Opus 5.5 agent working for Kane. Fresh scratch clone of the head, which already
holds `main` 38d2a5cf. No command made a model call: every `ANTHROPIC_*` variable was removed from each
command's environment. Paths of the scratch folder are written `<scratch>`. The first review's logs
are at `pr/94/a3e2dbd/review-20261224T162411Z`; the break definitions (`scripts/breaks.py`) are the
same 15.

| Folder | What |
| --- | --- |
| `suite/` | `npm ci`, then `npm run lint`, `typecheck`, `test` (11, 206, 150, 648), `build`, `lint`: all exit 0 |
| `guards/` | `plan-scope.mjs --pr 94`: `Route: fix between plan PRs. 1 changed.`; `pr-title.mjs`: ok; `harness-change.mjs --pr 94`: `No harness files changed.`; gitleaks over `origin/main..a12ca24e`: no leaks |
| `breaks/` | each of the 15 breaks of `repair.ts` alone against the head's seeded `repair.test.ts`, then reverted; a clean run before and after; `table.txt` lists the failing tests (by their first line) and the locations Vitest prints. Started after the load gate (`gate.txt`). |
| `loop200/` | the head's file with one added line that appends the count, 200 separate `vitest run src/repair.test.ts` processes: 0 red, 60 on every run (`stats.txt`, `gate.txt`, `load.txt`) |
| `examples/` | `scripts/examples.py`: every base and protein variant `repairBowl` searches for the two new examples and the moved one; the closest is unique in each |
| `ci/` | extracts of the head's CI: `unit` (the repair tests, 206 domain tests), `planted-defects` (75/75), `planted-defects-e2e` (scope decision, 5/5, 93 s) |
| `scripts/` | every script used |
