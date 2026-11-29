# poke-life v2 build plan

One section per pull request, in landing order. Each PR does one change, fits in one agent session, and can be read in full by a reviewer (target ≤ 600 changed lines, excluding the lockfile and generated migration SQL). The design is `docs/v2-design.md` (§ numbers below point into it), and the schema is `docs/v2-schema.prisma`.

**Rules for every PR**

- Title: `type(scope): subject`. Merge needs a green CI and an independent QA pass.
- A PR touches only the paths listed in its section. Anything else needs a reason in the PR body.
- **Verification** has two parts, and both must pass: the automated checks, and a live scenario. The author runs the scenario, QA repeats it, and the PR body records the result.
- **Every live scenario starts with `npm run db:reset`** (drop, migrate, seed). No scenario relies on state another scenario left behind.
- From PR 5 on, "the demo customer" and "the demo admin" mean the two users of a fresh sandbox created through "Try the demo" (§6.5). Before PR 5, scenarios use the seeded development accounts `customer@dev.poke` and `admin@dev.poke` (password in `.env.example`). Those accounts exist only in the development seed.
- Seed figures used in the scenarios: rice 240 kcal per portion, salmon 180, edamame 60, shoyu 45, and a bowl fee of 30,000 ₫.
- Agents never deploy. PR 21 prepares the deploy, and Kane runs it.

**Prerequisite of PR 3 and everything after it:** Docker Engine with the compose plugin, the build user able to run `docker` without sudo, and the `postgres:17` arm64 image (§11.1). Kane approved this on 2026-11-29, and a separate worker is installing it. PRs 1 and 2 do not need it.

## PR list and dependencies

| # | PR | Depends on |
|---|---|---|
| 0 | `docs(v2): v1 inventory, v2 design and build plan` (this PR) | — |
| 1 | `chore(repo): replace v1 with the v2 workspace skeleton and CI` | 0 |
| 2 | `feat(domain): bowl rules, totals and state machines` | 1 |
| 3 | `feat(api): core schema, migrations, seed and test harness` | 1, Docker on the host |
| 4 | `feat(api): auth, policies, client IP and error format` | 3 |
| 5 | `feat(api): demo sandboxes` | 4 |
| 6 | `feat(api): catalog` | 2, 4 |
| 7 | `feat(api): orders and transitions` | 5, 6 |
| 8 | `feat(api): simulated payments and expiry` | 7 |
| 9 | `feat(web): app shell, i18n, auth, demo entry and menu` | 5, 6 |
| 10 | `feat(web): bowl builder and cart` | 2, 9 |
| 11 | `feat(web): checkout, payment page and the e2e harness` | 8, 10 |
| 12 | `feat(web): order history, detail and cancel` | 11 |
| 13 | `feat(realtime): authenticated socket and live order tracking` | 7, 12 |
| 14 | `feat(admin): orders board` | 13 |
| 15 | `feat(admin): catalog management` | 6, 9 |
| 16 | `feat(admin): statistics` | 7, 9 |
| 17 | `feat(chat): chat API and socket events` | 5, 13 |
| 18 | `feat(chat): customer drawer and admin inbox` | 9, 17 |
| 19 | `feat(ai): bowl suggestions API` | 2, 6; merges after 18 (AI is the last phase) |
| 20 | `feat(web): AI suggestions in the builder` | 10, 19 |
| 21 | `chore(deploy): release image, production compose, tunnel, backups, runbook` | 18 (and 20 if ready); the DNS move in design §11.3 before it is run |
| 22 | `docs: v2 README with before and after numbers` | 21 |

```
0 ─ 1 ─┬─ 2 ───────────────────────┐
       └─ 3 ─ 4 ─┬─ 5 ─────────┐    │
                 └─ 6 ─────────┼────┤
                               ├─ 7 ─ 8 ─────────┐
                               └─ 9 ─┬─ 10 ──────┴─ 11 ─ 12 ─ 13 ─┬─ 14
                                     ├─ 15                         └─ 17 ─ 18 ─ 19 ─ 20 ─ 21 ─ 22
                                     └─ 16
```

