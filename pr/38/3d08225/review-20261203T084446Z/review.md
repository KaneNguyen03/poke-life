# Review 6166329770 on #38

- Reviewed commit: `3d08225b0539e1fe6739f5c8664c76e6118913e2`
- Submitted: 2026-12-03T08:44:46Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/38#pullrequestreview-6166329770

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 3d08225b0539e1fe6739f5c8664c76e6118913e2, run in a fresh clone on codebox (`scripts/qa/scratch.sh`), with its own Postgres (`poke-life-clone-598a6f`).

The head is unchanged since the brief. It was level with `main` 8d4f069 when I started. `main` then moved to e86fe5f with harness-only changes (guards, evals, qa scripts, workflows, docs; no path under `apps/` or `packages/`). I merged it into my clone and re-ran lint, `test:int` (22 files, 198 tests, exit 0), `plan-scope` and main's new exists-only guard on that tree: `git merge-tree --write-tree origin/main 3d08225` = `1829a7d`, which is the tree I finished on.

**Verdict: pass with conditions.** Every check passes on this head. The live scenario passes. I found no defect a user or a later PR would hit. Placing an order is atomic, totals and snapshots come from the server, transitions follow §5.4 for each of the 36 pairs, scope holds across sandboxes, and sandbox cleanup with orders works. The conditions are three missing tests for rules that the plan or the design names (S1–S3), each a few lines. For S1 and S2 I made the code change the test should catch: all 124 tests still pass, and my probe fails. S3 is a flow that §5.3 names and the spec skips.

