# Review 6474425513 on #82

- Reviewed commit: `f2598b35e43dba1b26dbff2cccd464f79bfe2b55`
- Submitted: 2026-12-23T06:32:01Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/82#pullrequestreview-6474425513

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit f2598b35e43dba1b26dbff2cccd464f79bfe2b55, run in a fresh scratch clone of that commit (`main` `b09ccba` already merged, no merge needed) on codebox.

**Pass with conditions.** The six commits fix S1, S2, N4, N5, N6 and N8 as asked, every check is green at this head, and with the lock no call is admitted that could take the month past the cap even with a catalog whose bound is five times the old constant; one billed thing is still left out of the bound and of the recorded cost: the 1.1× price of US-only inference, which applies whenever Kane's workspace defaults to it, because the request does not set `inference_geo` (S3).

This review covers `311f08b...f2598b3` only, as asked. No model was called. Every command ran with every `ANTHROPIC_*` variable of my session removed; where an item asked for them, `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_BASE_URL` and `ANTHROPIC_CUSTOM_HEADERS` were set to dummy values. `ai:smoke` was read, never run.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0, `git status` clean |
| Lint, typecheck | `npm run lint`, `npm run typecheck` | exit 0, exit 0 |
| Unit | `npm test` | exit 0: 11 + 204 + 134 + 609 = 958 passed |
| Build, then lint again | `npm run build`, `npm run lint` | exit 0, exit 0 |
| Database, migration | `npm run db:reset`; `npx prisma migrate deploy && npx prisma migrate diff … --exit-code` | exit 0; exit 0, "No difference detected." |
| Integration | `npm run test:int -w @poke-life/api` | exit 0: 32 files, 336 passed |
| Smoke test, outbound requests | `npx vitest run --project int test/ai/smoke.int.test.ts` with dummy `ANTHROPIC_*` values and a `--import` preload that records and blocks every non-local `fetch` | exit 0, 3 passed; the preload loaded in 4 processes and saw **0** requests |
| Scope, title | `node scripts/guards/plan-scope.mjs --pr 82`, `pr-title.mjs` | exit 0 (37 files, the same 8 outside the section, each explained), exit 0 |
| Secrets | `gitleaks git . --redact -c .gitleaks.toml --log-opts=origin/main..HEAD` | exit 0, "no leaks found" |
| Package files | `git diff --name-only 311f08b...f2598b3` | 12 files, no `package.json` or lockfile |
| CI at this head | check runs of `f2598b3` | all 22 jobs `success`: agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit (five of them ran twice, after a body edit; every run `success`) |
| Live scenario | the plan's, below | pass, 6 of 6, 0 outbound requests |

The e2e suite and the planted runs I left to CI (both green on this head): no commit touches the web, `e2e/` or `evals/`.

### Breaks of the new code (each alone, the command run, reverted clean)

| # | Change | Result |
| --- | --- | --- |
| R01 | bound counts only the first attempt | killed |
| R02 | bound leaves out the schema's bytes | killed (the large-catalog test) |
| R03 | `API_ADDED_INPUT_TOKENS` 2,000 to 0 | **survived** (N11) |
| R04 | bound priced at $4/$20 | killed |
| R05 | the rescue does not read the first attempt's output | **survived** (N11) |
| R06 | the old constant 160,000 reserved | killed |
| R07 | over-reservation log removed | killed |
| R08 | `settle` records at most its reservation | killed |
| R09 | no trailing high surrogate dropped | killed |
| R10 | cache write failure rethrown | killed |
| R11 | advisory lock removed; the HTTP edge test run 5 times | red in runs 1, 2 and 3, **green in runs 4 and 5** (N12) |
| R12 | the old M11 (base URL constant to another host) | killed (N5 fixed) |
| R13 | the old M09 (repair keeps the farthest variant) | killed (N6 fixed) |
| R14 | smoke: cost-within-reservation check always true | **survived** (N13) |
| R15 | smoke: every-attempt-priced check always true | **survived** (N13) |
| R16 | smoke reads the latest row, not its own | killed |
| R17 | smoke prices summed tokens at the served model (the old check) | killed |

## 1. S1, the bound

**Bytes counted against bytes sent.** With the SDK's own request built by `AnthropicAiClient` and captured by a `fetch` stub (no network):

| Request | Candidates | Bytes `reservationFor` counts | `system` + `messages` + schema as the SDK sends them | Whole body | Reservation |
| --- | --- | --- | --- | --- | --- |
| seed, `no-seafood`, en | 16 | 4,208 | 4,198 | 4,368 | 227,080 µ$ |
| seed, all 20, vi | 20 | 4,949 | 4,939 | 5,109 | 234,490 µ$ |
| seed + 300 toppings, en | 320 | 64,792 | 64,782 | 64,952 | 832,920 µ$ |
| seed + 300 toppings, vi | 320 | 68,439 | 68,429 | 68,599 | 869,390 µ$ |

