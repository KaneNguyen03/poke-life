## Comment 7981491085 at 2026-12-23T05:58:22Z

https://github.com/KaneNguyen03/poke-life/pull/82#issuecomment-7981491085

### QA fixes for review 6473571238

Branch taken at `311f08b` (your merge of `main` with #83), one commit per finding. No model was called; every command ran with every `ANTHROPIC_*` variable removed from its environment.

| Finding | Status | Commit |
| --- | --- | --- |
| S1 the fixed $0.16 reservation does not bound a call | fixed | `34dae45` |
| S2 a text cut through an emoji turns a paid answer into a 500 | fixed | `1d86426` |
| N4 the two-request HTTP test does not overlap | fixed | `7e9f800` |
| N5 the base URL tests read the code under test | fixed | `e60e0c2` |
| N6 "closest" in the repair is not pinned | fixed | `b69461e` |
| N8 `ai:smoke`'s own checks | fixed | `f2598b3` |
| N1, N2, N3, N7, N9, N10 | left (Notes; the coordinator records them for the PRs that meet them) | n/a |

**S1.** `reservationFor(request)` (`ai-pricing.ts`) reserves, before each call, an upper bound computed for the request about to be sent: a refused first attempt and a rescue, each writing `max_tokens` (3,000) and reading at most one token per UTF-8 byte of system, message and schema plus `API_ADDED_INPUT_TOKENS` (2,000) for what the API adds, the rescue also reading the first attempt's output, all at the dearest rates in the table ($5 / $25). `reserve(capUsd, caller, amountMicroUsd)` takes it; when the month's spend plus it would pass the cap, the solver answers, as before. `settle` records the real cost; above its reservation it also logs `ai_cost_over_reservation reserved_micro_usd=… cost_micro_usd=…`. The seed catalog's 600 kcal `no-seafood` request sends 4,208 bytes and reserves 10 × (4,208 + 2,000) + 165,000 = **227,080 µ$ ($0.227)**, so 5 USD admits **at least 22 calls** (§13 counted 31 at $0.16; a typical call settles near $0.035). Departure written in `docs/architecture.md`. A timeout keeps its own reservation (was $0.16).

Red on `311f08b` (`npx vitest run --project unit src/modules/ai/ai-pricing.test.ts`, then `--project int test/ai/bowl-suggestions.int.test.ts -t "monthly cap"`):

```
× is at least what the request costs if every byte sent were a token, refused and then rescued, for 1, 16 and 400 candidates
× grows with the request, past the design’s fixed $0.16 for a large catalog
TypeError: reservationFor is not a function
× reserves, before the call, at least what its own request can cost: the seed request reserves at most $0.25, so $5 admits at least 20 calls
  AssertionError: expected 160000 to be greater than or equal to 207080
× with a catalog large enough to cost more than $0.16 a call: no call is admitted that could take the month past the cap
  AssertionError: expected 5645980 to be less than or equal to 5000000
× records a real cost above its reservation, and logs an error so a wrong bound is seen
  AssertionError: expected [] to deeply equal [ StringMatching{…} ]
```

Green on `34dae45`: unit 17/17, `test/ai` 32/32. The edge test now takes the seed request's own reservation: with exactly that left, one call passes; with 1 µ$ less, the solver answers and the client is not called. The large-catalog test adds 300 toppings and replies at the request's worst case (one token per byte, refusal and rescue at $5 / $25): the month stays at or under $5 whether 160,000 µ$ or one call's cost less 1 µ$ is left.

**S2.** `clipped()` cuts at 160 UTF-16 units and drops a trailing high surrogate; the cache write after `settle` is caught and logged (`ai_cache_write_failed error=<class>`), and the paid answer is returned. Red on `34dae45` (`-t "code point boundary|cache write fails"`): both `AssertionError: expected 500 to be 200`. Green on `1d86426`: your case (159 × `x`, then 🥗) answers `'x' × 159` and is cached; 81 × 🥗 answers 80 × 🥗; with `CHECK (false) NOT VALID` on `ai_suggestion_cache` the answer is `model`, settled once, not cached, one error logged.

**N4.** Users created first, then both requests fired together with the same body. With the lock removed (`pg_advisory_xact_lock` replaced by a plain `SELECT`): red 3 runs of 3, exit 1; with it: green. Before the change the same break left this test green (your M36, and my m13).

**N5.** Literal `https://api.anthropic.com` and `https://api.anthropic.com/v1/messages`. With `ANTHROPIC_BASE_URL` set to another host in `ai-client.ts`: the committed tests at `7e9f800` stay green (exit 0, both), the new ones are red (exit 1, both).

**N6.** Target 432 over a base of 100 kcal, a protein of 90 and a sauce of 50: 420, 430 and 440 are on target; 430 must win (the first tried is 420, the last 440). The committed repair tests pass 5/5 under your M09 (keep the farthest); the new test is red under it and under "keep the first", green without either.

**N8.** `ai:smoke`'s logic moved to `smoke.ts` (`runSmoke`), the command only wires config, key and output. It reads the row of its own reservation, compares its tokens and cost with `usageOf` of the response it got (each attempt at its own model), checks the cost is at most its own reservation, that every attempt's model is in the price table, and names `calledTheModelOnce` when the answer came from the cache. Three tests with the fake client; on the old checks moved unchanged into `runSmoke`, all three red: `expected [ 'costIsTokensTimesServedModelPrice' ] to deeply equal []` (a refusal rescued at another price), `expected [ 'oneNewUsageRow', …(2) ] to deeply equal []` (another writer's later row), and the cache case. I did not run `ai:smoke`.

**Breaks of the new code**, each alone, then reverted: one attempt counted (m64), request size ignored (m65), the over-reservation log removed (m66), cut on code units (m67), cache write failure rethrown (m68), the smoke reading the latest row (m69), the URL constant moved (m61), repair keeping the farthest (m62) or the first (m63) variant, the lock removed (m13, both tests): every one red, every test green without it, each run selecting exactly one test.

**Clean clone of `f2598b3`** (`scripts/qa/scratch.sh new`, `main` `b09ccba` already merged), every step gated at a load of 6:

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
| 18-audit | `npm audit --omit=dev --audit-level=high` | exit=0 |

`npm test` 11 + 204 + 134 + 609 = 958 passed; `test:int` 32 files, 336 passed; `test:e2e` 22 passed; guards self-test 94/94; planted self-test 31/31; `p72-lint-module-edge-ai` CAUGHT. `npm audit` passes now that #83 is on `main`.

**Live scenario on `f2598b3`** (no key, `db:reset` first): 6 of 6 pass; the API logs `ai_fallback_only reason=ANTHROPIC_API_KEY_not_set` once.

| Condition | Expected | Actual | Result |
| --- | --- | --- | --- |
| source | fallback | fallback | pass |
| bowls | 1 to 3 | 2 | pass |
| kcal of each bowl | 560 to 640 | 600, 600 | pass |
| ingredients tagged seafood | 0 | 0 | pass |
| statuses of requests 1 to 3 | 200, 200, 200 | 200, 200, 200 | pass |
| status of the 4th request in the minute | 429 | 429 | pass |

Logs: [fix round](https://github.com/KaneNguyen03/poke-life/tree/e37787fe283e0b3bdb6f478c71325755b884ecda/pr/82/f2598b3/fix-20261223T055743Z) (red and green runs, clone summary, `mutations-round2.md`), [live](https://github.com/KaneNguyen03/poke-life/tree/4a66cdf35e12d3e4b8cef3d5d7b8c36a6057bf54/pr/82/f2598b3/live-20261223T055743Z).


## Comment 7981731122 at 2026-12-23T06:07:58Z

https://github.com/KaneNguyen03/poke-life/pull/82#issuecomment-7981731122

@coderabbitai review