## What I ran

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0 (2 + 191 + 79 + 25 tests) |
| Build, then lint again | `npm run build && npm run lint` | exit 0, exit 0 |
| Database | `npm run db:reset` | exit 0, dev seed (20 ingredients, 10 products, 1 sandbox) |
| Integration | `npm run test:int` | exit 0, 22 files, 198 tests (the PR body's figures) |
| CI on the head | `gh pr checks 38` | 20/20 pass; the `api` job log shows 22 files passed; `plan-scope` routes as plan PR 7 |
| Scope | `node scripts/guards/plan-scope.mjs --pr 38` (8d4f069, and again from e86fe5f) | Route plan PR 7; 32 files, 10 outside, all explained under `## Scope`. No schema, migration, seed or package file changed |
| New guard from `main` | `node scripts/guards/no-exists-only-tests.mjs` on the merged tree | 47 checked, 0 refused |
| Secrets | `gitleaks git . -c .gitleaks.toml --log-opts=origin/main..HEAD` | no leaks; no `gitleaks:allow`; no JWT-shaped literal in the diff (fixtures sign tokens with `AccessTokens`); no tracked `.env` |
| Audit | `npm audit --omit=dev` | 0 vulnerabilities |
| Comments | `git diff -U0 origin/main...HEAD`, every added `//`, `/*`, `*`, `#` line | 22 lines, all `/** */` doc comments on exported API: contracts exports, the `problemSchema.totals` member, the exported `OrderEventInput` and its fields, `OrdersService` and its public `applyEvent`. None is a Should fix |
| CI-job breaks | one break per job the PR touches (below) | 4/4 caught (the `api` job by k01 below) |
| Mutation run | 30 single changes, each run against the PR's own tests (below) | 22 killed, 8 survived (2 of them equivalent) |
| My own probes | two disposable test files written from the design, not from the code (not pushed) | 15/15 pass at this head (run twice); two survivors cross-checked against them |

### Live scenario (plan PR 7), with curl on this checkout's ports

Run as a reviewer: `npm run db:reset`, the API from `npm run dev -w @poke-life/api`, a fresh sandbox through `POST /demo/sandboxes`, and its admin through `admin-session` and then `POST /auth/refresh` in the admin slot.

| Condition | Expected | Actual (from the log) | |
|---|---|---|---|
| Cash order: one custom bowl (rice 1, salmon 2, edamame 1, shoyu 1) and one side (gyoza, 210 kcal) | `PLACED`, `totalKcal` = 705 + 210 = 915 | `201`, `"status": "PLACED"`, `"totalKcal": 915` (bowl line 145,000 ₫ / 705 kcal, gyoza 45,000 / 210, subtotal 190,000, fee 15,000, total 205,000) | pass |
| Admin: `PREPARING` | 200 | `http=200`, events `system PLACED`, `admin PLACED→PREPARING` | pass |
| Admin: then `DELIVERED` | 409 `ORDER_INVALID_TRANSITION` | `http=409`, `"code": "ORDER_INVALID_TRANSITION"` | pass |

Overall: **pass**.

### Extra live checks (same server)

- **Sandbox cleanup with orders present (brief item 7).** Sandbox A had two orders: one with a custom bowl and gyoza, moved to `PREPARING` by A's admin; the other cancelled by its owner. Sandbox B had one order, moved by B's admin. `customer@dev.poke` (a real user) had one order. I set A's `expires_at` to 20 minutes ago and ran `npm run demo:cleanup -w @poke-life/api`, which returned `{"event":"sandbox_cleanup",…,"deleted":1}`.
  - Before: A `users=2 orders=2 lines=4 ingredient_lines=8 events=4 payments=2`, and 2 of those events have an `actor_id`.
  - After: A has 0 of every kind. B is unchanged (`users=2 orders=1 lines=2 ingredient_lines=4 events=2 payments=1`). The real order is unchanged. 2 sandboxes are left: the seed and B.
  - There was no FK error.
- **Cross-sandbox, live.**
  - B's admin lists 1 order, its own, and 0 of A's.
  - B's admin moving A's order: 404 `NOT_FOUND`.
  - B's customer reading A's order: 404.
  - A's admin moving B's order: 404.
- **Idempotency, attacked.**

  | # | Request | Result |
  |---|---|---|
  | 1 | First request | 201 |
  | 2 | Same key and body | 200, same id |
  | 3 | Key in uppercase | 200, same id |
  | 4 | Body with its keys reordered | 200, same id |
  | 5 | Same key, other body | 422 `IDEMPOTENCY_KEY_REUSED` |
  | 6 | Same key from `admin@dev.poke` | 201, new order |
  | 7 | Same key from a sandbox customer | 201, new order (the key is per user, so 3 rows hold it across 3 users) |
  | 8 | Key replayed after the owner cancelled the order | 200, the same order, now `CANCELLED` |
  | 9 | Two concurrent twins | 201 + 200, one row |
  | 10 | Two concurrent requests, same key, different bodies | 201 + 422, one row |
  | 11 | `unitPriceVnd` in a line, or `totalVnd`/`totalKcal` at the top level | 400 (strict) |
  | 12 | `SIMULATED_CARD` | 400 `BAD_REQUEST` |

- **Money.**
  - A wrong `expectedTotalVnd` gives 409 `CART_STALE` with `totals` `{25000, 15000, 40000, 40}`. No other problem carried `totals`.
  - Snapshots of an order did not move after gyoza's price, kcal and name were edited, nor after it was archived.
  - Int4 bounds:
    - A price of 2,147,483,647 at quantity 1: 400.
    - 2^30 × 20: 400.
    - A total of exactly 2,147,483,647: 201.
  - An archived product: 400 `VALIDATION_FAILED`. An unavailable product: 409 `PRODUCT_UNAVAILABLE`.
  - Catalog restored after each probe.
- **Races.**
  - At a 1-minute load below 1, PLACED → PREPARING was raced 2-way × 5 rounds and 5-way × 6 rounds, with no lock harness. Every round gave exactly one 200; the rest were 409 (`ORDER_CONFLICT`, or `ORDER_INVALID_TRANSITION` when a loser read after the winner committed). Each round left `PREPARING v1 events=2`.
  - Eight concurrent places with distinct keys gave 8 × 201, 8 orders, 8 numbers, 16 distinct lines (2 each), 32 ingredient rows and 8 payments, each payment equal to its order's total.

### Breaks per CI job

| Job | Break (one at a time, reverted) | Command | Result |
|---|---|---|---|
| `lint` | `const qaUnused = 1;` in `orders.service.ts` | `npm run lint -w @poke-life/api` | exit 1, `'qaUnused' is assigned a value but never used` |
| `typecheck` | `const qaWrong: number = "x"` in `order-pricing.ts` | `npm run typecheck -w @poke-life/api` | exit 2, `TS2322` |
| `unit` | `145_000` → `145_001` in `order-pricing.test.ts` | `npm test -w @poke-life/api` | exit 1, `× prices the plan's bowl at 145,000 ₫ …` |
| `build` | `./orders.service.js` → `./orders.service.missing.js` in `orders.module.ts` | `npm run build -w @poke-life/api` | exit 2, `TS2307` |
| `api` | k01 (no transaction around the inserts) | `npx vitest run … test/orders …` | exit 1, `orders.atomic` [v1:D1] fails |

### Mutation run

Each change was made alone in the clone and run with `cd apps/api && npx vitest run src/modules/orders src/modules/http src/openapi test/orders test/authz test/demo` (19 files, 124 tests, green at baseline), then reverted. I checked that the 1-minute load was ≤ 4 before each one.

| # | Change | Result | Caught by |
|---|---|---|---|
| k01 | `place` writes without `$transaction` | killed | `orders.atomic` [v1:D1], concurrent twins |
| k02 | `version` dropped from the `updateMany` where | **survived, equivalent** | `status` is still in the where, and the §5.4 graph has no cycle, so a lost race still updates 0 rows |
| k02b | `status` and `version` both dropped | killed | five concurrent PREPARING |
| k03a | request hash ignores `address` | **survived** | S1 |
| k03b | request hash ignores `expectedTotalVnd` | **survived** | S1 |
| k03c | request hash ignores `note` | **survived** | S1 |
| k03d | request hash ignores `paymentMethod` | **survived** | S1 |
| k04a | owner `GET /orders/:id` without `userId` | killed | authz matrix, `sandbox.scope` |
| k04b | owner cancel without `userId` | killed | authz matrix, `sandbox.scope` |
| k04c | owner list without `userId` | killed | `sandbox.scope` B-reads-A |
| k05 | `scopeFor` bypassed on `GET /admin/orders` | killed | `sandbox.scope` |
| k06a | delivery fee added twice to the total | killed | 17 tests, every order placed through the route (CART_STALE) |
| k06b | delivery fee also inside the subtotal | killed | the same 17 |
| k07 | bowl fee added again to a custom bowl | killed | `orders.totals`, `orders.custom-bowl`, `orders.atomic`, `order-pricing` |
| k08 | reason check removed | killed | needs a reason to cancel OUT_FOR_DELIVERY |
| k09 | transition checked against the read scope | killed | authz matrix (seed row) |
| k10 | order `sandboxId` null | killed | `sandbox.scope` |
| k11 | payment amount = subtotal | killed | `orders.totals`, owner cancel |
| k12 | int4 bound removed | killed | `order-pricing` "does not fit a Postgres integer" |
| k13 | int4 bound `>` → `>=` | **survived** | N5 |
| k14 | owner cancel run as the `admin` actor | killed | owner cancel once PREPARING |
| k15 | transition writes no event | killed | five tests |
| k16 | transition event written outside the transaction (`this.prisma` instead of `tx`) | **survived** | S2 |
| k17 | ingredient snapshot price taken from kcal | killed | `orders.totals`, `orders.custom-bowl` |
| k18 | `?status=` ignored | killed | `sandbox.scope` list filter |
| k19 | unavailable product accepted | killed | `orders.custom-bowl`, `order-pricing` |
| k20 | `totals` dropped from the problem | killed | `problem.filter`, `orders.idempotency` |
| k21 | hash without key sorting | killed | `request-hash` |
| k22 | reason not trimmed in `applyEvent` | **survived, equivalent** | the contract's `text()` already trims |
| k23 | reason not trimmed in the contract | killed | OUT_FOR_DELIVERY reason |

The brief's eight named changes are k01, k02, k03, k04, k05, k06, k07 and k08. All are caught except k02, which is equivalent, and the hash (S1).

No test reads its expected value from the code under test. The totals, the §5.4 table (`ADMIN_ROUTE_TABLE`) and the problem codes are literals.

## Blockers

None.

## Should fix

**S1. The request hash is pinned for `lines` only.** `apps/api/src/modules/orders/order-placement.ts:56` hashes the whole body, and that is correct at this head. I checked each field on its own, as my probe below shows. But the only route test of "same key, different body" (`apps/api/test/orders/orders.idempotency.int.test.ts:46`) changes `lines` and the total together. So four single-field narrowings of the hash pass all 124 tests (k03a–k03d), for example `requestHash({ ...body, address: undefined })`. The plan names "request-hash checking" and §6.1 says the same key with a different body returns 422.

If this regresses, a customer can correct the address after a network error and resubmit under the same key. They get 200 and the first order, with the old address, and no error. My probe, at this head:

- Six requests, each with one field changed (`address`, `contactName`, `phone`, `note`, `expectedTotalVnd`, `paymentMethod`), each answer `422 IDEMPOTENCY_KEY_REUSED`.
- With k03a applied, the same probe fails on `address`: `expected { address: '200', …(5) } to deeply equal { …(6) }`: the corrected address was answered 200 with the first order.

Fix: an `it.each` over each top-level field of the body, expecting 422 and one row.

**S2. Transition atomicity is not pinned.** §5.4 says: "A transition runs as one transaction: `UPDATE … WHERE id AND status AND version`, an `OrderEvent` insert, and any payment change." The code does this (`apps/api/src/modules/orders/orders.service.ts:115-122`). But writing the event with `this.prisma` instead of `tx` (k16) passes all 124 tests. PR 8 adds the payment change into this same transaction, so this is v1 D1's shape on the transition side, with nothing to catch it.

My probes, at this head:

- A trigger that refuses the transition's `order_events` insert does **not** tell k16 apart: the throw rolls the update back either way.
- A deferred constraint trigger on `orders` that fails at `COMMIT` does. At this head the transition answers 500, and the order stays `PLACED v0` with 1 event. With k16 applied, the same probe fails with `expected 2 to be 1`: an orphan `PLACED→PREPARING` event is left on an order that is still `PLACED`.

Fix: the COMMIT-failure test, in `orders.transitions`, asserting the status, the version and the event count. PR 8 can extend it to the payment row.

**S3. The sandbox spec does not run the custom-bowl flow before cleanup.** §5.3 says `sandbox.scope.spec` "runs every row-writing flow inside a sandbox, then asserts that cleanup removes it completely." The PR's test (`apps/api/test/orders/sandbox.scope.int.test.ts:127`) places, moves and cancels through the routes, and that is good. But every order it places is soup only, so `order_line_ingredients` is never written: it asserts `ingredients: 0` before and after (`:173`, `:188`). The test also does not check that another sandbox's rows and the seed's rows survive.

PR 5's `sandbox-cleanup.int.test.ts` covers both, but with directly inserted rows, not with this PR's writer. I ran the full case live (above) and it passes, so this is a missing test, not a defect.

Fix: add the plan bowl to `place()` in that test. Then assert that `ingredients` goes from 4 to 0, and that a second sandbox's order and a seed order are unchanged.

## Notes (on the author's departures and the rest)

**N1. Catalog read before the transaction (departure 1).** This is not a real hole, and it is acceptable for this PR.
- The database runs at `read committed` (`show default_transaction_isolation`; the API sets no `isolationLevel`). A plain `SELECT` moved inside the transaction would miss an edit committed between that read and `COMMIT` exactly as the current code does. Only `SELECT … FOR SHARE` on the catalog rows, or `SERIALIZABLE`, would close the window, and either would make an admin's edit wait on checkouts.
- I reproduced the window deterministically: I held the catalog read with a spy, committed the edit, then let the order run on. Making gyoza unavailable gave 201 for the in-flight order at the quoted 40,000 ₫, and 409 `PRODUCT_UNAVAILABLE` for a fresh one. Archiving it gave 201 for the in-flight order, and 400 `VALIDATION_FAILED` for a fresh one.
- What people see: the customer pays the total they confirmed, and the admin sees an order for an item they made unavailable milliseconds earlier. The history is the same as the order having arrived a few milliseconds sooner. Only the real admin can edit the catalog (sandbox admins get `DEMO_READ_ONLY`).
- I read §5.3's "one transaction" as covering the writes, which it does.

**N2. Same key resent during a price change (departure 9).** I reproduced it deterministically:

1. Request A reads the catalog.
2. The soup's price changes from 25,000 to 27,000.
3. Request B, with the same key and body, reads the catalog.
4. A commits: 201, total 40,000.
5. B answers `409 CART_STALE` with `totals.totalVnd` 42,000, although an order with that key and body was committed before B answered.
6. Sending B again gives 200 and A's order. There is one row.

Under §6.1's wording ("the same key with the same body returns the first order") the second request should replay. A double-tapping customer wants the replay. The window needs a real-admin price edit between two in-flight requests' catalog reads, so I would not hold the PR for it.

The risk is in PR 11. If the web answers `CART_STALE` by re-confirming under a **new** key, this race places a second order. Recommendation for PR 11: confirm a `CART_STALE` under the **same** `Idempotency-Key`. A confirm is the same checkout attempt: with the race it gets 422 and can fetch the first order; without the race it places the order (no order exists yet, so a new body under that key is accepted).

**N3. Archived versus unavailable.** An archived product or ingredient gives `400 VALIDATION_FAILED` with `UNKNOWN_PRODUCT` / `UNKNOWN_INGREDIENT` (`order-pricing.ts:64`). An unavailable one gives 409 `PRODUCT_UNAVAILABLE` / `INGREDIENT_UNAVAILABLE`. This is deliberate and tested (`orders.custom-bowl.int.test.ts:63`, `:119`). PR 11's cart must treat both as "remove this item", not only the 409s.

**N4. Event author.** `by` is derived as `actorId === order.userId ? 'owner' : 'admin'` (`order.views.ts:12-14`). An admin moving an order they placed is shown as `owner`. It is reachable only through the API, because an ADMIN cannot use the customer slot. The audit `actorId` is right. Leaving it is fine; the role would need an `order_events` column.

**N5. Int4 boundary not pinned (k13).** At this head a total of exactly 2,147,483,647 is accepted (live: 201), and one more is refused. Only the far side is tested.

**N6. Departures 2–8 and 10.**
- **2.** `DELIVERY_FEE_VND = 15_000` is defined once (`packages/contracts/src/orders.ts:9`). It is exported from the contracts index, which the web already depends on, and used only in `order-pricing.ts` for both the fee and the total.
- **3.** `PRODUCT_UNAVAILABLE` is in the closed list as 409 and is pinned (k19 killed).
- **4.** The web parses problems with the shared strict `problemSchema` (`apps/web/src/shared/api/api-error.ts:18`), so `totals` is accepted. Only `CART_STALE` sets it: `order-placement.ts:68` is the only call, and `problem.filter.test.ts` pins its absence elsewhere. `ApiError` keeps only `code`, so PR 11 must carry `totals` itself.
- **5.** `SIMULATED_CARD` gives 400 `BAD_REQUEST`. A card body under a used key gives 422, because the replay check comes first; that is right.
- **6.** For every one of the 6 targets, a sandbox admin moving a seed order gets 403 `DEMO_READ_ONLY`, and sandbox 2's admin moving sandbox 1's orders gets 404. Sandbox 1's orders are absent from sandbox 2's list under every `?status=` and every `?limit=1` page. The version stays 0.
- **7.** M2's size lint belongs to paths outside section 7. No finding.
- **8.** 896 product lines is over the plan's ≤ 600 target, but it reads in full.
- **10.** My own comment audit found nothing; see the table.

**N7. Payments stay `PENDING` on `DELIVERED` and `CANCELLED`.** This is as planned: §5.4's "any payment change", the VOIDED and SUCCEEDED rules, and their tests belong to PR 8's Verification. Nothing is deployed before 21a, so no rows need reconciling.

## My own probes (disposable, run at this head on the merged tree, not pushed)

`apps/api/test/qa/qa-probe.int.test.ts` and `qa-race.int.test.ts`. Their expected values are written from §5.4, §5.3 and §6.1; they are kept in the logs (`qa-tests/`).

| Probe | Result |
|---|---|
| Admin route, real admin: all 36 from/to pairs, no reason, against my table from §5.4 (PLACED→PREPARING/CANCELLED, PREPARING→OUT_FOR_DELIVERY/CANCELLED and OUT_FOR_DELIVERY→DELIVERED 200; OUT_FOR_DELIVERY→CANCELLED 400; the other 30, including all of AWAITING_PAYMENT, which is system/owner only, 409 `ORDER_INVALID_TRANSITION`), with the stored status and the event count checked per cell | pass |
| The same 36 pairs, by a sandbox admin on its own sandbox's orders | pass |
| OUT_FOR_DELIVERY → CANCELLED with a reason that is absent, `""`, `"   "`, `"\t\n "`, NBSP, or real | 400, 400, 400, 400, 400, 200 (the reason is stored) |
| Owner cancel from each of the 6 statuses | AWAITING_PAYMENT 200, PLACED 200, other 4 409; event `by: owner` |
| Real admin or sandbox admin on the owner cancel route of another user's order; a customer on the admin route; `to: "SHIPPED"` | 404, 404, 403 `FORBIDDEN`, 400 |
| Sandbox 2's admin against sandbox 1's 6 orders: list under every filter and page, 6 targets each, `GET /orders/:id` | absent everywhere; 36 × 404; 404; version still 0 |
| Sandbox 1's admin against a seed order: listed, 6 targets | listed; 6 × 403 `DEMO_READ_ONLY` |
| A failure injected on insert into `order_lines`, `order_line_ingredients` or `order_events` while placing | 500 `INTERNAL`; 0 orders, lines, ingredient lines, events and payments; no orphans |
| A failure injected on a transition's event insert | 500; still `PLACED v0`, 1 event (this one does **not** tell k16 apart) |
| A transition whose transaction fails at COMMIT (deferred constraint trigger) | 500; still `PLACED v0`, 1 event. **With k16 applied: fails, `expected 2 to be 1`** |
| Same key with one top-level field changed, for each of 6 fields | 6 × 422. **With k03a applied: fails, `address: '200'`** |
| 3 × plan bowl + 2 × soup, priced by the server | subtotal 485,000, total 500,000, `totalKcal` 2,195 |
| Departure 9 race and departure 1 race, held deterministically with a spy on `CatalogService` | as N2 and N1 |

## Not verified

- The `writes` rate limit (60 per minute per user) on the three order write routes was not driven to 429.
- I read the CI `api` and `plan-scope` job logs, and the rest only as green ticks.
- PR 11's handling of `CART_STALE` (N2) and of `UNKNOWN_*` (N3) cannot be checked until it exists.
- The seed sandbox has no orders yet (PR 16 seeds them), so a sandbox admin's list was checked against seed orders I inserted in tests, not against the seed.

Logs (live transcript, every mutation and break with its diff and output, my probe files and scripts): https://github.com/KaneNguyen03/poke-life/tree/68538aebbb72793b32df00bf9a876f545bc478b4/pr/38/3d08225/review-20261203T084250Z

Verdict: pass with conditions