The schema the SDK sends equals the request's schema byte for byte; the body's other 160 bytes are `model`, `max_tokens`, `fallbacks`, `output_config.effort` and `"type":"json_schema"`, which are parameters, not text the model reads; the beta goes in a header. The request has no tools, images or documents. So every byte of content the API reads is counted, and counted in its JSON-escaped form, which is longer than the raw text (3,902 raw bytes for the seed request). Counting every body byte as well would add 1,600 µ$ to the seed reservation, less than one tenth of the 2,000-token allowance.

**What only a real call can verify.** The bound holds if (a) each token covers at least one byte, (b) the API adds at most 2,000 tokens per attempt, (c) a declined request gets at most one rescue, at no more than $5/$25, and (d) prices are the global ones (S3). Anthropic's public documentation:
- supports (b) in kind but gives no figure: the structured-outputs page says "Claude automatically receives an additional system prompt that explains the output format. It raises your input token count slightly"; the pricing page gives the comparable tool-use system prompt for Claude Opus 5.5 as 286 tokens. Nothing says whether that prompt restates the schema; if it did, a 320-candidate schema would pass 2,000 tokens, but (a)'s margin is usually large (a token typically covers several bytes), so in practice it would likely still hold. `count_tokens` on the seed and a large request, with Kane's key, settles it.
- says nothing explicit about (a); it holds for a byte-level tokenizer and is not documented.
- supports (c): `fallbacks: "default"` "retries a declined request on the model Anthropic recommends for that category", one model; the skill notes give Claude Opus 5.5's targets as Claude Opus 5 and Claude Opus 4.8, both $5/$25 on the pricing page. A mid-stream decline "is billed at normal rates" and the rescue at the fallback model's rates, both inside the bound.
- **Thinking tokens:** they count toward `max_tokens` (thinking is always on for Opus 5.5 and billed as output), so `max_tokens` per attempt covers them. **SDK retries:** `maxRetries: 0`, pinned by `ai-client.test.ts`. **Prompt caching:** the request sets no `cache_control`, so there are no cache-write tokens.

**At the cap's edge, real database, a fake client that waits 300 ms and answers each request at its worst case** (`worstCase(request)`: a refusal and a rescue at $5/$25, one token per byte, which settles at 814,980 µ$), seed catalog plus 300 toppings, so each call reserves **834,980 µ$**, more than five times the old constant:

| Run | With the lock | Without the lock |
| --- | --- | --- |
| 2 requests, room for 1, 10 rounds | 1 call each round, month after settling $4.98 | 2 calls in 10 of 10 rounds, month $5.79 |
| 20 requests, room for 1, 5 rounds | 1 call each round, month $4.98 | 10 calls each round, month **$12.31** |
| 20 requests, room for 3, 5 rounds | 3 calls each round, month $4.94 | 8 to 10 calls, month up to $10.64 |
| 12 requests from an empty month, 3 rounds | 5 calls (5 × $0.835 = $4.17), month $4.07 | 10 calls, month $8.15 |
| 20 concurrent `AiBudget.reserve` of 834,980 µ$, room for 1 | 1 granted | 10 granted |

With the lock the month's rows never passed $5.00 in 23 rounds, and no reservation was admitted beyond the room. The author's own large-catalog test also passes. Under the old constant the same catalog would have admitted a $0.16 reservation for a call that can cost $0.81.

- **The seed catalog still calls the model** when the budget allows: all ten fixture cases and the edge test pass (the integration suite, 336 tests).
- **A cost above its reservation** is recorded and logged as an error: `ai.service.ts:144-147`; the author's test is red under R07 (log removed) and R08 (`settle` capped at the reservation).
- **`docs/architecture.md:290-294`** reports the departure from §9.4's fixed $0.16 with the new figures ($0.227 for the seed request, at least 22 calls for $5, §13's 31 at $0.16).

## 2. S2