The drawing shows the main path only. The table is authoritative. For example, 16 also needs 7, and 19 needs 2 and 6.

**Can run in parallel:**

- 2 with 3, 4 and 5.
- 5 with 6.
- 7 and 8 with 9 and 10.
- 14, 15 and 16, once their inputs merge.
- 19 can be written while 14–18 are in review, but it merges last.

---

## PR 1 — `chore(repo): replace v1 with the v2 workspace skeleton and CI`

- **Depends on:** 0. Before merge, Kane turns off auto-deploy on the old Render service.
- **May touch:**
  - Delete: `src/`, `test/`, `prisma/`, `nest-cli.json`, `tsconfig.json`, `tsconfig.build.json`, `eslint.config.mjs`, `.eslintrc.js`, `package.json`, `package-lock.json`.
  - Add: root `package.json` (workspaces), lockfile, `.nvmrc`, `.editorconfig`, `.gitignore`, `.prettierrc`, `renovate.json`, `packages/config/**`, `apps/api/**` (Nest bootstrap and `/healthz` only), `apps/web/**` (a placeholder page), `packages/contracts/**` and `packages/domain/**` (one export and one test each), `.github/workflows/ci.yml` (`lint`, `typecheck`, `unit`, `build`, `audit`), `AGENTS.md`, `CLAUDE.md`, `README.md` (v2 in progress, with links to the tag and these docs).
- **Change:** a workspace that installs, lints, typechecks, tests and builds, enforced by CI.
- **Visible result:** `npm run dev` serves "Poke Life v2", and `GET /api/v1/healthz` returns `{"status":"ok"}`.
- **Verification:**
  - Unit: `npm run lint && npm run typecheck && npm test && npm run build` pass on a fresh clone. All CI jobs are green.
  - Live: on this host, `git clone` → `npm ci` → `npm run dev`. Pass when the page shows "Poke Life v2" and `curl localhost:3000/api/v1/healthz` returns 200 `{"status":"ok"}`. `git show v1-2024:src/main.ts` must still print the v1 file.

## PR 2 — `feat(domain): bowl rules, totals and state machines`

- **Depends on:** 1.
- **May touch:** `packages/domain/**`.
- **Change:** `quoteBowl`, the bowl-rules config, `canTransition` (order, with the failed-delivery cancel), and `nextPaymentStatus` (§5.3–5.5). Money is integer VND, kcal is integer.
- **Visible result:** a test report listing the full transition table.
- **Verification:**
  - Unit: all 36 order status pairs × 3 actors, and every payment pair. Property tests (fast-check) check that `kcal = Σ kcalPerPortion × portions` and that a valid selection has no violations. Line coverage ≥ 95 %, enforced in CI.
  - Live: `npx tsx -e` with `quoteBowl` on the fixture catalog: rice 1 + salmon 2 + edamame 1 + shoyu 1. Pass when it prints `kcal: 705`. `canTransition('PLACED','DELIVERED','admin')` must print `false`, and `canTransition('OUT_FOR_DELIVERY','CANCELLED','admin')` must print `true`.

## PR 3 — `feat(api): core schema, migrations, seed and test harness`

- **Depends on:** 1, and Docker on the host (above).
- **May touch:** `apps/api/prisma/**`, `apps/api/prisma.config.ts`, `apps/api/src/modules/{prisma,config}/**`, `apps/api/src/health/**`, `apps/api/test/setup/**`, `infra/compose.dev.yml`, `.env.example`, `apps/api/package.json`, root `package.json` (the `db:*` scripts), `.github/workflows/ci.yml` (the `api` job with a `postgres:17` service, and `migrate-diff`).
- **Change:**
  - The PR 3 models from `docs/v2-schema.prisma`: users, refresh tokens, catalog, orders and payments. `Sandbox` and the `sandboxId` columns wait for PR 5.
  - The first migration, with the §5.3 CHECKs for these tables.
  - Prisma 7, with `prisma.config.ts`.
  - A config schema that fails at boot when a variable is missing.
  - `/readyz`.
  - A deterministic seed: 20 ingredients, 6 signature bowls, 4 sides, and the two development accounts.
  - `npm run db:up`, `db:migrate`, `db:seed` and `db:reset`.
  - A helper that gives each test file its own schema.
