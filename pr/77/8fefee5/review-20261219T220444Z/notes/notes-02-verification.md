# Verification so far (scratch clone of 8fefee5 merged with origin/main c99d447 = 8fefee5, fast-forward)

| step | command | result |
|---|---|---|
| install | npm ci | exit 0 (518 packages) |
| lint | npm run lint | exit 0 |
| typecheck | npm run typecheck | exit 0 |
| unit | npm test | exit 0; 11+191+116+537 = 855 |
| build | npm run build | exit 0 |
| lint after build | npm run lint | exit 0 |
| db:reset | npm run db:reset | exit 0; 3 migrations applied from empty incl 20261219195646_chat |
| migrate diff | npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code | exit 0 "No difference detected." |
| migration vs fresh prisma | migrate diff --from-schema <main schema> --to-schema <head schema> --script vs migration minus CHECK line | identical (diff exit 0) |
| constraints in db | pg_get_constraintdef | 4 FKs ON DELETE CASCADE; CHECK ((char_length(body) >= 1) AND (char_length(body) <= 2000)) |
| int | npm run test:int -w @poke-life/api | exit 0; 30 files / 294 tests; 155 s |
| guards self-test | node scripts/guards/guards.test.mjs | 90/90 exit 0 |
| module table | module-table.test.mjs + module-table.mjs | exit 0 (15 rows) |
| doc links | doc-links.test.mjs 15/15 ; doc-links.mjs --list exit 0 |
| planted self-test | node evals/planted/run.test.mjs | 30/30 exit 0 |
| planted only | run.mjs --only p72-lint-module-edge-chat | CAUGHT exit 0 (line 2:8 Module "chat" may not import module "orders") |
| planted rule off for chat | eslint override files src/modules/chat/** poke/module-boundaries off | SURVIVED exit 1 (lint exit 0) |
| plan-scope | --title --body-file --base origin/main --head HEAD | exit 0; 19 changed, 4 outside all explained |
| pr-title | PR_TITLE=... | exit 0 |
| gitleaks | gitleaks git --redact -c .gitleaks.toml --log-opts origin/main..8fefee5 | 8 commits, no leaks, exit 0 |
| env files | no-env-files.sh | exit 0 |
| e2e | npm run test:e2e | 19 passed (1.1m) exit 0 |
| CI on 8fefee5 | gh pr checks 77 | 22 pass; CodeRabbit skipping. CI run 50538992759 (api job ran 13 chat tests, all pass); a36423f CI failure (race) |
Datasource <masked>
| commits | grep per commit | only <host>:<port> in chat.int.test.ts:37 = config default used on main (config.schema.ts) — not private |
| comments | added comment lines | migration: 9 Prisma headers only (identical to fresh prisma output). Doc comments on exported symbols: chat.gateway.ts:24-27, chat.service.ts:112 (public method), realtime.gateway.ts:67 (new), :75 (moved), socket-events.ts:12-13 (reworded), contracts chat.ts:7,19,32,39-42,54. Keep list per #62/#68/#75 precedent. |
| CodeRabbit | issue comment 7874561999 | pre-merge "Technical Debt Is Declared" warning: realtime matrix completeness narrowed. No review posted (skipping). Class: Note — chat.send rows in chat.int.test; policy check now spans all gateways (stronger), matrix only RealtimeGateway's events. |
