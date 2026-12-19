# Review 6425560435 on #75

- Reviewed commit: `16e75e05e8a5adaca02af6c8b8e01f154681f6ff`
- Submitted: 2026-12-19T18:19:22Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/75#pullrequestreview-6425560435

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 16e75e05e8a5adaca02af6c8b8e01f154681f6ff, run in a fresh scratch clone (`scripts/qa/scratch.sh new`) on Kane's shared build machine.

**Verdict: pass with conditions.** The six figures are right and correctly scoped for every caller I tried (my own SQL agrees with the API on every metric, every range, both demos and the real admin, across a month boundary and the 23:30 UTC edge), and the plan's checks, the planted case and the live scenario all pass. But the seed numbers its 373 orders backwards in time, so every new demo's board opens on the oldest ten days (S1), and the tests leave four of the six queries' sandbox filter, the products' top-5 cap and the custom-bowl kcal field unpinned (S2, S3). The author's saved log also shows this machine's database port (S4).

On the seed and the demos: a demo does not copy the seed sandbox. It reads the seed's 373 orders through `scopeFor`, so it adds no rows, its customer's history stays empty and cleanup is unaffected. A non-empty board and dashboard is what §6.5 intends; the reversed numbering is a side effect (S1).

## What I ran

A fresh clone of `16e75e0` from `scripts/qa/scratch.sh new` (the head already contains `main` `905cfc5`, so the merge is a fast-forward and the tree tested is the tree that would land). Node 26.13.1, npm 11.20.0, Playwright 1.65.1 with its headless Chromium. Every build, test run, e2e run, planted run and mutation started at a 1-minute load of 6 or less (a gate script waited for it), except typecheck, which I started by hand at 6.54. Logs: [qa-logs, review-20261219T181752Z](https://github.com/KaneNguyen03/poke-life/tree/ce529f67499b75fd15614704726d1e29cbad5563/pr/75/16e75e0/review-20261219T181752Z).

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0, nothing new |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0: web 44 files / 537 tests, API 16 / 116, domain 4 / 191, contracts 2 / 11 |
| Build, then lint again | `npm run build && npm run lint` | exit 0, exit 0 |
| Integration | `npm run db:reset && npm run test:int -w @poke-life/api` | exit 0: 29 files, 278 tests (stats 7, seed orders 3, the matrix row) |
| E2E, whole suite | `npm run db:reset && npm run test:e2e` | exit 0: 19 passed, `stats.spec.ts` among them |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 90/90 |
| Module table | `node scripts/guards/module-table.mjs` | OK, 15 rows |
| Scope | `node scripts/guards/plan-scope.mjs --pr 75` | exit 0: route plan PR 16, 24 changed, 9 outside the section, each named under `## Scope` |
| Title | `node scripts/guards/pr-title.mjs --pr 75` | `PR title ok: feat(admin): statistics` |
| Planted self-test | `node evals/planted/run.test.mjs` | 29/29, the module-folder test among them |
| Planted case | `node evals/planted/run.mjs --only p72-lint-module-edge-stats` | `CAUGHT … 3:8 error Module "stats" may not import module "users" (design §6.6) poke/module-boundaries`, 1/1, exit 0 |
| Planted case, rule off | the same, with `poke/module-boundaries` switched off for `src/modules/stats/**` in `apps/api/eslint.config.js` (scratch change, never committed) | `SURVIVED`, 0/1, exit 1; tree restored |
| `catches` needs its own line | the case's regex (flags `im`) against lint lines | `stats → users` matches; `stats → orders`, `orders → users`, `catalog → users`, `payments → users`, `chat → users` do not |
| Patch applies | `git apply --check` of `defect.patch` at the head | exit 0 |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD" --redact` | 8 commits, no leaks; no `.env` tracked |
| CI on `16e75e0` | `gh pr checks 75` and the job logs | 22 of 22 pass, CodeRabbit "skipping". `planted-defects`: `CAUGHT p72-lint-module-edge-stats`, 58/58; `e2e`: 19 passed with the stats case; `api`: 29 files |

### The live scenario (plan 16), from `npm run db:reset`, dev servers, two demos in two browser contexts

| Condition | Expected | Actual | |
| --- | --- | --- | --- |
| Demo A, the dashboard's row for today (default 30 days) | +150,000 ₫ after one 150,000 ₫ cash order is delivered | `Dec 20 0 ₫` → `Dec 20 150,000 ₫` | pass |
| Demo A, "Delivered" | +1 | 169 → 170 | pass |
| Demo A, the range's revenue | +150,000 ₫ | 42,736,000 ₫ → 42,886,000 ₫ | pass |
| Demo B, today and "Delivered" | unchanged | `Dec 20 0 ₫`, 169 → `Dec 20 0 ₫`, 169 | pass |

The order was built in the customer tab (rice, salmon ×2, shoyu: 135,000 ₫ + 15,000 ₫ delivery), placed as cash, and moved Start preparing → Send out for delivery → Mark delivered on A's board (three 200s). My first attempt stopped in my own script (it called `goto` and `reload` back to back, the lost-rotation case design §6.2 accepts); the run above started again from `npm run db:reset`.

### Every metric against my own SQL

My SQL is written apart from the PR's: the local day is `(created_at + interval '7 hours')::date` (Vietnam keeps +07:00 all year), the range is `BETWEEN from AND to` on that day, scope is `sandbox_id IN (own, seed)`, ranking and rounding are done in Python, and the custom-bowl kcal is recomputed from `order_line_ingredients` (Σ kcal per portion × portions) rather than read from `unit_kcal`. Each comparison is the whole value (every day, every status, each top-5 list in order).

| Range | Why | real admin | demo A admin | demo B admin |
| --- | --- | --- | --- | --- |
| 21 Nov – 20 Dec (the default 30 days) | not the author's day | 6/6 equal | 6/6 equal | 6/6 equal |
| 28 Nov – 2 Dec | crosses a month; holds my four boundary orders | 6/6 equal | 6/6 equal | 6/6 equal |
| 30 Nov, 1 Dec, 2 Dec (one day each) | the boundaries one by one | 6/6 equal | 6/6 equal | 6/6 equal |
| 26 Nov – 4 Dec | wider | 6/6 equal | 6/6 equal | 6/6 equal |

The boundary orders, placed in sandbox A through the API and moved with SQL: 16:59:59 UTC on 30 Nov (23:59:59 local, counted on 30 Nov), 17:00:00 UTC on 30 Nov (00:00 local, 1 Dec), 23:30 UTC on 30 Nov (06:30 local, 1 Dec), and a cancelled one at 23:30 UTC on 1 Dec (2 Dec). In every range, every bowl line's `unit_kcal` equals its ingredients' sum.

**Which metrics move** (demo A, today, one step at a time): a delivered 40,000 ₫ order moves revenue (+40,000), DELIVERED (+1), the average order (150,000 → 95,000) and the top products (Miso soup 1); a new order cancelled moves CANCELLED (+1) and nothing else; a card order awaiting payment moves AWAITING_PAYMENT (+1) and nothing else.

**Ranges and inputs** (real admin): one day, 365 and 366 days answer 200 with that many days; 367 days, `from` after `to`, `2026-13-01`, `2026-02-30`, `garbage`, a missing `to`, an unknown key, a repeated `from` and `2026-12-01'--` answer 400 `VALIDATION_FAILED`; `0001-01-01`, `9999-12-31`, 12–14 June 1975 (Ho Chi Minh City's last offset change) and two dates when other zones change clocks (8 Mar, 25 Oct) answer 200 with the right number of days. `from=0000-01-01` answers **500 `INTERNAL`** (N2).

### Who sees what

| Caller | `GET /admin/stats` (curl) | The page |
| --- | --- | --- |
| Real admin | 200, every sandbox | figures shown |
| Demo A's admin | 200: A and the seed sandbox | figures shown; A's order counted |
| Demo B's admin | 200: B and the seed sandbox | figures shown; A's order not counted |
| Demo A's customer | 403 `FORBIDDEN` | the customer tab at `/admin/stats` lands on `/admin/login`, no stats request |
| Signed out | 401 `UNAUTHENTICATED` | lands on `/admin/login`, no stats request |

Sandbox B then delivered a 105,000 ₫ order: B's today rose by 105,000 ₫, the real admin's too, and A's stayed at 150,000 ₫; A's admin moving B's order gets 404. Reading the six queries (`apps/api/src/modules/stats/stats.service.ts:28-64`): each one's `WHERE` or `JOIN` holds `${orders}` or `${delivered}`, both built on `scopeSql(actor)` (`:10-15`, from `scopeFor(actor, 'read')`); `from`, `to` and the sandbox ids reach SQL only as bound parameters of `Prisma.sql` tagged templates (no `$queryRawUnsafe`, no string joins); the six run in one `$transaction([...], { isolationLevel: 'RepeatableRead' })` and are all `SELECT`s, though the transaction is not declared `READ ONLY` (N5).

### The seed and the demos, measured

| Measure | Result |
| --- | --- |
| A fresh demo's own orders (SQL, `sandbox_id` = the demo) | 0 |
| Its customer's history (`GET /orders`) | `[]` |
| Its admin's board (`GET /admin/orders?status=…`, 50 per column) | Awaiting payment 0, Placed 0, Preparing 0, Out for delivery 0, **Delivered 50**, Cancelled 29 |
| The Delivered column's first and last card | #373 (21 Oct) … #320 (30 Oct): the oldest ten days of the seed (S1) |
| Cleanup of a demo expired an hour ago (`npm run demo:cleanup -w @poke-life/api`) | `deleted: 1`; users 16 → 14; the seed sandbox keeps 373 orders and 6 customers |
| `db:reset` time | with the seed orders 17.1 s and 18.7 s (19.0 s cold); with `seedOrders` switched off (scratch change) 13.8 s and 14.5 s |
| Size | the order tables (orders, lines, line ingredients, events, payments) grow from 131 kB to 1.20 MB, once per database; a demo adds nothing, because it reads the seed sandbox through `scopeFor` instead of copying it |

### The page, measured in Chromium (dev servers; the real admin; demos A and B for the live part)

| Check | Result |
| --- | --- |
| Solid `brand` controls (pressed language excluded), light and dark | `["Show"]` while loading, with data, for an empty range, on a 400 and on a 500 |
| Text equivalent | the SVG is `aria-hidden`; the accessibility tree has `table "Revenue per day"` with a header row and 30 day rows (`row "Nov 21 2,171,000 ₫"` …) and no image |
| Bars at 3:1 | chart bar on its card 4.92:1 light, 6.15:1 dark; list bar on its track 4.13:1 / 5.53:1; both are §7.4.3 pairs (`brand` on `surface`, `brand` on `surface-muted`) |
| Targets at 390 px | Home 65×44, Orders board 118×44, Catalog 81×44, Statistics 91×44 (`aria-current`), From 173×44, To 173×44, Show 95×44 |
| Focus | "Show" reached by Tab: `outline: solid 3px rgb(31, 90, 166)`, offset 3 px |
| Large text | 5 widths (320, 340, 360, 375, 390) × root 100, 150, 175, 200 % × en, vi × **light and dark** = 80 cells, a 366-day range (the longest table): 0 scroll sideways |
| Address | "Show" puts `?from=2026-12-01&to=2026-12-07` in the address (7 rows); a reload keeps the range and its 7 rows; Back returns to the default 30 days |

### Breaking it on purpose

Each change made alone in the clone, the command run behind the load gate, the file restored and the tree checked clean before the next (`git diff --quiet`). The list follows this PR's risks, and adds one break per CI job the new code lives in (B1–B3). The logs hold each change's exact old and new text, the command, its exit code and the output.

| # | Wrong change (one at a time, file restored after each) | Command | Result |
| --- | --- | --- | --- |
| M1 | a CANCELLED order counted in revenue (revenue query only) (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | killed (`revenue counts only DELIVERED orders and matches a hand-computed total`) |
| M2 | day bucket in UTC (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | killed (`revenue counts only DELIVERED orders and matches a hand-computed total`) |
| M3 | range start bound in UTC (from = UTC midnight) (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | killed (`an order at 23:30 UTC falls on the next local day, and a range ends at local midnight`) |
| M4 | scopeFor dropped from averageOrderVnd only (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | **survived** |
| M5 | scopeFor dropped from topProducts only (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | **survived** |
| M6 | scopeFor dropped from topIngredients only (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | **survived** |
| M7 | scopeFor dropped from averageBowlKcal only (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | **survived** |
| M8 | top-5 products limit off by one (LIMIT 6) (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | **survived** |
| M9 | top-5 products limit off by one (LIMIT 4) (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | **survived** |
| M10 | custom bowl kcal from the order's total_kcal (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | **survived** |
| M11 | seed's dates fixed instead of relative to the run (`orders.ts`) | `npm run test:int -w @poke-life/api -- prisma/seed/orders.int.test.ts` | killed (`a seed run with the clock 40 days ahead still fills the last 30 days, and replaces the older run`) |
| M12 | sr-only revenue table removed (wrapper shown) (`StatsPage.tsx`) | `npm test -w @poke-life/web -- src/features/admin/stats` | killed (`draws revenue per day as bars scaled to the best day, at least 30 days wide, hidden from assistive …`) |
| M13 | nav entry points elsewhere (`AdminLayout.tsx`) | `npm test -w @poke-life/web -- src/features/admin/layout` | killed (`links its navigation to the admin home, the orders board, the catalog and the statistics dashboard, …`) |
| M14 | range check widened to 367 days (`stats.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | killed (`takes up to 366 days and refuses a longer range or one that ends before it starts`) |
| M15 | planted case catches widened to any folder (`case.json`) | `node evals/planted/run.test.mjs` | killed (`FAIL #65 S1, #72 S1: every module folder of apps/api has a pr lint case that needs that folder’s …`) |
| M16 | repeatable-read isolation dropped (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | **survived** |
| M17 | bars drawn in accent (not a §7.4.3 pair) instead of brand (`StatsPage.tsx`) | `npm test -w @poke-life/web` (all 44 files) | **survived** |
| M18 | Show replaces the history entry (back button lost) (`StatsPage.tsx`) | `npm test -w @poke-life/web` (all 44 files) | **survived** |
| M19 | route path stats renamed (nav and route disagree) (`routes.tsx`) | `npm test -w @poke-life/web` (all 44 files) | **survived** |
| M20 | seed cancels nothing (every seed order DELIVERED) (`orders.ts`) | `npm run test:int -w @poke-life/api -- prisma/seed/orders.int.test.ts` | **survived** |
| M21 | empty state keyed on revenue instead of order count (`StatsPage.tsx`) | `npm test -w @poke-life/web -- src/features/admin/stats` | **survived** |
| M22 | ordersByStatus ignores the range end (counts after to) (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | killed (`counts every order of the range by status, and averages the DELIVERED ones`) |
| B1 | job typecheck: a type error in the stats service (`stats.service.ts`) | `npm run typecheck` | killed (exit=2) |
| B2 | job build: a broken import in the stats page (`StatsPage.tsx`) | `npm run build -w @poke-life/web` | killed (`✗ Build failed`) |
| B3 | job e2e: the route renamed (nav and route disagree), web rebuilt (`routes.tsx`) | web build, then `npx playwright test e2e/stats.spec.ts` | killed (exit=1) |

Summary: 12 killed, 13 survived. The survivors and what they mean:
- M4–M7 (one query's `scopeFor` dropped): S2. M8–M10 (the products' cap, the kcal field): S3.
- M16 (isolation level): N5. M17, M18, M21 (bar colour, Back, the empty state): N7.
- M19 (the route renamed so the nav entry and the route disagree) passes every unit test; the e2e case catches it (B3), so it is pinned where the plan's checks run.
- M20 (the seed cancels none of its orders): no plan or design rule asks for cancelled seed orders, so no finding.
- Circular tests: none found. The integration test's expected figures are hand-computed constants (`stats.int.test.ts:109-161`), not read from the code; the e2e case compares the page with the API's own answer, which is the point of that case, and the integration test pins the API.

### The author's departures, one by one

| Departure | My judgement |
| --- | --- |
| Revenue is `total_vnd` (delivery fee included), bucketed by the day the order was **placed** | §7.3 says "revenue per day from DELIVERED orders, bucketed in `Asia/Ho_Chi_Minh`" and names neither the amount nor the timestamp. `total_vnd` is what the customer paid (§5.3: `total_vnd = subtotal_vnd + delivery_fee_vnd`), and the placed day keeps revenue on the same days as the range filter and "orders per status", so the figures add up across sections. It is a defensible reading, not a departure from the design. A kitchen paid in cash at the door could read "Revenue" as food sales on the day the cash came in; the page's footnote says "delivered orders only" but not "including the 15,000 ₫ delivery fee, by the day the order was placed" (N3). |
| The real admin's figures include every sandbox | This is what §6.5 says: `scopeFor` filters nothing for a real admin, and "orders, chat threads and statistics all go through `scopeFor`". On the public deploy registration is off, so every customer is a sandbox guest and the real admin's revenue is demo visitors' orders plus the 373 fictional seed orders. That is the design's intent, not a defect of this PR. |
| 373 orders in the seed sandbox on every `db:reset` and `db:seed` | A new demo does **not** copy them: `scopeFor(actor, 'read')` (`apps/api/src/modules/demo/scope.ts:12`) lets every sandbox admin read the seed sandbox, so each demo admin sees the same 373 rows. Measured below: a fresh demo adds 0 order rows, its customer's history is empty, and the expired-demo cleanup leaves the seed sandbox whole. A non-empty board and dashboard is exactly §6.5's intent ("so the board and the statistics are not empty"). The side effect is the numbering: the seed numbers its orders backwards in time, so the board's 50-card Delivered column shows only the oldest ten days (S1). |
| `seedOrders` runs only from `npm run db:seed`, not inside `seed()` | Fine for tests: every `seed()`-based integration schema stays order-free, and `db:reset` (CI's e2e and every live scenario) gets the orders. It means the nightly rebuild of design §11.3 must call `seedOrders` too; plan PR 21b owns that timer. Until a deploy has it, the default 30-day window empties about 30 days after the last seed. The body does not say so, which is what CodeRabbit's "Technical debt is declared" warning flags (N4). |
| Size: 1,369 changed lines against 600 | Counted the same: +1,362 / −7; tests are 564 of them (I recounted each test file). Said under `## Tradeoffs`, as `build-plan-pr` asks. Not held. |
| Two heavy steps started above the load rule | The author's report says the mutation run started at 8.68 and the clean-clone run at 7.58. Process only; nothing it produced depends on it, and my own runs agree with theirs. I also started one step (typecheck) at 6.54. Not held. |

### Scope and hygiene

- **Paths:** `plan-scope.mjs --pr 75` exits 0. Inside 16's section: `apps/api/src/modules/stats/**`, `packages/contracts/src/stats.ts`, `apps/web/src/features/admin/stats/**`, `apps/api/test/**`, the seed (`apps/api/prisma/seed.ts`, `seed/orders.ts` and its test), and the planted case's two files. Outside, each named under `## Scope` with a reason that holds: `routes.tsx`, `AdminLayout.tsx` (and its test), both locale files (plan 16 names all four), `app.module.ts` (the composition root), `docs/architecture.md` (the module-table check needs the row), `e2e/stats.spec.ts`, and `packages/contracts/src/index.ts`, whose only change is the 8-line `stats` export block the coordinator allowed. Nothing in `theme.css`, `shared/ui`, the header, the customer pages, the board, the catalog, other API modules or `packages/**` beyond those two files; no `package.json` or lockfile change, so the chart adds no package.
- **Body:** 40 lines, the fixed headings in order (`Why`, `What changed`, `Scope`, `Tradeoffs`, `Blast Radius`, `Verification`). Its figures match what I counted: 1,369 changed lines (+1,362 / −7), 564 of them tests, 373 orders, 20 strings per locale, web 537, `test:int` 29 files / 278 tests, e2e 19/19, guards 90/90, planted 29/29.
- **Comments:** the added lines hold three `/** … */` blocks: `statsQuerySchema` and `statsSchema` in `packages/contracts/src/stats.ts:9`, `:27-30` (public API of the contracts package) and `seedOrders` in `apps/api/prisma/seed/orders.ts:178-181` (an exported function, documented the way `seed()` beside it is on `main`). No `//`, JSX, SQL or CSS comment. Within the keep list.
- **Private details:** none in the eight commits (messages and diffs), the body or the two comments. One in the author's saved log (S4).
- **CodeRabbit:** it was asked to review this head and has not: its only comment is "Review limit reached", and the author's `@coderabbitai review` has no answer yet. Its pre-merge check's one warning is N4.

## Blockers

None.

## Should fix

**S1. The seed numbers its orders backwards in time, so every demo admin's board shows the oldest ten days.** `seedOrders` walks the days from yesterday back to 60 days ago (`apps/api/prisma/seed/orders.ts:169-176`, used at `:189`) and inserts them in that order with one `createMany` (`:252`), so the database gives order #1 to yesterday's first order and #373 to the oldest. The board fetches each column newest number first, 50 per column (`apps/api/src/modules/orders/orders.service.ts:205-206`), so a demo admin's Delivered column opens on #373 (21 Oct) and ends at #320 (30 Oct), never showing the last seven weeks, and the numbers fall as the dates rise. This is the seed changing what another screen shows, on every new demo, and it does not read as ordinary orders.
- Evidence, after `npm run db:reset`: `SELECT corr(number, extract(epoch from created_at)) FROM orders` → `-0.9997`; #1 is on 2026-12-19, #373 on 2026-10-21; the 50 highest-numbered DELIVERED orders span 2026-10-21 to 2026-10-30. A fresh demo's `GET /admin/orders?status=DELIVERED`: first card `#373 2026-10-21`, last `#320 2026-10-30`. On screen (capture `live-A-board-after.png`, handed to the coordinator with this review; `save-log.sh` keeps no images), demo A's own #374 (20 Dec) is followed by #373 (21 Oct).
- Fix: build the orders oldest day first (reverse the list `daysBefore` returns, or index from the oldest day), so numbers rise with `created_at`; add to `orders.int.test.ts` that ordering the seed sandbox's orders by `number` gives the same order as by `created_at`.

**S2. Sandbox isolation is pinned for two of the six metrics only.** The test that names it (`apps/api/test/stats/stats.int.test.ts:126-138`) compares sandbox 1's and sandbox 2's admins on `revenueByDay` and `ordersByStatus` alone. Removing the `scopeFor` filter from just one of the other four queries keeps the stats tests green: the average order (M4), the top products (M5), the top custom-bowl ingredients (M6) and the average custom-bowl kcal (M7) would then show a sandbox admin every visitor's orders. The code is right today (all six queries share `${orders}`/`${delivered}`, `stats.service.ts:22-25`, and my SQL agrees for both demos), but a figure that leaks across sandboxes is the first risk of this PR, and the plan names `scopeFor` for every metric. Fix: give sandbox 2 a delivered order whose product, custom-bowl ingredients, total and kcal would each change sandbox 1's answer, and compare sandbox 1's whole `StatsView` with a hand-computed one.

**S3. Two rules of the rankings and the bowl average are pinned by no test: the top-5 cap on products, and which field the custom-bowl kcal is read from.**
- `LIMIT 6` (M8) or `LIMIT 4` (M9) on the products query (`stats.service.ts:47`) keeps the stats tests green: the test's DELIVERED orders hold two products (`stats.int.test.ts:153`), and the contract's `.max(5)` only bites on a sixth row. (The ingredients' cap is pinned: `:154-160` has more than five candidates.)
- Reading the kcal from the order's `total_kcal` instead of the bowl line's `unit_kcal` (M10, `stats.service.ts:57-61`) keeps the stats tests green, because each test order that holds a custom bowl holds nothing else (`:81`, `:83`, `:86`). On the seed, which mixes bowls and sides, that change answers 561 kcal instead of 515 for the default 30 days (my SQL on the live database, `M10-impact-on-seed.txt`).
- Fix: deliver at least six distinct products in the test's range and expect exactly the first five, ties by English name; and add a side to one custom-bowl order, keeping the expected 522 kcal.

**S4. The author's saved build log publishes this machine's database address and port, while the PR's evidence says ports are masked.** `qa-logs` commit `91768ed`, `pr/75/16e75e0/build-20261219T171528Z/verify/07-db-reset.log:27` and `verify/13-e2e.log:63` (Prisma's `Datasource "db"` line; the database name was masked there, the loopback address and port were not). The verification comment says "Ports and machine paths are masked". `qa-logs` cannot be rewritten (no force-push), so the fix is the author's to state and to stop repeating: say in the PR that those two lines hold the checkout's local database port, and add the `Datasource` line's address to the masking used before `save-log.sh`. Nothing in the eight commits, the body or the comments matches (my scan is in the logs, `24-private-scan.log`; the match is reported by file and line only).

## Notes

**N1. `docs/architecture.md:269` is wrong once this merges.** It still says "The seed sandbox holds no orders on `main` (plan PR 16 adds them)". The PR edits the same file (`:19`, `:31`, `:101`, `:106`) but leaves this line. Drop the clause, keep the cleanup-timer half.

**N2. `from=0000-01-01` answers 500.** `z.iso.date()` (`packages/contracts/src/stats.ts:7`) accepts year 0000, which Postgres has no date for, so `GET /admin/stats?from=0000-01-01&to=0000-01-02` answers 500 `INTERNAL` (no internals in the body; the API's log says `Raw query failed. Code: 22008 … date/time field value out of range: "0000-01-01"`). Only an edited address reaches it. Refuse years before 0001 in the schema (a `refine`, or a floor such as `2000-01-01`), and add the case to the 400 list in `stats.int.test.ts:179-184`.

**N3. The page does not say what "Revenue" holds.** It is `total_vnd`, with the 15,000 ₫ delivery fee, on the day the order was placed. The footnote says only "Revenue, averages and rankings count delivered orders only." (`apps/web/src/shared/i18n/locales/en.json:109`, `admin.stats.deliveredOnly`). One clause ("including delivery, by the day the order was placed") would stop a kitchen from reading it as food sales on the day the cash came in.

**N4. CodeRabbit's one finding, classed.** CodeRabbit did not review this head (rate limited: "Review limit reached"); the author's `@coderabbitai review` request has not been answered yet. Its pre-merge check "Technical debt is declared" warns that the body does not say the seed goes stale until the nightly rebuild of design §11.3 (plan PR 21b) exists: on a deployed database the default 30-day window empties about 30 days after the last `db:seed`. Valid, and a Note: no deploy exists before 21a/21b. Add the line under `## Tradeoffs` (`apps/api/prisma/seed.ts:34` is the only caller). For 21b, with or without S1's fix: a nightly rebuild deletes and re-inserts the 373 orders, so they take numbers above every live demo's orders, and a demo running at that hour loses its own Delivered and Cancelled cards below the 50 seed ones (the board sorts by number). 21b will need the board to sort the seed below a demo's own orders, or the rebuild to keep the seed's numbers.

**N5. The transaction is repeatable-read but not declared read-only, and no test pins either.** `stats.service.ts:63` passes `{ isolationLevel: 'RepeatableRead' }`; all six statements are `SELECT`s, so nothing writes today, but `SET TRANSACTION READ ONLY` is not used. Dropping the isolation level leaves the stats tests green (M16).

**N6. Days without a year.** `formatDay` (`apps/web/src/features/admin/stats/StatsPage.tsx:22-25`) prints "Dec 20" with no year, in the chart's two end labels and in every row header of the `sr-only` table. A range of 366 days can hold two rows called "Dec 20" (2025 and 2026), which a screen-reader user cannot tell apart. Add the year when the range spans two years. Also: the empty-range message (`:144`) is a plain paragraph, so after "Show" a screen reader hears nothing when a range has no orders, while loading is announced (`role="status"`).

**N7. Three page rules are right in the code but pinned by no test.** Drawing the list bars (`StatsPage.tsx:37`) in `bg-accent` (mango on oat, 1.51:1 in the light scheme, a pair §7.4.3 does not list) leaves every web test green (M17); so does making "Show" replace the history entry instead of pushing one (`:269`, M18, which breaks Back), and keying the empty state on zero revenue instead of zero orders leaves the stats page's tests green (M21: a range holding only cancelled or unpaid orders would say "No orders between these dates."). I measured all three right in Chromium; a test for each would keep them so.

## Not verified

- Browsers other than Chromium, and a real screen reader: I read Chromium's accessibility tree.
- `seedOrders` under the `prod` seed profile: same code path, only `dev` was run.
- That the planted case was written by hand: the author says `add-case.mjs` was not used; its shape matches `evals/planted/README.md` and it behaves as the plan asks.
- CodeRabbit's review: it has not reviewed this head.
- The nightly seed rebuild: it does not exist until plan PR 21b (N4).
- One of my heavy steps (typecheck) started at a load of 6.54, above the brief's 6; it passed, as it does in CI.

## Verdict record

```json
{
  "verdict": "pass with conditions",
  "commit": "16e75e05e8a5adaca02af6c8b8e01f154681f6ff",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The seed numbers its orders backwards in time, so every demo admin's board shows the oldest ten days",
      "evidence": [
        {
          "file": "apps/api/prisma/seed/orders.ts",
          "line": 189
        },
        {
          "file": "apps/api/prisma/seed/orders.ts",
          "line": 252
        },
        {
          "command": "SELECT corr(number, extract(epoch from created_at)) FROM orders; and a fresh demo's GET /admin/orders?status=DELIVERED",
          "output": "-0.9997; first card #373 2026-10-21, last card #320 2026-10-30"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "Sandbox isolation is pinned for revenue and status counts only; scopeFor can be dropped from four queries with every test green",
      "evidence": [
        {
          "file": "apps/api/test/stats/stats.int.test.ts",
          "line": 126
        },
        {
          "command": "M4-M7: one query's scopeSql removed at a time, npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts",
          "output": "exit 0, Tests 7 passed (7), four times"
        }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "The products' top-5 cap and the custom-bowl kcal field are pinned by no test",
      "evidence": [
        {
          "file": "apps/api/test/stats/stats.int.test.ts",
          "line": 151
        },
        {
          "file": "apps/api/src/modules/stats/stats.service.ts",
          "line": 47
        },
        {
          "command": "M8 LIMIT 6, M9 LIMIT 4, M10 sum(o.total_kcal); npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts",
          "output": "exit 0, Tests 7 passed (7), three times"
        }
      ]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "The author's saved build log publishes this machine's database address and port; the evidence says ports are masked",
      "evidence": [
        {
          "command": "git grep -n on qa-logs commit 91768ed, pr/75/16e75e0/ (loopback address with a port)",
          "output": "build-20261219T171528Z/verify/07-db-reset.log:27 and verify/13-e2e.log:63 match (value not repeated here)"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "docs/architecture.md:269 still says the seed sandbox holds no orders",
      "evidence": [
        {
          "file": "docs/architecture.md",
          "line": 269
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "from=0000-01-01 answers 500 INTERNAL",
      "evidence": [
        {
          "file": "packages/contracts/src/stats.ts",
          "line": 7
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The page does not say revenue includes delivery and is by placed day",
      "evidence": [
        {
          "file": "apps/web/src/shared/i18n/locales/en.json",
          "line": 109
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "CodeRabbit's debt warning: the seed goes stale until 21b's nightly rebuild; that rebuild will renumber the seed above live demos",
      "evidence": [
        {
          "file": "apps/api/prisma/seed.ts",
          "line": 34
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "The transaction is not READ ONLY and its isolation level is pinned by no test",
      "evidence": [
        {
          "file": "apps/api/src/modules/stats/stats.service.ts",
          "line": 63
        }
      ]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "Days carry no year in the chart labels and the sr-only table; the empty state is not announced",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/stats/StatsPage.tsx",
          "line": 22
        }
      ]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "The bars' colour, the history entry and the empty-state rule are pinned by no test",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/stats/StatsPage.tsx",
          "line": 37
        },
        {
          "file": "apps/web/src/features/admin/stats/StatsPage.tsx",
          "line": 269
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "plan-scope --pr 75 exit 0; 9 paths outside the section, each named under ## Scope with a reason that holds; the contracts index change is only the stats export block"
    },
    "tests_added": {
      "result": "pass",
      "reason": "stats.int.test.ts (7), seed/orders.int.test.ts (3), the authz matrix row, StatsPage.test.tsx, stats.test.ts, the AdminLayout nav test and e2e/stats.spec.ts cover each added behaviour; gaps are S2 and S3"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's mutations.log on qa-logs (91768ed) shows 39 wrong changes, each with exit 1 and the failing test, and e2e-red.log the e2e case failing on a dashboard that throws"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the added lines hold three doc comments on exported API (contracts stats.ts:9, :27; seed/orders.ts:178) and no other comment in TS, JSX, SQL or CSS"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD with --redact: 8 commits, no leaks; no .env tracked; no private detail in the commits, body or comments (the saved-log port is S4)"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "from npm run db:reset, two demos in two contexts: demo A's today 0 to 150,000 VND and Delivered 169 to 170; demo B unchanged"
    }
  }
}
```

Verdict: pass with conditions