- **Visible result:** `npm run db:reset` gives a seeded database, and `/readyz` returns 200.
- **Verification:**
  - Unit: inserting an order with `total_vnd ≠ subtotal + fee` is rejected by the database. Inserting a `PRODUCT` line without `product_id` is rejected. Deleting an ingredient used in a recipe is rejected (Restrict). Booting with `JWT_SECRET` unset exits non-zero and names the variable.
  - Live: `npm run db:reset`, then `docker compose -f infra/compose.dev.yml exec db psql -U poke -c "select count(*) from ingredients"`. Pass when it shows 20. Run `npm run db:seed` again: it must exit 0 with the counts unchanged. `curl /api/v1/readyz` returns 200. Stop the db container, and the same call must return 503.

## PR 4 — `feat(api): auth, policies, client IP and error format`

- **Depends on:** 3.
- **May touch:** `apps/api/src/modules/{auth,users,http}/**`, `apps/api/src/common/**`, `packages/contracts/src/{auth,errors,common}.ts`, `packages/config/eslint/**` (the module-boundary rule), `apps/api/test/**`.
- **Change:**
  - Register (behind `REGISTRATION_ENABLED`), login, refresh with rotation, the 10 s race grace and reuse detection, logout, `GET/PATCH /me` (§6.2).
  - The Zod pipe and the problem+json filter.
  - The policy decorator, plus a boot check that fails on any route without a policy.
  - Client-IP resolution with `TRUST_CLOUDFLARE` (§6.1).
  - Rate limits.
  - The authorization-matrix harness.
  - The ESLint module-boundary rule.
- **Visible result:** a working session over curl. Bad input gets problem+json.
- **Verification:**
  - Unit:
    - Two concurrent refreshes with one cookie give 200 and 409 `REFRESH_RACE`, and the family is still valid.
    - The old token presented after 11 s gives 401 `REFRESH_REUSED` and revokes the family.
    - Logout revokes only the caller's family (the regression test for v1 S2).
    - Client IP: flag off → peer address. Flag on, loopback peer with `CF-Connecting-IP` → the header. Flag on, non-loopback peer → the header is ignored. Flag on, no header → the shared strict bucket.
    - The 11th login in a minute from one client IP gets 429, while a different `CF-Connecting-IP` is not limited.
    - An unknown body key gets 400 `VALIDATION_FAILED`.
  - Live: run `npm run db:reset`. `POST /auth/login` as `customer@dev.poke` with `-c jar`, then call `GET /me` with the token; it returns the customer. `POST /auth/refresh` with the jar returns 200. Wait 11 s, then present the *first* cookie again. Pass when that returns 401 `REFRESH_REUSED`, and the newest cookie also returns 401 afterwards.

## PR 5 — `feat(api): demo sandboxes`

- **Depends on:** 4.
- **May touch:** `apps/api/src/modules/demo/**`, the Prisma schema and a new migration (`Sandbox`, plus `sandboxId` on users and orders), the seed (the seed sandbox), `packages/contracts/src/demo.ts`, `apps/api/test/**`.
- **Change:** `POST /demo/sandboxes`, `POST /demo/sandboxes/current/switch`, the `sbx` claim, `scopeFor(actor)`, the `DEMO_READ_ONLY` guard for catalog writes, the hourly cleanup job, and the matrix roles for two sandboxes (§6.5).
- **Visible result:** each "Try the demo" call gets a separate customer and admin.
- **Verification:**
  - Unit: switching to a user of another sandbox returns 404. The 6th sandbox in an hour from one IP gets 429. Cleanup of an expired sandbox removes its users and orders, and leaves the seed sandbox and real users alone.
  - Live: run `npm run db:reset`, then create two sandboxes A and B with curl, and switch A to admin. Pass when A's admin, calling `GET /me`, shows role ADMIN and A's sandbox id. Set A's `expires_at` to the past in psql and run the cleanup command. A's users must be gone and B's must remain.

