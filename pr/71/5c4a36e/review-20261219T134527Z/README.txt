Independent QA review of poke-life PR #71 at 5c4a36e6aad3879487a0357257a2271b0c013415 (plan PR 15, catalog management).
Run in a scratch clone of that commit (scripts/qa/scratch.sh new), its own database and ports; paths, ports and the database name are replaced by <clone>, <scratch>, <port>, <poke_db_name>.

steps/        the automated checks, one log per command (npm ci, lint, typecheck, test, build, lint after build, db:reset, test:int, guards, plan-scope, pr-title, harness, gitleaks, no-env, e2e)
live-01..08   the live scenario from npm run db:reset, the demo admin's curl writes, the author's additions, each form's sent body, the kcal checks, refusals, two tabs, separators, the archived-ingredient order, the cart and checkout holding an unavailable ingredient
layout-01/02  the large-text sweep (5 widths x 4 sizes x 2 languages x 5 views) and what paints past its box at 320 px, 200 %
lists-*       both lists at 51 and at 200 items (rows inserted with psql into this clone's own database, then deleted)
keyboard-01   every dialog by keyboard, focus, rings, targets, names, the accessibility tree
mutants.jsonl 17 single changes against npm test -w @poke-life/web (waitload lines are the load gate)
breaks.jsonl  one break per CI job (lint, typecheck, unit, build) and mutants M18, M19
scripts/      the probes and runners, to replay
Screenshots are kept on the review host, not here.
