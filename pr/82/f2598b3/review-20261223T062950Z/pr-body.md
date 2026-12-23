## Why

Plan PR 19: the API half of the AI phase (design §9). `POST /ai/bowl-suggestions` returns 1 to 3 valid bowls for a calorie target, from Claude when a key and budget allow, else from a deterministic solver. No screen; plan PR 20 builds the panel.

## What changed

- `ai` module: `AiClient` (`AnthropicAiClient` on `@anthropic-ai/sdk` 1.23.0, exact pin), candidates by diet tags, the prompt and an enum-of-ids JSON schema, `repairBowl`/`solveBowls` in `packages/domain`, prices per attempt from `usage.iterations` ($4/$20, $5/$25), `ai:smoke` (`npm run ai:smoke -w @poke-life/api`, Kane's to run).
- Limits before the cache: 3/min and 15/day per user, 30/day per client IP (§6.1 key), 300/day in total. Cap: before each call an `ai_usage` row of that request's computed cost bound is reserved under a transaction-scoped advisory lock, then settled at the real cost (a cost above its bound is logged as an error); missing, zero or non-numeric `AI_MONTHLY_BUDGET_USD` never calls. Cache: 24 h, model answers only.
- No `ANTHROPIC_API_KEY` in the app's config: no client is built (fallback-only, logged once). With one, the client gets that key, `https://api.anthropic.com` and no auth token, never the ambient `ANTHROPIC_*` variables.
- `ai_usage` (user FK `SET NULL`) and `ai_suggestion_cache` (`20261220151712_ai`, Prisma's headers only); planted `p72-lint-module-edge-ai`.

## Scope

- `packages/contracts/src/index.ts` (the `ai` export block), `packages/domain/src/index.ts` (solver and repair exports).
- `apps/api/src/app.module.ts` (imports `AiModule`); `apps/api/src/modules/config/config.schema.ts` (the two AI variables).
- `apps/api/package.json` and `package-lock.json` (the SDK, the `ai:smoke` script).
- `docs/architecture.md` (`ai` row, edges, departures); `docs/decisions.md` (entry 23: Kane's key, 5 USD a month).

## Tradeoffs

- 2,766 changed lines without the lockfile and migration SQL, 2,166 over 600: about 1,700 are tests, fixtures and the prompt snapshot. Not split, as asked.
- Departures (in `docs/architecture.md`): ingredients read through `prisma`, not `catalog`; target rounded to 25 kcal everywhere; only model answers cached; no valid bowl gives an empty `fallback`. The reservation is a bound computed for each request (a refused attempt and a rescue, `max_tokens` out, one token per byte sent plus 2,000, at $5/$25), not §9.4's $0.16: the seed request reserves $0.227, so $5 admits at least 22 calls; `ai:smoke` checks the cost against that reservation, not $0.16. A timeout keeps its reservation (`error`); an error answered with a status settles at $0. `ai:smoke` runs as `npm run ai:smoke -w @poke-life/api` (the root has no such script).

## Blast Radius

One new route, two new tables, two optional variables. `startApp` in tests binds `AI_CLIENT` to `null` unless a test gives a client. Sandbox cleanup leaves `ai_usage` rows with `user_id` null.

## Verification

- QA review 6473571238: S1, S2, N4, N5, N6, N8 fixed, one commit each, each test red before its fix: [QA fixes](https://github.com/KaneNguyen03/poke-life/pull/82#issuecomment-7981491085). N1–N3, N7, N9, N10 left, recorded by the coordinator.
- Clean clone of `f2598b3` (with `main` `b09ccba`), every `ANTHROPIC_*` variable unset, all exit 0: lint, typecheck, `npm test` (958), build, lint after build, `db:reset`, `migrate diff --exit-code`, `test:int` (336), `test:e2e` (22), guards self-test (94/94), module table and doc links, planted self-test (31/31), `p72-lint-module-edge-ai` CAUGHT, defect register, agent guard, `npm audit --audit-level=high`. `plan-scope` and `pr-title` exit 0; gitleaks clean.
- Plan's tests: the eight design fixtures plus a non-candidate id and a 529, with what the endpoint returns; every bowl equals `quoteBowl` and uses candidates only; solver property over 1,000 cases; cap reached gives `fallback` with no call; fallback-served priced at $5/$25 (42,500 µ$); prompt and schema snapshot. Planted case SURVIVED with the rule off for `ai`. First round: 60 breaks, 71 of 72 runs red ([comment](https://github.com/KaneNguyen03/poke-life/pull/82#issuecomment-7976961564)); this round: 10 more, 14 of 14 red, the HTTP lock test among them.
- Live (no key, `db:reset` first) on `f2598b3`: `source: "fallback"`, 2 bowls of 600 and 600 kcal, 0 ingredients tagged `seafood`, requests 1 to 3 200, the 4th in the minute 429: 6 of 6 pass. [Live log](https://github.com/KaneNguyen03/poke-life/tree/4a66cdf35e12d3e4b8cef3d5d7b8c36a6057bf54/pr/82/f2598b3/live-20261223T055743Z).
- Not verified, for Kane's `ai:smoke`: a real call; structured outputs and `fallbacks: "default"` together; real token counts and cost; whether a declined attempt's input tokens are billed (counted here); the 2,000-token allowance for what the API adds.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