## PR 6 — `feat(api): catalog`

- **Depends on:** 2, 4.
- **May touch:** `apps/api/src/modules/catalog/**`, `packages/contracts/src/catalog.ts`, `apps/api/test/**`.
- **Change:** `GET /ingredients`, `GET /products(/:slug)`, `POST /bowls/quote`, admin ingredient and product CRUD, the recipe endpoint, and archive. A signature bowl's kcal is computed on read with `quoteBowl` (§5.3).
- **Visible result:** the menu at `/api/v1/products`, and OpenAPI at `/api/docs`.
- **Verification:**
  - Unit: matrix rows for every catalog route. Archived items are hidden from public lists. `POST /bowls/quote` equals `quoteBowl`. An ingredient edit changes the kcal of every product that uses it.
  - Live: `npm run db:reset`. As `admin@dev.poke`, `PATCH` salmon's `kcalPerPortion` from 180 to 200, then `GET /products/salmon-classic`, whose recipe has 2 portions of salmon. Pass when its `kcal` rose by exactly 40. The same `PATCH` as `customer@dev.poke` must return 403 `FORBIDDEN`.

## PR 7 — `feat(api): orders and transitions`

- **Depends on:** 5, 6.
- **May touch:** `apps/api/src/modules/orders/**`, `packages/contracts/src/orders.ts`, `apps/api/test/**`.
- **Change:**
  - `POST /orders` for cash on delivery: idempotent with request-hash checking, one transaction, server totals and snapshots, `CART_STALE`, and the §5.3 service rules.
  - `GET /orders(/:id)` for the owner, and `POST /orders/:id/cancel`.
  - `GET /admin/orders` and `POST /admin/orders/:id/transition`, both through `scopeFor`.
  - `OrderEvent` rows.
  - `OrdersService.applyEvent`, for PR 8 to call.
- **Visible result:** a cash order can be placed and moved through the kitchen with curl.
- **Verification:**
  - Unit:
    - A failure injected after the line inserts leaves no rows (the regression test for v1 D1).
    - The same key with the same body returns the same order. The same key with a different body returns 422.
    - Two concurrent transitions give one 200 and one 409.
    - Customer B reading customer A's order gets 404. Sandbox-2's admin listing orders sees none of sandbox-1's.
    - Every illegal transition returns 409. Cancelling from OUT_FOR_DELIVERY without a reason returns 400.
  - Live: `npm run db:reset`, then create a sandbox. As its customer, place a cash order with one custom bowl (rice 1, salmon 2, edamame 1, shoyu 1) and one side. The response must show `PLACED` and `totalKcal` = 705 + the side's kcal. As the sandbox admin, `PREPARING` must return 200 and `DELIVERED` must return 409 `ORDER_INVALID_TRANSITION`. Pass when all three results match.

## PR 8 — `feat(api): simulated payments and expiry`

- **Depends on:** 7.
- **May touch:** `apps/api/src/modules/payments/**`, `apps/api/src/modules/orders/**` (to accept card orders), `packages/contracts/src/payments.ts`, `apps/api/test/**`.
- **Change:** card orders start in `AWAITING_PAYMENT`. Adds `POST /payments/:orderId/simulate`, the 15-minute expiry job, refunds and voids (§5.5), and the payment-consistency rule.
- **Visible result:** a card order pays, declines or expires.
- **Verification:**
  - Unit: a decline gives order CANCELLED and payment FAILED. A paid card order cancelled by the admin from PREPARING gives payment REFUNDED. A cash order cancelled gives VOIDED. A cash order delivered gives SUCCEEDED. An unpaid order is expired by the job with a 16-minute fake clock. Simulating someone else's order returns 404.
  - Live: `npm run db:reset`, then create a sandbox. Place a card order: it must be `AWAITING_PAYMENT`. Simulate `succeed`: it must be `PLACED` with payment `SUCCEEDED`. Place a second card order and simulate `decline`. Pass when the second order is `CANCELLED` with payment `FAILED`.

