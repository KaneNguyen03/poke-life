# Review 6473571238 on #82

- Reviewed commit: `311f08badee030c33bb4a9a9a7dce7690e0c8d56`
- Submitted: 2026-12-23T05:07:27Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/82#pullrequestreview-6473571238

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 311f08badee030c33bb4a9a9a7dce7690e0c8d56, run in a fresh scratch clone of that commit merged with `main` `b09ccba` (a no-op merge) on codebox.

**Pass with conditions.** Every check is green at this head, the advisory lock holds the cap under real concurrency, the client goes only to `https://api.anthropic.com` with the app's own key, and the live scenario passes with no key; two defects remain: the fixed $0.16 reservation does not bound a call whose prompt is larger than about 2,778 input tokens (S1), and a model name or reason cut through an emoji makes the paid answer end in a 500 (S2).

No model was called. Every command ran with every `ANTHROPIC_*` variable of my session removed; where an item asked for them, `ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_BASE_URL` and `ANTHROPIC_CUSTOM_HEADERS` were set to dummy values. `ai:smoke` was read, never run.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0, `git status` clean |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0: 11 + 203 + 132 + 609 = 955 passed (and 99 + 18 `node --test`) |
| Build, then lint again | `npm run build`, `npm run lint` | exit 0, exit 0 |
| Database | `npm run db:reset` | exit 0 |
| Migration | `npx prisma migrate deploy && npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` | exit 0, "No difference detected." |
| Integration | `npm run test:int -w @poke-life/api` | exit 0: 31 files, 328 passed |
| e2e | `npm run test:e2e` | exit 0: 22 passed |
| Guards self-test | `node scripts/guards/guards.test.mjs` | exit 0, 94/94 |
| Module table | `node scripts/guards/module-table.test.mjs`, `node scripts/guards/module-table.mjs` | exit 0, exit 0 (15 rows match) |
| Doc links, defect register | `node scripts/guards/doc-links.mjs --list`, `node scripts/guards/defect-register.mjs` | exit 0, exit 0 |
| Planted self-test | `node evals/planted/run.test.mjs` | exit 0, 31/31 |
| Planted case | `node evals/planted/run.mjs --only p72-lint-module-edge-ai` | exit 0, `CAUGHT` with `Module "ai" may not import module "orders" (design §6.6)  poke/module-boundaries` |
| Planted case, rule off for `ai` | the same, with `{ files: ['src/modules/ai/**'], rules: { 'poke/module-boundaries': 'off' } }` in `apps/api/eslint.config.js` (uncommitted) | exit 1, `SURVIVED p72-lint-module-edge-ai` |
| Scope | `node scripts/guards/plan-scope.mjs --pr 82` | exit 0: `Route: plan PR 19`, 8 paths outside the section, each explained in `## Scope` |
| Title | `PR_TITLE='feat(ai): bowl suggestions API' node scripts/guards/pr-title.mjs` | exit 0 |
| Audit | `npm audit --omit=dev --audit-level=high` | exit 0 (one low, `minimatch`, not from this change) |
| Secrets | `gitleaks git . --redact -c .gitleaks.toml --log-opts=origin/main..HEAD`, `scripts/guards/no-env-files.sh .` | exit 0 "no leaks found", "no tracked env file" |
| CI at this head | check runs of `311f08b` | all 22 jobs `success`: agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit; CodeRabbit `success` (review on `311f08b`) |
| Live scenario | the plan's, below | pass, 6 of 6 rows |

