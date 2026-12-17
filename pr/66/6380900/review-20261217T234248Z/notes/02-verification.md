# Step 1 verification at 6380900 (scratch clone merged with main fbb50ed: no-op, head contains main)

| check | command | result |
|---|---|---|
| install | npm ci | exit 0 (518 packages; 1 low audit advisory, inherited) |
| lint | npm run lint | exit 0 |
| typecheck | npm run typecheck | exit 0 |
| unit | npm test | exit 0: 775 = contracts 11, domain 191, api 116, web 457 |
| build | npm run build | exit 0 |
| lint after build | npm run lint | exit 0 |
| db | npm run db:reset | exit 0 |
| integration | npm run test:int -w @poke-life/api | exit 0: 27 files, 268 tests |
| e2e | npm run test:e2e | exit 0: 14 passed (55.2 s) |
| guards self-test | node scripts/guards/guards.test.mjs | 86/86, exit 0 |
| scope | node scripts/guards/plan-scope.mjs --pr 66 | plan PR 13d, 20 changed, 0 outside, exit 0 |
| title | node scripts/guards/pr-title.mjs --title "<title>" | ok, exit 0 (format only; plan-scope routes the exact title to 13d) |
| secrets | gitleaks git . --log-opts=origin/main..HEAD --redact | 2 commits scanned (merge skipped by gitleaks), no leaks, exit 0 |
| private details | grep every commit (incl. merge 091a246..8e79590 diff) for IPs, localhost, /tmp, /home, ports, tokens | none |
| comments | git diff origin/main...HEAD grep ^+.*(//|/*|{/*|<!--) | none |
| bare classes | shadow-*/transition-*/max-w-prose in added lines | none; only motion-safe:transition-colors, shadow-(--shadow-lg), max-w-(--container-prose) x7, max-w-md |
| untouched | e2e, eslint.config.*, apps/web/src/app, menu, bowl-builder, cart, demo, shared/ui except StatusTimeline | no change |
| test files | removed lines | 6, all import lines |