## PR 9 — `feat(web): app shell, i18n, auth, demo entry and menu`

- **Depends on:** 5, 6.
- **May touch:** `apps/web/**` except `features/{bowl-builder,cart,checkout,orders,chat,ai-suggest}` and `features/admin/*` (only `features/admin/layout` is allowed). `packages/contracts/**` only to export what the web needs.
- **Change:**
  - Router, layout and the Tailwind 4 theme.
  - The en/vi i18n setup, with a key-parity test.
  - The API client: contracts parsing, the access token in memory, and refresh under a Web Lock with `BroadcastChannel` hand-off.
  - Sign-in and register pages.
  - The "Try the demo" button and "Switch to admin view".
  - An admin layout with a role guard.
  - The menu page.
- **Visible result:** the seeded menu in both languages, and a working demo entry.
- **Verification:**
  - Unit: en and vi have identical keys. Two tabs that both get a 401 make one refresh call (checked with fake timers and a Web Locks mock). A customer visiting `/admin` is redirected to `/`.
  - Live: `npm run db:reset`, then open `/`. Pass when the 6 signature bowls and 4 sides show with ₫ prices and kcal, and switching to Tiếng Việt shows `nameVi`. Click "Try the demo", then reload. The user must still be signed in, and DevTools must show no token in `localStorage`. Open a second tab, wait 16 minutes, then click in both tabs. Neither tab may be signed out.

## PR 10 — `feat(web): bowl builder and cart`

- **Depends on:** 2, 9.
- **May touch:** `apps/web/src/features/{bowl-builder,cart}/**`, `apps/web/src/app/routes.tsx`, locale files.
- **Change:** `/build` with a live `quoteBowl` total, inline violations and "start from a signature bowl", plus a persisted cart (§7.2 steps 2–3).
- **Visible result:** totals update on each click, and the cart survives a reload.
- **Verification:**
  - Unit: adding 3 ingredients shows their kcal sum. Removing the base shows "Pick 1 base" and disables "Add to cart". The cart store holds no prices.
  - Live: `npm run db:reset`. Signed out, build rice 1 + salmon 1 + edamame 1. Pass when the summary shows 480 kcal and 30,000 ₫ plus the three ingredient prices. Add salmon again, and the summary must show 660 kcal. Add to cart and reload, and the bowl must still be in the cart.

## PR 11 — `feat(web): checkout, payment page and the e2e harness`

- **Depends on:** 8, 10.
- **May touch:** `apps/web/src/features/checkout/**`, `apps/web/src/features/orders/OrderPlaced*` (the confirmation only), routes, locale files, `e2e/**`, `playwright.config.ts`, `.github/workflows/ci.yml` (the `e2e` job).
- **Change:**
  - Checkout that starts a demo or signs in and keeps the cart. Fictional contact data is pre-filled in a sandbox.
  - A new idempotency key for each attempt, and the `CART_STALE` confirmation.
  - The pay page and an order-placed confirmation.
  - The Playwright harness: built API and web, plus `db:reset`.
- **Visible result:** a full order from the browser.
- **Verification:**
  - Unit: VN phone validation. A `CART_STALE` response shows the new total and asks to confirm.
  - E2E (CI): `ordering.spec.ts` covers the live scenario below.
  - Live: `npm run db:reset`, click "Try the demo", build rice + salmon + edamame, check that 480 kcal shows, and check out by simulated card with Pay. Then switch to admin view and `GET /api/v1/admin/orders?status=PLACED`. Pass when the order is listed as `PLACED` with `totalKcal` 480 and the VND total shown at checkout. Repeat with cash on delivery: the order must be `PLACED` with no pay step.

## PR 12 — `feat(web): order history, detail and cancel`