- My case again (159 characters, then 🥗): `200`, `source: "model"`, each reason 159 characters and well formed, **1** cache row, well formed; `AiBudget.settle` called **once**; the usage row `model`, 34,000 µ$.
- A cache write that fails for another reason (the `key` column narrowed to `varchar(8)`, so the upsert fails with a Prisma error, not the author's `CHECK`): `200`, `source: "model"`, 0 cache rows, logged `ai_cache_write_failed error=PrismaClientKnownRequestError`, `settle` called **once**, one usage row at 34,000 µ$.
- R09 and R10 turn the author's tests red.

## 3. N4

The HTTP test now creates the users first and fires both requests together (`bowl-suggestions.int.test.ts:340-341`). With the lock removed it turned red in 3 of 5 runs and stayed green in 2 (R11). It catches the break most of the time, not always; the service test still pins the lock every time (N12).

## 4. N5 and N6

The old M11 now turns both `ai-client.test.ts` tests red (R12), and the old M09 turns the new repair test red (R13).

## 5. N8

- `smoke.command.ts` now only parses the config, builds the client with `aiClientProvider.useFactory(config)` (the app's key, `https://api.anthropic.com`, as before), stops unless both variables are set, calls `runSmoke` and prints. `runSmoke` (`smoke.ts`) wraps that client to record the response and `AiBudget.reserve` to record its own reservation, and makes one `AiService.suggest` call, so at most one model call. No workflow, root script or test runs the command; the new test imports `runSmoke` and passes the fake client.
- The checks pass for a refusal followed by a rescue at another price, read the row of their own reservation (R16, R17 red), and name `calledTheModelOnce` on a cache hit.
- `smoke.int.test.ts`: 3 passed, **0** outbound requests (above).
- Two of its checks are not pinned (N13).

## 6. Nothing else moved

- The diff holds the six commits' 12 files and no package file. No comment was added outside the keep list: every added comment is a doc comment on an exported symbol (`API_ADDED_INPUT_TOKENS`, `reservationFor`, `runSmoke`, `worstCase`, `AiBudget.reserve`).
- Live scenario with no key: pass, 6 of 6, 0 outbound requests (below).
- The body is 37 lines, 22 non-empty lines of the author's own text, with the fixed headings in order. Its figures match mine: 2,766 changed lines without the lockfile and the migration (1,677 of them tests, fixtures and the snapshot), 958 unit tests, 336 integration tests, $0.227, 22 calls.
- **CodeRabbit** was asked at 06:07 UTC and did not review this head: its comment says "Review limit reached", and its check on `f2598b3` is `skipped` ("manual review required for this OSS repository"). There are no findings on this head to class.

## Blockers

None.

## Should fix

**S3. The bound and the recorded cost leave out the 1.1× price of US-only inference.** `suggestionRequest` (`apps/api/src/modules/ai/ai-prompt.ts:82-112`) sends no `inference_geo`, so the API uses the workspace's `default_inference_geo`. Anthropic's data-residency page: "`default_inference_geo`: Sets the fallback geo when `inference_geo` is omitted from a request", and US-only inference "is priced at 1.1x the standard rate across all token pricing categories". Workspaces that had the old global-routing opt-out were migrated to `default_inference_geo: "us"`. `reservationFor` (`ai-pricing.ts:37`) and `usageOf` (`ai-pricing.ts:69`) both price at the table's global rates. If Kane's workspace defaults to `us`, every call costs 10% more than it is recorded at, and the month can reach $5.50 while `ai_usage` shows $5.00; the worst case also passes its reservation (seed: 227,080 × 1.1 = 249,788 µ$). It depends on a console setting the repository cannot see, which is why it should not be left to chance. Fix: send `inference_geo: "global"` in the request (SDK 1.23.0's beta params have it; a workspace that allows only `us` then answers 400, which settles at $0 and serves the solver), or price both the bound and `usageOf` at 1.1× when `usage.inference_geo` is `us`.

## Notes

N1, N2, N3, N7, N9 and N10 of the first review stand, recorded by the coordinator for plan PR 20 and the housekeeping pull request.

**N11. Two terms of the bound are not pinned by a test.** `API_ADDED_INPUT_TOKENS` set to 0 (R03), or the rescue not reading the first attempt's output (R05), leaves every test green: the tests compare the bound with `worstCase`, which has no allowance, and the allowance alone (2 × 2,000 tokens at $5) is larger than the rescue's read of 3,000 output tokens at $5, so either term can go without a test noticing. The bound is right today (my byte comparison above); a test that compares `reservationFor` with the SDK's captured body plus the allowance, at both attempts, would keep it so. `ai-pricing.ts:6`, `:38`.

**N12. The HTTP lock test still races.** `bowl-suggestions.int.test.ts:334-344` turned red in 3 of 5 runs with the lock removed. Firing more than two requests (my probe's 20 were red every round) would make it deterministic. The service test pins the lock.

**N13. Two of `ai:smoke`'s checks can never fail in a test.** `smoke.ts:73` (`costAtMostReservation`) and `:75` (`everyAttemptModelPriced`) survive being made always true (R14, R15): the three smoke tests cover two passing runs and a cache hit. They matter only for Kane's manual run. Also, `costIsEachAttemptsTokensTimesItsModelsPrice` (`:78`) compares the row with `usageOf` of the same response, which is the function that wrote the row, so it checks that the row was settled, not the prices (those are pinned by `ai-pricing.test.ts`).

## Live scenario (no key, `db:reset` first, dummy `ANTHROPIC_AUTH_TOKEN` and `ANTHROPIC_BASE_URL` in the API's environment, every non-local `fetch` recorded and blocked)

| Condition | Expected | Actual | Result |
| --- | --- | --- | --- |
| source | fallback | fallback | pass |
| bowls | 1 to 3 | 2 | pass |
| kcal of each bowl | 560 to 640 | 600, 600 | pass |
| ingredients tagged seafood | 0 | 0 | pass |
| statuses of requests 1 to 3 | 200, 200, 200 | 200, 200, 200 | pass |
| status of the 4th request in the minute | 429 | 429 | pass |

Scenario: pass. One `ai_fallback_only reason=ANTHROPIC_API_KEY_not_set` line; the recorder loaded in 4 processes and saw 0 requests; the API was stopped and its port is free. The extra probes gave the same answers as on `311f08b` (610 and 613 judged against 600 and 625, the empty `fallback` with every base excluded, `400` for text in a locale, diet or exclude, `401` signed out). [Live log](https://github.com/KaneNguyen03/poke-life/tree/cd6f3dbf83324a6031e4a9b4db223945bb1ff449/pr/82/f2598b3/live-20261223T062933Z) · [review logs, with the probes and each break's output](https://github.com/KaneNguyen03/poke-life/tree/d41056a0a4bc426ce06301d5c185878075f454a3/pr/82/f2598b3/review-20261223T062950Z)

## Not verified

- With a real call only (Kane's `ai:smoke`, or `count_tokens`): how many tokens the API adds for the format (the 2,000 allowance), the tokens per byte of these requests, which model `fallbacks: "default"` picks for Claude Opus 5.5 (`allowed_fallback_models`), whether a declined attempt's input is billed, and Kane's workspace `default_inference_geo` (S3).
- The e2e suite and the planted runs, which I left to CI on this head.

```json
{
  "verdict": "pass with conditions",
  "commit": "f2598b35e43dba1b26dbff2cccd464f79bfe2b55",
  "findings": [
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "The bound and the recorded cost leave out the 1.1x price of US-only inference, which a workspace default applies because the request sets no inference_geo",
      "evidence": [
        { "file": "apps/api/src/modules/ai/ai-prompt.ts", "line": 82 },
        { "file": "apps/api/src/modules/ai/ai-pricing.ts", "line": 37 },
        { "file": "apps/api/src/modules/ai/ai-pricing.ts", "line": 69 },
        { "link": "https://platform.claude.com/docs/en/manage-claude/data-residency" }
      ]
    },
    { "id": "N11", "severity": "note", "title": "The bound's 2,000-token allowance and the rescue's read of the first output are not pinned (R03, R05 survive)", "evidence": [{ "file": "apps/api/src/modules/ai/ai-pricing.ts", "line": 6 }] },
    { "id": "N12", "severity": "note", "title": "The HTTP lock test is red in 3 of 5 runs with the lock removed", "evidence": [{ "file": "apps/api/test/ai/bowl-suggestions.int.test.ts", "line": 334 }] },
    { "id": "N13", "severity": "note", "title": "Two ai:smoke checks survive being made always true; the cost check compares the row with the function that wrote it", "evidence": [{ "file": "apps/api/src/modules/ai/smoke.ts", "line": 73 }] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope --pr 82 exits 0; the six commits touch 12 files in the section or already explained, and no package file" },
    "tests_added": { "result": "pass", "reason": "each fix has a test; 12 of 17 breaks of the new code red, the survivors are N11 to N13" },
    "failing_first": { "result": "pass", "reason": "the author's comment shows each new test red on the commit before its fix and green after, with the command and the failing lines" },
    "no_comments": { "result": "pass", "reason": "every added comment is a doc comment on an exported symbol" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over origin/main..HEAD clean; no package file, no env file; the saved logs hold no address, port, key or model endpoint" },
    "live_scenario": { "result": "pass", "reason": "6 of 6 rows on f2598b3 with no key and dummy ambient variables; 0 outbound requests" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request: plan-scope prints Route: plan PR 19" }
  }
}
```

Verdict: pass with conditions

