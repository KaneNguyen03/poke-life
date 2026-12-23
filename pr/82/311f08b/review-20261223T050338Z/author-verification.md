## Verification of `0a128ad` (plan PR 19)

Every command ran with every `ANTHROPIC_*` variable removed from its environment. No model was called: tests bind `FakeAiClient` (or `null`), and `npm run ai:smoke` was written, never run.

### Clean clone of `0a128ad` merged with `main` `125a22e` (`scripts/qa/scratch.sh new`)

| Step | Command | Result |
| --- | --- | --- |
| 01-npm-ci | `npm ci` | exit=0 |
| 02-lint | `npm run lint` | exit=0 |
| 03-typecheck | `npm run typecheck` | exit=0 |
| 04-test | `npm test` | exit=0 |
| 05-build | `npm run build` | exit=0 |
| 06-lint-after-build | `npm run lint` | exit=0 |
| 07-db-reset | `npm run db:reset` | exit=0 |
| 08-migrate-diff | `cd apps/api && npx prisma migrate deploy && npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` | exit=0 |
| 09-test-int | `npm run test:int -w @poke-life/api` | exit=0 |
| 10-test-e2e | `npm run test:e2e` | exit=0 |
| 11-guards-selftest | `node scripts/guards/guards.test.mjs` | exit=0 |
| 12-no-exists-only | `node scripts/guards/no-exists-only-tests.mjs` | exit=0 |
| 13-docs | `node scripts/guards/doc-links.test.mjs && node scripts/guards/doc-links.mjs --list && node scripts/guards/module-table.test.mjs && node scripts/guards/module-table.mjs` | exit=0 |
| 14-planted-selftest | `node evals/planted/run.test.mjs` | exit=0 |
| 15-planted-ai-case | `node evals/planted/run.mjs --only p72-lint-module-edge-ai` | exit=0 |
| 16-defect-register | `node scripts/guards/defect-register.test.mjs && node scripts/guards/defect-register.mjs && node scripts/guards/v1-checks.mjs` | exit=0 |
| 17-agent-guard | `node .claude/hooks/guard.test.mjs` | exit=0 |
| 18-audit | `npm audit --omit=dev --audit-level=high` | exit=1 |