- **Depends on:** 11.
- **May touch:** `apps/web/src/features/orders/**`, routes, locale files, `e2e/**`.
- **Change:** `/orders` and `/orders/:id`, with the timeline from `OrderEvent` (fetched, not yet live) and a Cancel button shown only while cancellation is allowed.
- **Visible result:** customers see and cancel their orders.
- **Verification:**
  - Unit: Cancel shows for `PLACED`, not for `PREPARING`. Times show in the visitor's locale.
  - Live: `npm run db:reset`, start a demo, place 2 cash orders, and cancel the first from its page. Pass when its timeline ends in "Cancelled", the history shows 1 cancelled and 1 placed, and in a second sandbox `/orders/<first id>` shows "not found".

## PR 13 — `feat(realtime): authenticated socket and live order tracking`

- **Depends on:** 7, 12.
- **May touch:** `apps/api/src/modules/realtime/**`, `apps/api/src/modules/orders/**` (emit on transition only), `packages/contracts/src/socket.ts`, `apps/web/src/shared/realtime/**`, `apps/web/src/features/orders/**`, `e2e/**`.
- **Change:** the `/rt` namespace with JWT handshake auth, rooms checked for ownership and scope, `order.updated` events, and a web hook that applies events and re-fetches on reconnect (§8).
- **Visible result:** the order page changes status without a reload.
- **Verification:**
  - Unit: a handshake without a token is rejected. Customer B cannot join customer A's order room. Sandbox-2's admin gets no events from sandbox 1. An expired token disconnects the socket.
  - E2E: `tracking.spec.ts`, with two browser contexts.
  - Live: `npm run db:reset`, start a demo, place an order, and keep `/orders/:id` open. In a private window, use the same sandbox's admin session to `POST …/transition {to: "PREPARING"}` with curl. Pass when the timeline shows "Preparing" within 2 s with no reload. `wscat -c 'ws://localhost:3000/rt/?EIO=4&transport=websocket'` without a token must be refused.

## PR 14 — `feat(admin): orders board`

- **Depends on:** 13.
- **May touch:** `apps/web/src/features/admin/orders/**`, admin routes, locale files, `e2e/**`.
- **Change:** `/admin/orders`: status columns, live arrivals, buttons for legal next statuses only, and a reason dialog for cancelling from Out for delivery (§7.3).
- **Visible result:** the kitchen board.
- **Verification:**
  - Unit: a `PLACED` card shows exactly "Start preparing" and "Cancel". An `OUT_FOR_DELIVERY` cancel without a reason cannot be submitted.
  - Live: `npm run db:reset`, start a demo, and open the admin view in a second window. Place an order as the customer. Pass when it appears in Placed without a reload. Clicking Preparing → Out for delivery → Delivered must show each step on the customer's page, and the final card must have no buttons.

## PR 15 — `feat(admin): catalog management`

- **Depends on:** 6, 9.
- **May touch:** `apps/web/src/features/admin/catalog/**`, admin routes, locale files.
- **Change:** the ingredient table (create, edit, availability, archive) and the product list with a recipe editor showing computed kcal. Read-only with a banner for sandbox admins.
- **Visible result:** a real admin edits the menu in the browser.
- **Verification:**
  - Unit: forms match the contracts. The recipe editor's kcal equals `quoteBowl`. Save controls are hidden for a sandbox admin.
  - Live: `npm run db:reset`. As `admin@dev.poke`, mark edamame unavailable. Pass when edamame is gone from `/build` after a reload, and a curl order containing edamame returns 409 `INGREDIENT_UNAVAILABLE`. A sandbox admin's `PATCH` via curl must return 403 `DEMO_READ_ONLY`.

## PR 16 — `feat(admin): statistics`

- **Depends on:** 7, 9.
- **May touch:** `apps/api/src/modules/stats/**`, `packages/contracts/src/stats.ts`, `apps/web/src/features/admin/stats/**`, `apps/api/test/**`, the seed (60 days of fictional orders in the seed sandbox).
- **Change:** `GET /admin/stats?from&to` with the §7.3 metrics, using one SQL query per metric with day buckets in `Asia/Ho_Chi_Minh` and `scopeFor`, plus the dashboard page.
- **Visible result:** a dashboard with 60 days of history.
- **Verification:**
  - Unit: on fixture orders, revenue counts only DELIVERED and matches a hand-computed total. An order at 23:30 UTC falls on the next local day. Sandbox-1's admin does not see sandbox-2's revenue.
  - Live: `npm run db:reset`, start a demo, note today's revenue, then deliver one cash order totalling 150,000 ₫ as the sandbox admin, and reload. Pass when today's revenue rose by exactly 150,000 ₫ and "Delivered" rose by 1.