**The merged lockfile.** `npm ls mysql2 @anthropic-ai/sdk` prints `@anthropic-ai/sdk@1.23.0` and `mysql2@3.25.0 overridden`. All 603 `resolved` URLs are `https://registry.npmjs.org` (plus the 5 workspace links). A three-way comparison of the `packages` maps (merge base `125a22e`, the author's `0a128ad`, `main` `b09ccba`, this head) gives 0 mismatches: the head holds the author's 9 changed entries (`apps/api`, `@anthropic-ai/sdk`, `@babel/runtime`, `@opentelemetry/api`, `@stablelib/base64`, `fast-sha256`, `json-schema-to-ts`, `standardwebhooks`, `ts-algebra`) plus #83's 2 (`mysql2`, `named-placeholders`), and nothing else; the top-level fields equal both sides.

**The SDK.** `npm view @anthropic-ai/sdk@1.23.0`: published 2026-12-18T18:51Z, not deprecated, not a prerelease (`latest` is 1.25.0), and `dist.integrity` `sha512-R0eEORr+…JxJad9A==` equals the lockfile's.

### The door (with dummy ambient variables)

Run against the app's own provider and the real SDK, with `globalThis.fetch` replaced before the SDK loads and a local listener standing in for the ambient base URL:

```
case 1: ANTHROPIC_API_KEY unset, ambient token, base URL and custom headers set to dummies
  key=undefined: AI_CLIENT is null (no SDK client built)
  key="": AI_CLIENT is null (no SDK client built)
  key="   ": AI_CLIENT is null (no SDK client built)
  requests sent: 0, local listener hits: 0
case 2: ANTHROPIC_API_KEY=dummy-app-key, same ambient dummies
  client options: {"baseURL":"https://api.anthropic.com","apiKey":"dummy-app-key","authToken":null,"maxRetries":0,"timeout":60000}
  request: {"url":"https://api.anthropic.com/v1/messages","headers":{"anthropic-beta":"server-side-fallback-2026-07-01","anthropic-version":"2026-10-21","authorization":"Bearer dummy-app-key"}}
  ANTHROPIC_CUSTOM_HEADERS restored after construction: true
  requests sent: 1, local listener hits: 0
contrast: a bare `new Anthropic()` in the same environment
  bare request: {"url":"<local-listener>/v1/messages","headers":{…,"authorization":"Bearer dummy-ambient-custom","x-api-key":"dummy-ambient-x-api-key"}}
```

So the client uses `https://api.anthropic.com` and sends the app's key as `Authorization: Bearer`, never the ambient token, base URL or custom headers; the contrast shows the dummies were live. In SDK 1.23.0 a credential passed in code makes the constructor skip `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` and the profile chain (`client.js`, "A credential passed in code is the client's only one"), and an explicit `baseURL` wins over `ANTHROPIC_BASE_URL`. The only other reads of an Anthropic variable in the repository are `config.schema.ts` (`ANTHROPIC_API_KEY`, through `parseEnv`) and `ai-client.ts:24-29` (`ANTHROPIC_CUSTOM_HEADERS`, removed and restored around construction). In the live run below, a preload recorded every `fetch` of the API processes: 0 calls.

### Money

| Limit | How tested | Result |
| --- | --- | --- |
| Cap reached | the author's test ($4.840001 spent) and M22, M23 below | fallback, client never called, a `capped` row; M22 (`>` to `>=`) and M23 (reservation 1 µ$) red |
| Cap missing, zero, not a number, with a key | `config.schema.ts` parse cases and the int test "with a client but no budget"; M15, M25 | never called; M15 (`usd >= 0`) and M25 (missing cap as no cap) red |
| Limits before the cache | M24 (count moved after the cache hit) | red: "the 4th is 429 though the cache would serve it" |
| Each limit at its edge | M28 (4/min), M29 (IP limit keyed by user), M30 (301/day) | each red |
| The edge with concurrent requests | my own test, with and without the lock (item 6 below) | with the lock the month's rows never passed $5.00 in 48 rounds |
| The month's turn | `ai-budget.ts:34` uses the app's `Clock` and `Date.UTC`: the calendar month in UTC, whatever `TZ` is; M34 (local midnight) under `TZ=Asia/Ho_Chi_Minh` | red: "counts only the current calendar month (UTC)". For Kane the month turns at 07:00 on the 1st, Vietnam time |

### Breaks (each applied alone in the clone, the command run, then reverted; all 36 reverted clean)

Domain (`npx vitest run src/solver.test.ts src/repair.test.ts`), unit (`npx vitest run --project unit src/modules/ai src/modules/config`) and integration (`npx vitest run --project int test/ai/bowl-suggestions.int.test.ts`):

| # | Change | Result |
| --- | --- | --- |
| M01 | `isOnTarget` `<=` to `<` | killed |
| M02 | tolerance floor 40 to 39 | killed |
| M03 | solver's final pick no longer requires on target | killed |
| M04 | solver ignores `isAvailable` | killed |
| M05 | later bowls may reuse proteins | killed |
| M06 | category minimum ignored | killed |
| M07 | repair up to 4 portions | killed |
| M08 | repair adjusts sauces | killed |
| M09 | repair keeps the farthest on-target variant | **survived** (N6) |
| M10 | an on-target bowl reported as repaired | killed |
| M11 | `ANTHROPIC_BASE_URL` constant set to another host | **survived** (N5) |
| M12 | `authToken: null` removed | **survived**: equivalent in SDK 1.23.0, which reads no ambient credential once `apiKey` is passed |
| M13 | `baseURL` option removed | killed |
| M14 | ambient `ANTHROPIC_CUSTOM_HEADERS` kept | killed |
| M15 | a zero budget is a budget | killed |
| M16 | unknown model priced at the lowest rate | killed |
| M17 | only the last attempt priced | killed |
| M18 | a `max_tokens` answer accepted | killed |
| M19 | diet ignored in the candidates | killed |
| M20 | vegan conflict reads the `vegetarian` tag | killed |
| M21 | request schema `strictObject` to `object` | killed |
| M22 | cap check `>` to `>=` | killed |
| M23 | reservation 1 µ$ | killed |
| M24 | limits counted after the cache | killed |
| M25 | missing cap treated as no cap | killed |
| M26 | a timeout settles at $0 | killed |
| M27 | a status-coded failure keeps $0.16 | killed |
| M28 | 4 a minute per user | killed |
| M29 | IP limit keyed by user | killed |
| M30 | 301 a day in total | killed |
| M31 | `ai_usage` FK `RESTRICT` (migration) | killed: the cleanup test |
| M32 | `ai_usage` FK `CASCADE` (migration) | killed: the cleanup test |
| M33 | fallback answers cached | killed |
| M34 | month from local midnight, `TZ=Asia/Ho_Chi_Minh` | killed |
| M35 | cache key without the diet | killed |
| M36 | advisory lock removed (the author's file) | killed by the service test only; the author's two-request HTTP test stays green |

33 of 36 killed. No test reads its expected value from the code under test, except the base URL (N5).

## Blockers

None.

## Should fix

**S1. The fixed $0.16 reservation does not bound a call, so the month can pass the cap.** `apps/api/src/modules/ai/ai-pricing.ts:6` reserves `160_000` µ$ for every call, while `ai-prompt.ts:102` puts every candidate into the request with no bound on its size. At the implemented rates, a refused first attempt and a rescue, each with 3,000 output tokens, cost `9 × input + 135,000` µ$, which passes 160,000 µ$ once each attempt reads more than 2,778 input tokens. `ai-budget.ts:41` checks only the fixed reservation, and `settle` then records the larger real cost, so a call admitted at the cap's edge can take the month past it (at 4,000 input tokens, by 11,000 µ$ per call in flight). With the seed catalog it is not reached: the 600 kcal, `no-seafood` request is 4,269 characters of system prompt, message and schema for 16 candidates, well under 2,778 tokens; a catalog that grows by a few dozen ingredients reaches it. CodeRabbit raised the same point. Fix: bound the request (for example by its length, or the candidate count) and serve the solver when the bound's worst case passes the reservation, or reserve the computed worst case instead of the constant. The Anthropic workspace limit of design §9.4 remains the backstop; I could not see whether it is set.

**S2. A model name or reason cut through an emoji turns a paid answer into a 500.** `apps/api/src/modules/ai/ai.service.ts:160-161` cut the model's text with `.slice(0, MAX_SUGGESTION_TEXT)`, which can keep half of a surrogate pair; `ai.service.ts:166` then writes the view to the `jsonb` cache, and Postgres refuses it. Shown in a scratch test with the fake client (a reason of 159 characters, then 🥗): the response is `500 INTERNAL`, the call is settled as paid (`model`, 34,000 µ$), and nothing is cached, so a retry calls the model again. Postgres alone: `select '{"r":"\ud83e"}'::jsonb` gives `ERROR: invalid input syntax for type json … Unicode low surrogate must follow a high surrogate`. It needs a model text over 160 characters with an astral character across the cut, so it is rare, but the customer sees an error for an answer that was paid for. Fix: cut on a code point boundary (drop a trailing high surrogate after the slice), and do not fail the request when the cache write fails after `settle`. CodeRabbit raised both halves.

## Notes

**N1. The ingredient read bypasses `catalog` (item 1).** `ai.service.ts:93` reads `prisma.ingredient` directly. That is a read, so rule 5 of `docs/architecture.md` (a module writes only its own tables) is not broken, and lint cannot see it (Prisma is infrastructure), but design §6.6 has modules "talk through exported services" and gives `ai` the edge `catalog`; `orders` follows it (`order-placement.ts:106` calls `this.catalog.ingredients()`). The design would have `CatalogService` expose the available ingredients with `tags` and `updatedAt` (or a catalog version), which needs a path outside plan 19's list. The departure is written in `docs/architecture.md`, and the rows read are the same ones `CatalogService` reads, so prices and kcal agree with checkout.

**N2. The target is rounded to 25 kcal before the tolerance (item 2).** `ai.service.ts:92`. A customer who asks for 610 is judged against 600 (560 to 640), and one who asks for 613 against 625 (585 to 665), not against their own ±40 (570 to 650; 573 to 653). Live, with no key: 610 gave two bowls of 600 kcal, 613 gave one of 625 kcal whose reason reads "625 kcal, for a 625 kcal target." The solver picks the exact rounded target, so its answers stay inside the asked tolerance; a model or repaired bowl can be up to 12.5 kcal outside it. The design's own cache key (§9.4) already serves a 600 answer to a 612 request, so the departure is consistent and reported. PR 20's slider in steps of 25 would remove it.

**N3. No valid bowl gives `200 {"source":"fallback","suggestions":[]}` (item 4).** Live, with every base excluded. The contract allows it and says so (`packages/contracts/src/ai.ts:30`, `suggestions: z.array(...).max(3)`), but design §9.1 says 1 to 3 and plan PR 20's section names no empty state. With the seed catalog and diet chips only (PR 20 has no excludes) every target from 300 to 1200 has a bowl (vegan 1200 gave one of 1200 kcal), so PR 20 meets it only if the catalog shrinks; its panel should still render the empty case.

**N4. The two-request HTTP test does not overlap its requests (item 6).** `apps/api/test/ai/bowl-suggestions.int.test.ts:208-211` awaits `client.user()` inside the array given to `Promise.all`, so the second request starts after a database insert; that is why it stays green with the lock removed (M36). The lock is pinned by the service test. My test creates the users first, then fires the requests (results under item 6).

**N5. The base URL tests read their expected value from the code under test.** `apps/api/src/modules/ai/ai-client.test.ts:72` and `:120` expect `ANTHROPIC_BASE_URL` imported from `ai-client.ts:14`; M11 (the constant set to another host) stays green. The ambient variable is still pinned (M13 red), so this only lets the constant drift. Expect the literal `https://api.anthropic.com`. CodeRabbit raised it.

**N6. "Closest to the target" in the repair is not pinned.** `packages/domain/src/repair.ts:53` keeps the closest on-target variant, as its doc comment and the test title at `repair.test.ts:45` say, but M09 (keep the farthest) stays green. The result is still on target, so no customer sees a wrong bowl.

**N7. Without a key, cached model answers are still served as `source: "model"`.** `ai.service.ts:100` returns a cache hit before it checks for a client, so for up to 24 hours after a key is removed the UI would not show the "offline suggestions" badge. No call is made. CodeRabbit raised it.

**N8. `ai:smoke`'s own checks (item 11).** `apps/api/src/modules/ai/smoke.command.ts:59-62` prices the summed tokens at the served model's rate, so a refusal followed by a rescue at another price fails the check although `usageOf` is right; `:44` and `:57` take the latest row and a row count, not the row of its own call, so a cache hit fails it loudly and another writer on the same database could satisfy it. CodeRabbit raised both. They matter only for Kane's manual run.

**N9. An ambient `ANTHROPIC_API_KEY` beats `.env`.** `.env.example:29-30` give a fresh checkout `ANTHROPIC_API_KEY=` and `AI_MONTHLY_BUDGET_USD=5`, and Node's `--env-file-if-exists` keeps a variable the shell already has, so a dev or e2e API started from a shell that carries `ANTHROPIC_API_KEY` is live with a $5 cap. On this host, agent sessions carry `ANTHROPIC_AUTH_TOKEN` and `ANTHROPIC_BASE_URL`, which the app ignores, not `ANTHROPIC_API_KEY`, so nothing is hit today. PR 20 runs Playwright's API with the inherited environment (`playwright.config.ts:50`); setting `ANTHROPIC_API_KEY: ''` there would make its e2e and live runs keyless by construction.

**N10. `ai_usage` keeps a keyed IP hash forever (item 7).** After a sandbox's cleanup a row keeps `ip_hash` (an HMAC of the IP, or of the IPv6 /64, under a key derived from `JWT_SECRET`, `ai.service.ts:37-42`), the model, tokens, cost, outcome and time; `user_id` is null. Nothing reads `ip_hash` and nothing deletes the rows. It does not identify a person without the server's secret, but with it an IPv4 address can be recovered by trying all of them. Design §6.5's privacy paragraph lists what cleanup removes and does not mention these rows.

## The author's departures, one by one

1. **Ingredients through `prisma`:** a read outside the edge the design gives, not a broken lint rule; see N1.
2. **Rounding:** judged against 600 for 610, 625 for 613; up to 12.5 kcal outside the asked tolerance on the model path; see N2.
3. **Only model answers cached:** yes. Every request, fallback or not, counts against the four limits before the cache (M24 red). A fallback caused by no key or the cap never calls the model; a fallback caused by a failed model answer is not cached, so the same request calls the model again next time, inside the limits and the cap.
4. **Empty `fallback`:** PR 20 receives `200 {"source":"fallback","suggestions":[]}`; the contract says so, design §9.1 does not; see N3.
5. **Timeout keeps $0.16, a status settles at $0:** no undercount path found. A status-coded error (`APIError` with `status`) is the API refusing the request; a timeout or lost connection is `APIConnectionError` with `status` undefined (SDK `core/error.js`) and keeps 160,000 µ$ (M26, M27 red). The reservation is settled only after `create` returns or throws, never released earlier. A crash between the call and `settle` leaves the `error` row at 160,000 µ$, dated when it was reserved. The one way the record can be low relative to the cap is S1's (a real cost above the reservation), and it is recorded at its real cost. Whether a status-coded failure is never billed is Anthropic's rule, which I cannot verify without a call.
6. **The lock (my own break, real database, a fake client that counts its calls and waits 300 ms):**
   - With the lock: 2 requests with room for 1, 10 rounds: 1 call each; 20 requests with room for 1, 5 rounds: 1 call each; 20 with room for 3: 3 calls each; 33 from a month with room for 31: 31 calls (one round made 33 calls because early calls settled at $0.034 and freed room; the month's rows peaked at $4.07). The month's rows never passed $5.00.
   - Without the lock: 2 requests with room for 1: both called in 8 of 10 rounds, the month's rows at $5.16, **$0.16 over**; 20 requests with room for 1: 10 calls in 4 of 5 rounds, rows at $6.44, **$1.44 over**; 20 with room for 3: 9 or 10 calls, up to $1.12 over; 33 from an empty month: 33 calls, **$0.32 over**; 20 concurrent `AiBudget.reserve` with room for 1: 9 granted. The overrun per burst stopped at 10 calls in my runs, which matches node-postgres' default pool of 10 that `PrismaService` leaves unchanged.
   - So the lock is needed and works; the HTTP test does not show it (N4), the service test does.
7. **`SET NULL`:** the month's spend is summed over all rows whatever their user (`ai-budget.ts:37-40`), so it still counts; a sandbox whose customer used the endpoint is removed (the author's cleanup test, red under M31 `RESTRICT` and M32 `CASCADE`); a row keeps the keyed IP hash (N10).
8. **The SDK:** published, stable, integrity equal (above). Against 1.23.0's own types: `model: 'claude-opus-5-5'` is in `Model`; `output_config.effort: 'low'` is in `BetaOutputConfig.effort`; `max_tokens: 3_000` is a `number`; `output_config.format` is `{ type: 'json_schema', schema }` built by `betaZodOutputFormat` with the ids as an `enum`; `fallbacks: 'default'` is `BetaFallbacksParam`; `betas: ['server-side-fallback-2026-07-01']` is in `AnthropicBeta`; the call is `client.beta.messages.create`, and typecheck passes. Differences from design §9.3: the price table is a constant in code (`ai-pricing.ts:14`), not config; `maxRetries: 0`, a 60 s timeout, `authToken: null` and the removal of `ANTHROPIC_CUSTOM_HEADERS` are additions. The PR body reports the price table, the auth token and no retries; the 60 s timeout is not reported (a slow call that times out keeps its $0.16 and gets the solver).
9. **Prices per attempt:** `usageOf` sums every iteration, the declined one included (M17 red); an iteration with no model is priced at `response.model`, which in a rescue is the fallback's higher rate; a model missing from the table is priced at the table's highest rate. So the record can only be too high, except for a fallback model dearer than $5/$25 (the design names none) and cache tokens, which `usageOf` ignores and which are 0 because the request sets no `cache_control`.
10. **Size:** true. 2,523 changed lines; without the lockfile (82) and the migration (29), 2,412; of these, 1,392 are tests, fixtures and the snapshot, and 1,020 are code, docs and configuration.
11. **`ai:smoke`:** `npm run ai:smoke -w @poke-life/api` runs `dev-env.mjs` (this checkout's database), then `node --env-file-if-exists=../../.env` on `smoke.command.ts`. It parses the process environment (a shell variable wins over `.env`), stops unless both `ANTHROPIC_API_KEY` and `AI_MONTHLY_BUDGET_USD` are set, loads `customer@dev.poke` from the dev seed, and calls `AiService.suggest` once for `{targetKcal: 600, diet: ["no-seafood"], locale: "en"}`. Unless the cache answers or the cap refuses, that sends one `POST https://api.anthropic.com/v1/messages` with that key as `Authorization: Bearer`, the 16-candidate prompt and the beta header, and writes `ai_usage` in that database. No workflow, root script or test names `ai:smoke`; it cannot start without both variables. See N8 and N9.

## Other checks

- **Right bowls.** For all ten fixtures every returned bowl equals `quoteBowl` and uses candidates only (the author's `expectBowls`; M03, M04, M18, M19, M20 red). Diet tags and `exclude` filter the candidates before the solver and the schema's `enum` (M19, M20 red; the excluded-ingredient test). An ingredient made unavailable during the call can still appear in that one answer: the candidates are read once, before the call, and nothing re-reads them after it; checkout's own `quoteBowl` then refuses the bowl, and the cache key changes with the catalog, so the stale answer is not served again.
- **No user text in the prompt.** The request schema is a `strictObject` with `targetKcal` (int), `exclude` (UUIDs), `diet` and `locale` (enums). Live: a locale, a diet and an exclude carrying text, and the extra keys `note` and `name`, each gave `400 VALIDATION_FAILED`. The snapshot (`__snapshots__/ai-prompt.test.ts.snap`) holds only the server's system text, the target, the tolerance, the language name and the candidates' id, catalog name, category, kcal and maximum portions.
- **Who may call.** Signed out: `401 UNAUTHENTICATED` (live and the matrix). A customer of sandbox A and one of sandbox B asking the same thing share one cache entry: one model call, the same body, and the body names neither user nor sandbox; that is right, because the catalog is global and the answer holds catalog data only. `ai_usage` is served by no route.
- **Migration.** `migrate diff` clean; its comment lines are exactly Prisma's `-- CreateTable` (2), `-- CreateIndex` and `-- AddForeignKey`.
- **Logs.** The author's 24 files under `qa-logs` `pr/82/` (8 build, 16 live): 0 IP addresses, 0 host:port, 0 `PORT=` values, 0 keys, 0 Anthropic hosts, 0 `ANTHROPIC_*=` lines, 0 local paths; the one `Datasource` line is masked and the access token is redacted.
- **Scope and hygiene.** The eight paths outside the section each have a reason in `## Scope` that holds. The body is 36 lines (22 non-empty lines of the author's own text) with the fixed headings in order, and its figures match mine (955, 328, 22, 94/94, 31/31, 2,412). Every added comment is a doc comment on an exported symbol, the SDK rule with its link at `ai-client.ts:23`, or Prisma's headers. Decision 23 records Kane's key and the 5 USD cap and nothing more.
- **CodeRabbit** reviewed `311f08b` (review 6473069317, 7 findings): the reservation without an input bound is S1; the surrogate cut and the cache write that fails after a paid call are S2; the circular base URL test is N5; the cached `model` answer without a key is N7; the smoke command's per-attempt price and its evidence are N8. All seven are valid.

## Live scenario (no key, `db:reset` first, dummy `ANTHROPIC_AUTH_TOKEN` and `ANTHROPIC_BASE_URL` in the API's environment)

| Condition | Expected | Actual | Result |
| --- | --- | --- | --- |
| source | fallback | fallback | pass |
| bowls | 1 to 3 | 2 | pass |
| kcal of each bowl | 560 to 640 | 600, 600 | pass |
| ingredients tagged seafood | 0 | 0 | pass |
| statuses of requests 1 to 3 | 200, 200, 200 | 200, 200, 200 | pass |
| status of the 4th request in the minute | 429 | 429 | pass |

Scenario: pass. The API log has one `ai_fallback_only reason=ANTHROPIC_API_KEY_not_set` line; the fetch recorder saw 0 calls; the API was stopped and its port is free. Kane's `ai:smoke` row is not run here. [Live log](https://github.com/KaneNguyen03/poke-life/tree/963a064abe15ee9feb197c9aa1465b40e1ae773b/pr/82/311f08b/live-20261223T050253Z) · [review logs, with the probes and every break's output](https://github.com/KaneNguyen03/poke-life/tree/c7cec92b715ce1b355dd6e9412214a3d916d5796/pr/82/311f08b/review-20261223T050338Z)

## Not verified

- A real model call: structured outputs with `fallbacks: "default"`, real token counts, the real prompt size in tokens (I measured characters; counting tokens needs an API call), and whether a status-coded failure is billed. These are for Kane's `ai:smoke`.
- Whether the Anthropic workspace spend limit of design §9.4 is set.
- Breaks for the `typecheck` and `build` jobs: this PR changes no configuration of either, and both ran green here and in CI.
- The load on codebox stayed between 5 and 16 during the run; no step timed out, so none needed a second run.

```json
{
  "verdict": "pass with conditions",
  "commit": "311f08badee030c33bb4a9a9a7dce7690e0c8d56",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The fixed $0.16 reservation does not bound a call whose prompt passes about 2,778 input tokens, so the month can pass the cap",
      "evidence": [
        { "file": "apps/api/src/modules/ai/ai-pricing.ts", "line": 6 },
        { "file": "apps/api/src/modules/ai/ai-prompt.ts", "line": 102 },
        { "file": "apps/api/src/modules/ai/ai-budget.ts", "line": 41 }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "A model text cut through a surrogate pair makes the jsonb cache write fail: 500 after a paid call",
      "evidence": [
        { "file": "apps/api/src/modules/ai/ai.service.ts", "line": 161 },
        { "file": "apps/api/src/modules/ai/ai.service.ts", "line": 166 },
        {
          "command": "select '{\"r\":\"\\ud83e\"}'::jsonb",
          "output": "ERROR: invalid input syntax for type json; DETAIL: Unicode low surrogate must follow a high surrogate."
        }
      ]
    },
    { "id": "N1", "severity": "note", "title": "Ingredients read through prisma, not CatalogService", "evidence": [{ "file": "apps/api/src/modules/ai/ai.service.ts", "line": 93 }] },
    { "id": "N2", "severity": "note", "title": "Target rounded to 25 kcal before the tolerance: up to 12.5 kcal outside the asked window", "evidence": [{ "file": "apps/api/src/modules/ai/ai.service.ts", "line": 92 }] },
    { "id": "N3", "severity": "note", "title": "Empty fallback is a 200 with no suggestion; PR 20 must render it", "evidence": [{ "file": "packages/contracts/src/ai.ts", "line": 30 }] },
    { "id": "N4", "severity": "note", "title": "The two-request HTTP concurrency test does not overlap its requests", "evidence": [{ "file": "apps/api/test/ai/bowl-suggestions.int.test.ts", "line": 208 }] },
    { "id": "N5", "severity": "note", "title": "Base URL tests read the expected value from the code under test (M11 survives)", "evidence": [{ "file": "apps/api/src/modules/ai/ai-client.test.ts", "line": 120 }] },
    { "id": "N6", "severity": "note", "title": "Repair's closest-variant rule is not pinned (M09 survives)", "evidence": [{ "file": "packages/domain/src/repair.ts", "line": 53 }] },
    { "id": "N7", "severity": "note", "title": "Without a key, cached model answers are still served as source model", "evidence": [{ "file": "apps/api/src/modules/ai/ai.service.ts", "line": 100 }] },
    { "id": "N8", "severity": "note", "title": "ai:smoke's cost and row checks fail a correct rescue and are not tied to its own call", "evidence": [{ "file": "apps/api/src/modules/ai/smoke.command.ts", "line": 59 }] },
    { "id": "N9", "severity": "note", "title": "An ambient ANTHROPIC_API_KEY beats the empty .env line, and .env.example sets a $5 cap", "evidence": [{ "file": ".env.example", "line": 30 }] },
    { "id": "N10", "severity": "note", "title": "ai_usage keeps a keyed IP hash forever and nothing reads it", "evidence": [{ "file": "apps/api/prisma/schema.prisma", "line": 317 }] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope --pr 82 exits 0; the 8 paths outside the section each have a reason in ## Scope that holds" },
    "tests_added": { "result": "pass", "reason": "every new behaviour has a test; 33 of 36 breaks red, the 3 survivors are N5, N6 and an equivalent mutant" },
    "failing_first": { "result": "pass", "reason": "the author's mutations.md shows each new test red under its wrong change (71 of 72 runs) and green without it; the green one is explained and pinned by the service test" },
    "no_comments": { "result": "pass", "reason": "every added comment is a doc comment on an exported symbol, the SDK rule with its link (ai-client.ts:23) or Prisma's migration headers" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over origin/main..HEAD clean, no tracked env file, the author's 24 saved logs hold no address, port, key or model endpoint" },
    "live_scenario": { "result": "pass", "reason": "6 of 6 rows on 311f08b with no key and dummy ambient variables; 0 outbound fetch" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request: plan-scope prints Route: plan PR 19" }
  }
}
```

Verdict: pass with conditions