npm test: 11 + 203 + 132 + 609 = 955 passed; test:int: 31 files, 328 passed; test:e2e: 22 passed; guards self-test 94/94; planted self-test 31/31; the ai case CAUGHT (`Module "ai" may not import module "orders"`). `npm audit` fails on `mysql2` <=3.24.6 (GHSA-f763-mv98-7rv9, high), which `prisma` pulls in on `main`; this change adds no `mysql2` line. Logs: [build](https://github.com/KaneNguyen03/poke-life/tree/b9394297bc6a9ebef4d84e65750bc4c65bbf2be8/pr/82/0a128ad/build-20261223T024816Z).

### Fixtures (design §9.5): what `POST /ai/bowl-suggestions` returns, 600 kcal, `no-seafood`, cap $5

| Fixture | Reply | Endpoint | `ai_usage` row |
| --- | --- | --- | --- |
| good | `end_turn`, bowls of 565 and 598 kcal | 200 `model`, 565 and 598 kcal, the model's names | `model`, `claude-opus-5-5`, 34,000 µ$ |
| off-target | `end_turn`, one bowl of 465 kcal | 200 `model`, repaired to tofu ×2: 585 kcal | `repaired`, 34,000 µ$ |
| rule-breaking | two bases | 200 `fallback` (solver) | `fallback`, 34,000 µ$ |
| refusal | `refusal`, no text | 200 `fallback` | `fallback`, 10,000 µ$ |
| `max_tokens` | `max_tokens`, 3,000 out, text that parses | 200 `fallback` | `fallback`, 70,000 µ$ |
| timeout | `APIConnectionTimeoutError` | 200 `fallback` | `error`, 160,000 µ$ kept (may be billed) |
| overloaded | 529 `InternalServerError` | 200 `fallback` | `error`, 0 µ$ (answered with a status: not billed) |
| malformed | text that is not JSON | 200 `fallback` | `fallback`, 34,000 µ$ |
| not a candidate | salmon under `no-seafood` | 200 `fallback` | `fallback`, 34,000 µ$ |
| fallback-served | served by `claude-opus-5`, one `fallback_message` iteration | 200 `model`, 565 and 598 kcal | `model`, `claude-opus-5`, 42,500 µ$ = 2,500 × $5 + 1,200 × $25 per MTok |

Every returned bowl is checked against `quoteBowl` (kcal and price equal), its ids against the candidates (no seafood, no excluded id), and its kcal against 560 to 640. Solver property test: 1,000 planted catalogs (a valid bowl on target always exists): 1 to 3 valid bowls on target, the first at least as close as the planted one; 300 more random catalogs: every bowl valid.

### Cap, limits, cache

- Cap reached ($4.840001 spent): `fallback`, client never called, a `capped` row. At $4.84 spent: the first call passes, its $0.16 row (`error`) exists during the call, the next request is capped. Missing budget with a client: `fallback`, never called; `0`, `-5`, `five`, `Infinity`, `NaN`, empty parse to no budget. Last month's spend does not count.
- Concurrency: 10 concurrent `AiBudget.reserve` with room for 2 give exactly 2 (red without the advisory lock); two concurrent HTTP requests at $4.84: one `model`, one `fallback`, one call.
- Limits, each at its edge and before the cache: the 4th in a minute is 429 though the cache would serve it, still at +59,999 ms, 200 at +60,000 ms; 16th a day per user 429 until +1 day; 31st per client IP (`cf-connecting-ip` behind a trusted proxy) 429 while another IP passes; 301st in total 429. Signed out: 401.
- Cache: 24 h (hit at −1 ms, miss at 24 h), shared by targets that round to the same 25 kcal (600, 612), a new key for another locale, diet or exclude, none for sorting them; a catalog change misses; fallback answers are never stored.

### Ambient environment

`ANTHROPIC_API_KEY` unset or blank with `ANTHROPIC_BASE_URL` and `ANTHROPIC_AUTH_TOKEN` set to dummies: `AI_CLIENT` is `null` and no SDK client is constructed. With a key: one client, that key, `https://api.anthropic.com`, no auth token, no retries. With `ANTHROPIC_CUSTOM_HEADERS` naming another `Authorization` and beta: the request captured by a stubbed `fetch` goes to `https://api.anthropic.com/v1/messages` with the app's key and only `server-side-fallback-2026-07-01`; the variable is left as it was.

### Migration `20261220151712_ai`

Generated by `prisma migrate dev --create-only`; its only comment lines are Prisma's `-- CreateTable` (2), `-- CreateIndex`, `-- AddForeignKey`. `migrate diff --exit-code` clean after `db:reset`. `ai_usage.user_id` is `ON DELETE SET NULL`: cleanup of a sandbox whose customer asked removes the sandbox and user and keeps the spend rows with `user_id` null (red with `RESTRICT`).

### Planted case `p72-lint-module-edge-ai` (`ai` imports `orders`)

`run.test.mjs` 31/31 (30/31, exit 1, naming `apps/api/src/modules/ai`, without the case); `run.mjs --only p72-lint-module-edge-ai` CAUGHT; with `poke/module-boundaries` off for `src/modules/ai/**` (uncommitted, never pushed) SURVIVED, exit 1.

### Each new test red once

60 wrong changes, each applied alone to the committed tree and reverted, and the named test run with `-t` (domain, unit or int project): 71 of 72 runs red; the same 72 runs without the change are all green and each selects exactly one test. The one green run: with the advisory lock removed, two concurrent HTTP requests do not interleave inside `reserve()`, so that test stays green; the lock is pinned by the 10-reservation service test (red), and the HTTP test by m39 (client called before the reservation, red). A few: m13 lock removed; m14 reservation 0; m15 missing budget treated as no cap; m19–m22 each limit +1; m23 limits after the cache; m24 IP limit keyed by user; m25 cache 48 h; m26 rounding to 10 kcal; m30 ambient base URL; m31 client built without key; m32 FK `RESTRICT`; m53 ambient custom headers kept; m55 unbilled failure keeps $0.16; m57 exclude ignored; m58 locale out of the key. Full table: [`mutations.md`](https://github.com/KaneNguyen03/poke-life/tree/b9394297bc6a9ebef4d84e65750bc4c65bbf2be8/pr/82/0a128ad/build-20261223T024816Z/mutations.md).

### Live scenario (no key), `db:reset` first

| Condition | Expected | Actual | Result |
| --- | --- | --- | --- |
| source | fallback | fallback | pass |
| bowls | 1 to 3 | 2 | pass |
| kcal of each bowl | 560 to 640 | 600, 600 | pass |
| ingredients tagged seafood | 0 | 0 | pass |
| statuses of requests 1 to 3 | 200, 200, 200 | 200, 200, 200 | pass |
| status of the 4th request in the minute | 429 | 429 | pass |

Scenario: pass, on `8efe96e` (since then only `apps/api/test/ai/bowl-suggestions.int.test.ts` changed). The API log has one `ai_fallback_only reason=ANTHROPIC_API_KEY_not_set` line. [Live log](https://github.com/KaneNguyen03/poke-life/tree/c8e1d448976f0b6b15c92dd2dd1348cb676529d8/pr/82/8efe96e/live-20261223T024816Z).