## PR 17 — `feat(chat): chat API and socket events`

- **Depends on:** 5, 13.
- **May touch:** `apps/api/src/modules/chat/**`, `apps/api/src/modules/realtime/**` (chat events), the Prisma schema and a new migration (`ChatThread`, `ChatMessage` with their CHECK), `packages/contracts/src/chat.ts`, `apps/api/test/**`.
- **Change:** threads and messages, `GET /chat/thread(/messages)`, the admin thread endpoints through `scopeFor`, `chat.send` with ack, validation and rate limit, and read markers.
- **Visible result:** a chat round trip with a socket client.
- **Verification:**
  - Unit: a spoofed `senderId` in the payload is ignored. Customer B cannot read A's thread over HTTP (404) or the socket. Sandbox-2's admin cannot see sandbox-1's threads. The 6th message in 10 s is rejected.
  - Live: `npm run db:reset`, start a demo, and with a small Node socket client as the customer send "Is the salmon fresh today?". Pass when the sandbox admin's `GET /admin/chat/threads` lists the thread as unread, the admin's socket client receives the message within 2 s, and the admin's reply reaches the customer's client.

## PR 18 — `feat(chat): customer drawer and admin inbox`

- **Depends on:** 9, 17.
- **May touch:** `apps/web/src/features/chat/**`, `apps/web/src/features/admin/chat/**`, locale files, `e2e/**`.
- **Change:** the chat drawer for customers, and the admin inbox with unread markers (§7.2 step 7, §7.3).
- **Visible result:** two-way chat in the browser.
- **Verification:**
  - Unit: a sent message shows as pending until it is acknowledged. The unread badge clears when the thread opens.
  - Live: `npm run db:reset`, start a demo, and open admin view in a second window. The customer sends "Is the salmon fresh today?". Pass when it appears in the inbox within 2 s marked unread, the admin's reply appears in the drawer within 2 s, and both messages remain after both sides reload.

## PR 19 — `feat(ai): bowl suggestions API`

- **Depends on:** 2, 6. It merges after 18, because AI is the last phase. Kane's key and cap decision (open question 1) are asked before it starts. The PR itself needs no key.
- **May touch:** `apps/api/src/modules/ai/**`, `packages/domain/src/{solver,repair}.ts`, `packages/contracts/src/ai.ts`, the Prisma schema and a new migration (`AiUsage`, `AiSuggestionCache`), `apps/api/test/**`, `.env.example`.
- **Change:**
  - `POST /ai/bowl-suggestions` with the `AiClient` interface.
  - The Anthropic client: `claude-opus-5-5`, effort low, `max_tokens` 3,000, structured output with enum ids, and `fallbacks: "default"` on the beta endpoint with `server-side-fallback-2026-07-01`.
  - Pricing from the model that served the call.
  - Validation, repair and the solver fallback.
  - Rate limits, counted before the cache.
  - The monthly cap with a $0.09 reservation per call.
  - The response cache, and fallback-only mode when there is no key (§9).
- **Visible result:** suggestions come back even with no key.
- **Verification:**
  - Unit (CI, no network):
    - Fixtures: good, off-target, rule-breaking, refusal, `max_tokens`, timeout, malformed, and fallback-served.
    - For every response, each suggestion's kcal equals `quoteBowl` of its items, and every id is a candidate.
    - A solver property test over 1,000 random cases.
    - With the cap reached, the response is `source: "fallback"` and the client is never called.
    - A fallback-served fixture is priced at $5/$25.
    - A snapshot of the prompt and the schema.
  - Live: `npm run db:reset`, start a demo, and without `ANTHROPIC_API_KEY` POST `{targetKcal: 600, diet: ["no-seafood"], locale: "en"}`. Pass when the response has `source: "fallback"` and 1–3 bowls, each with 560–640 kcal and no ingredient tagged `seafood`. The 4th request within a minute must return 429. With Kane's key, on his run of `npm run ai:smoke`, the same request returns `source: "model"` under the same conditions, and one `AiUsage` row records a cost ≤ $0.09 that equals its tokens × the served model's price. That run also confirms that structured outputs and fallbacks work together (§9.3).

