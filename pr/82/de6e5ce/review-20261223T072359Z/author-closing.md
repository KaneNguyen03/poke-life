### QA fixes for review 6474425513

One commit per finding on `f2598b3`. No model was called; every command ran with every `ANTHROPIC_*` variable removed from its environment; `ai:smoke` was not run.

| Finding | Status | Commit |
| --- | --- | --- |
| S3 US-only inference priced at 1.1× | fixed: `inference_geo: "global"` sent | `56e67bf` |
| N11 the allowance and the rescue's read not pinned | fixed (test) | `17eaa7e` |
| N13 two `ai:smoke` checks can never fail | fixed (tests, rename, printed input tokens) | `de6e5ce` |
| N12 the HTTP lock test races | left, as the coordinator decided | n/a |

**S3.** SDK 1.23.0 has `inference_geo?: string | null` as a top-level body parameter of `beta.messages.create` ("If not specified, the workspace's `default_inference_geo` is used") and `usage.inference_geo` on the response; the values are `"global"` and `"us"` (1.1× price). `suggestionRequest` now sends `inference_geo: "global"`, so the table's global rates are what is billed. A workspace that allows only `us` answers 400, which settles at $0 and serves the solver, as every status error already did since `8efe96e`. `ai:smoke` reports a failed call as `failure: { name, status, geoRefused, meaning }`; for a 400 naming `inference_geo` the meaning reads "The workspace allows only US inference. ai sends inference_geo "global", the region its prices are for, so the solver answers every request until the workspace allows global inference." One line in `docs/architecture.md`'s departures.

Red on `f2598b3` (`npx vitest run --project unit src/modules/ai/ai-prompt.test.ts src/modules/ai/ai-client.test.ts`; `--project int test/ai -t "geoRefused|inference_geo"`):

```
× sends the app’s key to the public API even when ANTHROPIC_CUSTOM_HEADERS names another credential, and leaves that variable as it was
  AssertionError: expected undefined to be 'global'
× sets the model parameters of design §9.3
  AssertionError: expected { model: 'claude-opus-5-5', …(6) } to match object { model: 'claude-opus-5-5', …(5) }
× reports a 400 about inference_geo as the workspace refusing global inference
  AssertionError: expected undefined to deeply equal { name: 'BadRequestError', …(3) }
```

The endpoint's new `geoRefused` fixture (a `BadRequestError` 400 naming `inference_geo`: `fallback`, `error`, 0 µ$) passes on `f2598b3` too: it pins the behaviour, it does not change it. Green on `56e67bf`: unit 17/17, `test/ai` 39/39; the prompt snapshot changes by one line, `"inference_geo": "global"`. Dropping the field (m74) turns both unit tests red; making `geoRefused` always false (m75) turns the smoke test red.

**N11.** `ai-client.test.ts` sends a 40-candidate request through the real `AnthropicAiClient` with a stubbed `fetch`, parses the body the SDK sent, and expects `reservationFor` to be at least, and within 1,000 µ$ above, two attempts that each read the bytes of that body's system, message and schema plus 2,000 tokens and write 3,000, the rescue also reading the first 3,000, at $5 / $25. Your R03 (`API_ADDED_INPUT_TOKENS` 0) and R05 (the rescue not reading the first output) both turn it red (exit 1); without them it is green (exit 0). `reservationFor` itself is unchanged; it now takes its byte count from the exported `sentBytes`.

**N13.** Two new smoke tests with the fake client: a call that costs more than it reserved (1,000,000 input tokens) fails exactly `costAtMostReservation`, and an attempt on `claude-unpriced-9` fails exactly `everyAttemptModelPriced`. Your R14 and R15 (each check made always true) turn them red (exit 1); without them both are green. Both tests pass on the checks as they were: the checks were right, only untested. The check at `:78` is renamed `rowSettledFromThisResponse`, which is what it checks. `ai:smoke` also prints `inputTokens: { sentBytes, allowanceForWhatTheApiAdds: 2000, boundPerAttempt, realPerAttempt }`, so one real run shows tokens per byte and what the API adds; that test was red before (`expected undefined to deeply equal { sentBytes: 4208, …(3) }`).

Breaks of this round, each alone, then reverted: m70 (R03), m71 (R05), m72 (R14), m73 (R15), m74 (`inference_geo` dropped, 2 tests), m75 (geo refusal unexplained): 7 of 7 runs red, all 7 green without the break, each selecting exactly one test.

**Clean clone of `de6e5ce`** (`scripts/qa/scratch.sh new`, `main` `b09ccba` already merged), every step gated at a load of 6:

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

`npm test` 11 + 204 + 135 + 609 = 959 passed; `test:int` 32 files, 341 passed; `test:e2e` 22 passed; guards self-test 94/94; planted self-test 31/31; `p72-lint-module-edge-ai` CAUGHT.

**Live scenario on `de6e5ce`** (no key, `db:reset` first): 6 of 6 pass.

| Condition | Expected | Actual | Result |
| --- | --- | --- | --- |
| source | fallback | fallback | pass |
| bowls | 1 to 3 | 2 | pass |
| kcal of each bowl | 560 to 640 | 600, 600 | pass |
| ingredients tagged seafood | 0 | 0 | pass |
| statuses of requests 1 to 3 | 200, 200, 200 | 200, 200, 200 | pass |
| status of the 4th request in the minute | 429 | 429 | pass |

Logs: [fix round](https://github.com/KaneNguyen03/poke-life/tree/26a4cb29ddaa82ed60ca55006e3ecbf68c1412cd/pr/82/de6e5ce/fix-20261223T070000Z) (red and green runs, clone summary, `mutations-round3.md`), [live](https://github.com/KaneNguyen03/poke-life/tree/ae1b8dd00d7fb1495ba8609080dadb15921b73ac/pr/82/de6e5ce/live-20261223T070000Z).