## PR 20 — `feat(web): AI suggestions in the builder`

- **Depends on:** 10, 19.
- **May touch:** `apps/web/src/features/ai-suggest/**`, `apps/web/src/features/bowl-builder/**` (one entry point), locale files, `e2e/**`.
- **Change:**
  - A "Suggest bowls for my target" panel, with a kcal slider and diet chips.
  - Cards showing name, reason, kcal and price.
  - "Use this bowl", which loads the bowl into the builder.
  - A badge when the result is a fallback.
  - A message when the rate limit is hit.
- **Visible result:** a suggestion one click away from the cart.
- **Verification:**
  - Unit: a card's kcal comes from the response, and loading it into the builder gives the same total.
  - Live: `npm run db:reset`, start a demo, ask for 700 kcal, and use the first card. Pass when the builder's total equals the card's kcal, which is within 660–740. Ordering it must give an admin-visible order with that `totalKcal`. The 4th request within a minute must show the rate-limit message.

## PR 21 — `chore(deploy): release image, production compose, tunnel, backups, runbook`

- **Depends on:** 18, and 20 if it is ready. Running the deploy also needs the DNS move in design §11.3, which Kane does with the coordinator. Writing this PR does not.
- **May touch:** `infra/**`, `apps/api/Dockerfile`, `.github/workflows/{release,uptime}.yml`, `docs/runbook.md`, `apps/web/vercel.json`.
- **Change:**
  - `release.yml`: on a `v*` tag, build on `ubuntu-24.04-arm` and push to GHCR.
  - `compose.prod.yml`, with the API on 127.0.0.1 only and memory limits.
  - The `cloudflared` named-tunnel config and its systemd unit.
  - `deploy.sh` with rollback.
  - Backup and restore scripts, with an R2 copy.
  - The nightly catalog reset.
  - `uptime.yml`, `latency.sh`, and Sentry wiring behind `SENTRY_DSN`.
  - `vercel.json` with previews off.
  - `docs/runbook.md`, covering the DNS move, first install, deploy, rollback and restore.
- **Visible result:** a runbook Kane can follow. This PR deploys nothing.
- **Verification:**
  - Unit: the release workflow builds the image on a PR without pushing it. `docker compose -f infra/compose.prod.yml config` passes.
  - Live, on this host: run `infra/deploy.sh local` against a locally built image and a throwaway `.env`. `curl 127.0.0.1:3000/api/v1/readyz` must return 200. Run the backup, then restore it into a scratch database. Pass when the order count matches. Then make `/readyz` fail by pointing `DATABASE_URL` at a closed port, and run `deploy.sh` again: it must roll back and leave the previous container serving. Tear everything down afterwards. The public deploy is Kane's step.

## PR 22 — `docs: v2 README with before and after numbers`

- **Depends on:** 21.
- **May touch:** `README.md`, `docs/architecture.svg`, `docs/adr/**`, `docs/screenshots/**`.
- **Change:** the portfolio README:
  - what the project is, with a live demo link and how sandboxes work;
  - an architecture diagram;
  - the design §12 before and after table, with every "after" value measured on `main`;
  - how to run it locally;
  - how it was built with coding agents (AGENTS.md and this plan);
  - a privacy note;
  - credits to the v1 team by GitHub handle, with a link to `v1-2024`.
- **Visible result:** the case-study page.
- **Verification:**
  - Unit: a link check passes over the README and docs.
  - Live: follow "Run locally" word for word on a fresh clone. Pass when the app runs and a demo order can be placed, and every "after" number reproduces with the command named next to it.
