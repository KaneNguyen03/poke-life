# poke-life v2 build plan

One section per pull request, listed in landing order. Each PR does one change, fits in one agent session, and is small enough for a reviewer to read in full (target ≤ 600 changed lines, excluding lockfile and generated migration SQL). The design is in `docs/v2-design.md`, and section numbers below (§) point into it.

**Rules for every PR**

- Title: `type(scope): subject`.
- Merge needs a green CI and an independent QA pass.
- A PR touches only the paths listed in its section. Anything else needs a note in the PR body explaining why.
- **Verification** has two parts, and both must pass: the automated checks, and a live scenario run by the author and repeated by QA, with its result recorded in the PR body.
- "Demo customer" is `customer@demo.poke` and "demo admin" is `admin@demo.poke`. Their password is in `.env.example`, and they are created by the seed in PR 3.
- Agents never deploy. PR 17 prepares the deploy, and Kane runs it.

## PR list and dependencies

| # | PR | Depends on |
|---|---|---|
| 0 | `docs: v1 inventory, v2 design and plan` (this PR) | — |
| 1 | `chore(repo): replace v1 with the v2 workspace skeleton and CI` | 0 |
| 2 | `feat(domain): bowl rules, totals and state machines` | 1 |
| 3 | `feat(api): database schema, migrations, seed and test harness` | 1 |
| 4 | `feat(api): auth, policies and error format` | 3 |
| 5 | `feat(api): catalog read and admin catalog endpoints` | 2, 4 |
| 6 | `feat(api): orders and simulated payments` | 2, 5 |
| 7 | `feat(web): app shell, i18n, auth and menu` | 5 |
| 8 | `feat(web): bowl builder and cart` | 2, 7 |
| 9 | `feat(web): checkout, payment, order history and the e2e harness` | 6, 8 |
| 10 | `feat(realtime): authenticated socket and live order tracking` | 9 |
| 11 | `feat(admin): orders board` | 10 |
| 12 | `feat(admin): catalog management` | 5, 7 |
| 13 | `feat(admin): statistics` | 6, 7 |
| 14 | `feat(chat): support chat` | 10 |
| 15 | `feat(ai): bowl suggestions API` | 2, 5; starts after 14 merges (AI is the last phase) |
| 16 | `feat(web): AI suggestions in the builder` | 8, 15 |
| 17 | `chore(deploy): production compose, tunnel, backups, runbook` | 14 (16 if it is ready) |
| 18 | `docs: v2 README with before and after numbers` | 17 |

```
0 ─ 1 ─┬─ 2 ──────────────┐
       └─ 3 ─ 4 ─ 5 ──────┴─ 6 ──┐
                  ├─ 7 ─ 8 ──────┴─ 9 ─ 10 ─┬─ 11
                  │   ├─ 12                  └─ 14 ─ 15 ─ 16 ─ 17 ─ 18
                  │   └─ 13 (also needs 6)
```

**Can run in parallel:** 2 ∥ 3 (and 2 ∥ 4). 7 ∥ 6 once 5 has merged. 11 ∥ 12 ∥ 13 ∥ 14 after their inputs. 15 can be written while 11–13 are in review, but it merges after 14.

---

## PR 1 — `chore(repo): replace v1 with the v2 workspace skeleton and CI`

- **Depends on:** 0. The tag `v1-2024` already exists.
- **May touch:** delete `src/`, `test/`, `prisma/`, `nest-cli.json`, `tsconfig.json`, `tsconfig.build.json`, `eslint.config.mjs`, `package.json`, `package-lock.json`. Add: root `package.json` (workspaces), `package-lock.json`, `.nvmrc`, `.editorconfig`, `.gitignore`, `.prettierrc`, `packages/config/**`, `apps/api/**` (Nest bootstrap and `/healthz` only), `apps/web/**` (Vite app with a placeholder page), `packages/contracts/**` and `packages/domain/**` (empty exports with one test each), `.github/workflows/ci.yml`, `AGENTS.md`, `CLAUDE.md` (one line pointing to AGENTS.md), `README.md` (short: v2 in progress, link to the tag and docs).
- **Change:** a workspace that installs, lints, typechecks, tests and builds, with CI enforcing it. No features.
- **Visible result:** `npm run dev` serves a page reading "Poke Life v2" at `localhost:5173`, and `GET localhost:3000/api/v1/healthz` returns `{"status":"ok"}`.
- **Verification:**
  - Unit: `npm run lint && npm run typecheck && npm test && npm run build` pass from a fresh clone. CI runs the jobs `lint`, `typecheck`, `unit` and `build`, and all are green.
  - Live: on this host, `git clone` → `npm ci` → `npm run dev`. Pass when the page shows "Poke Life v2" and the curl command returns 200 `{"status":"ok"}`. Also `git show v1-2024:src/main.ts` prints the v1 file.

## PR 2 — `feat(domain): bowl rules, totals and state machines`

- **Depends on:** 1.
- **May touch:** `packages/domain/**`.
- **Change:** pure functions `quoteBowl`, `canTransition` (order), `nextPaymentStatus`, plus the bowl-rules config (§5.3–5.5). Money in integer VND, kcal as integers.
- **Visible result:** a test report listing the full transition table.
- **Verification:**
  - Unit: table tests for all 36 order status pairs × 3 actors, and every payment pair. Property tests (fast-check) check that `quoteBowl.kcal === Σ kcalPerPortion × portions` and that a valid selection never yields a violation. Line coverage ≥ 95 %, enforced in CI.
  - Live: `npx tsx -e` with `quoteBowl` on the fixture catalog, using rice (1 portion, 240 kcal) + salmon (2 portions, 2 × 180) + edamame (1 portion, 60) + shoyu (1 portion, 45). Pass when it prints `kcal: 705`. Then `canTransition('PLACED','DELIVERED','ADMIN')` must print `false`.

## PR 3 — `feat(api): database schema, migrations, seed and test harness`

- **Depends on:** 1.
- **May touch:** `apps/api/prisma/**`, `apps/api/src/modules/{prisma,config}/**`, `apps/api/test/setup/**`, `infra/compose.dev.yml`, `.env.example`, `apps/api/package.json`, `.github/workflows/ci.yml` (adds the `api` job with a `postgres:17` service and the `migrate diff` check).
- **Change:** the Prisma schema from §5.2, the first migration with the SQL `CHECK` constraints, a config schema that fails at boot when a variable is missing, a deterministic seed (20 ingredients, 6 signature bowls, 4 sides, the demo customer and demo admin), and a per-file test schema helper.
- **Visible result:** `npm run db:up && npm run db:migrate && npm run db:seed` gives a populated database.
- **Verification:**
  - Unit: an integration test inserts an order where `totalVnd ≠ subtotal + fee`, and the database rejects it. Booting with `JWT_SECRET` unset exits non-zero, naming the variable. The CI `api` job is green.
  - Live: run the three commands above, then `psql -c "select count(*) from ingredients"`. Pass when it shows 20. Run the seed a second time: it must exit 0 with the counts unchanged.

## PR 4 — `feat(api): auth, policies and error format`

- **Depends on:** 3.
- **May touch:** `apps/api/src/modules/{auth,users}/**`, `apps/api/src/common/**` (Zod pipe, problem+json filter, policy decorator and guard, rate limiter, request logging), `packages/contracts/src/{auth,errors,common}.ts`, `apps/api/test/**`.
- **Change:** register, login, refresh with rotation and reuse detection, logout, `GET/PATCH /me` (§6.2–6.3). The boot check fails on any route without a policy. The authorization-matrix test harness starts here, with a row for every route.
- **Visible result:** a session that works with curl. A bad request returns problem+json.
- **Verification:**
  - Unit: refresh rotation, reuse revokes the family, logout revokes only the caller's family (the regression test for v1 S2), argon2id hashes, login rate limit returns 429, unknown body key returns 400 `VALIDATION_FAILED`.
  - Live: `curl -c jar POST /auth/login` as the demo customer, then `GET /me` with the token, which returns the customer. Then `POST /auth/refresh` with the cookie twice, reusing the first cookie the second time. Pass when the second call returns 401 `REFRESH_REUSED` and a refresh with the newest cookie also returns 401, because its family is revoked.

## PR 5 — `feat(api): catalog read and admin catalog endpoints`

- **Depends on:** 2, 4.
- **May touch:** `apps/api/src/modules/catalog/**`, `packages/contracts/src/catalog.ts`, `apps/api/test/**`.
- **Change:** `GET /ingredients`, `GET /products(/:slug)`, `POST /bowls/quote`, admin ingredient and product CRUD, the recipe endpoint, archive (§6.4). A recipe write recomputes the product's `kcal` through `quoteBowl`.
- **Visible result:** the menu JSON at `/api/v1/products`, and OpenAPI at `/api/docs`.
- **Verification:**
  - Unit: the matrix rows for every catalog route, archived items hidden from public lists, quote parity (`POST /bowls/quote` equals `quoteBowl`), and recipe edit updates `kcal`.
  - Live: as the demo admin, `PATCH` salmon's `kcalPerPortion` from 180 to 200, then `GET /products/salmon-classic`, whose recipe has 2 portions of salmon. Pass when its `kcal` rose by exactly 40. As the demo customer, the same `PATCH` must return 403 `FORBIDDEN`.

## PR 6 — `feat(api): orders and simulated payments`

- **Depends on:** 2, 5.
- **May touch:** `apps/api/src/modules/{orders,payments}/**`, `packages/contracts/src/{orders,payments}.ts`, `apps/api/test/**`.
- **Change:** `POST /orders` (idempotent, one transaction, server-side totals and snapshots, `CART_STALE` detection), `GET /orders(/:id)` for the owner, cancel, `POST /payments/:orderId/simulate`, `POST /admin/orders/:id/transition`, `GET /admin/orders`, the 15-minute expiry job, and `OrderEvent` rows (§5.4–5.5).
- **Visible result:** an order can be placed and moved through the kitchen with curl.
- **Verification:**
  - Unit: a failure injected after the line inserts leaves no order rows (atomicity, the regression test for v1 D1). A repeated idempotency key returns the same order. Two concurrent transitions give one 200 and one 409. Customer B reading customer A's order gets 404. Every illegal transition returns 409. A card order cancelled after a successful payment shows payment `REFUNDED`.
  - Live: as the demo customer, POST an order with 1 custom bowl (rice 1, salmon 2, edamame 1, shoyu 1) and 1 side, paying by card. The response must show `AWAITING_PAYMENT` and `totalKcal` equal to 705 + the side's kcal. Simulate `succeed`, and the order must show `PLACED`. As the demo admin, transition to `PREPARING`, which returns 200, then try `DELIVERED`, which must return 409 `ORDER_INVALID_TRANSITION`. Pass when all four results match.

## PR 7 — `feat(web): app shell, i18n, auth and menu`

- **Depends on:** 5.
- **May touch:** `apps/web/**` except `features/{bowl-builder,cart,checkout,orders,chat,admin,ai-suggest}`. `packages/contracts/**` only to export what the web needs.
- **Change:** router, layout, Tailwind 4 theme, the en/vi i18n setup with a key-parity test, the API client (contracts parsing, access token in memory, single-flight refresh), sign-in and register pages, and the menu page (§7.1, §7.2 step 1).
- **Visible result:** the menu with real seeded data, in both languages.
- **Verification:**
  - Unit: en and vi have identical key sets. The client retries once after a refresh and then signs out. The menu renders from a mocked contract response.
  - Live: open `/`. Pass when the 6 signature bowls and 4 sides show with prices in `₫` and kcal. Switch to Tiếng Việt, and the names must change to `nameVi`. Sign in as the demo customer, reload, and the user must still be signed in through the refresh cookie, with no token in `localStorage` (check in DevTools).

## PR 8 — `feat(web): bowl builder and cart`

- **Depends on:** 2, 7.
- **May touch:** `apps/web/src/features/{bowl-builder,cart}/**`, `apps/web/src/app/routes.tsx`, locale files.
- **Change:** the builder at `/build` with a live total from `quoteBowl`, inline rule violations and "start from a signature bowl", plus a persisted cart (§7.2 steps 2–3).
- **Visible result:** totals update on each click. The cart survives a reload.
- **Verification:**
  - Unit: Testing Library adds 3 ingredients and the summary shows their kcal sum. Removing the base shows "Pick 1 base" and disables "Add to cart". The cart store holds ids and quantities and no prices.
  - Live: signed out, build rice (1) + salmon (1) + edamame (1). Pass when the summary shows 480 kcal (240 + 180 + 60) and the price equals base fee + the three prices. Then add salmon again: the total must show 660. Add to cart, reload, and the cart must still hold that bowl.

## PR 9 — `feat(web): checkout, payment, order history and the e2e harness`

- **Depends on:** 6, 8.
- **May touch:** `apps/web/src/features/{checkout,orders}/**`, routes, locale files, `e2e/**`, `playwright.config.ts`, `.github/workflows/ci.yml` (adds the `e2e` job).
- **Change:** checkout with sign-in that keeps the cart, contact form, payment choice, the simulated pay page, `CART_STALE` handling, order history and order detail with a timeline (§7.2 steps 4–6, without the live updates). The Playwright harness boots the built API and web against a freshly seeded database.
- **Visible result:** a full order from the browser.
- **Verification:**
  - Unit: the checkout form validates the VN phone format. A `CART_STALE` response shows the new total and asks for confirmation.
  - E2E (CI): `ordering.spec.ts` covers the live scenario below.
  - Live: sign in as the demo customer, build a bowl of 3 ingredients (rice, salmon, edamame), check that the total shows 480 kcal, add it, and check out with the simulated card. Then sign in as the demo admin in a private window and `GET /api/v1/admin/orders?status=PLACED`. Pass when the order appears as `PLACED` with `totalKcal` 480 and the same total in VND as shown at checkout. Repeat with cash on delivery: the order must be `PLACED` immediately.

## PR 10 — `feat(realtime): authenticated socket and live order tracking`

- **Depends on:** 9.
- **May touch:** `apps/api/src/modules/realtime/**`, the `orders` module (emit on transition only), `packages/contracts/src/socket.ts`, `apps/web/src/shared/realtime/**`, `apps/web/src/features/orders/**`, `e2e/**`.
- **Change:** the `/rt` namespace with JWT handshake auth, rooms with ownership checks, `order.updated` events, and a web hook that applies the events and re-fetches on reconnect (§8).
- **Visible result:** the customer's order page changes status without a reload.
- **Verification:**
  - Unit: a handshake without a token is rejected. Customer B cannot join customer A's `order:{id}` room. An expired token disconnects the socket.
  - E2E: `tracking.spec.ts` uses two browser contexts, one admin and one customer.
  - Live: keep the demo customer's `/orders/:id` open, then advance the same order to `PREPARING` via curl as the admin. Pass when the customer's timeline shows "Preparing" within 2 s with no reload. Then run `wscat` to `/rt` without a token: the connection must be refused.

## PR 11 — `feat(admin): orders board`

- **Depends on:** 10.
- **May touch:** `apps/web/src/features/admin/orders/**`, `apps/web/src/features/admin/layout/**`, admin routes, locale files, `e2e/**`.
- **Change:** an admin-only lazy route `/admin/orders` with status columns, live arrival of new orders, and buttons for legal next statuses only (§7.3).
- **Visible result:** the kitchen board.
- **Verification:**
  - Unit: given an order in `PLACED`, the card shows exactly "Start preparing" and "Cancel". A customer visiting `/admin` is redirected to `/`.
  - Live: place an order as the demo customer. Pass when it appears in the admin's Placed column without a reload. Click through Preparing → Out for delivery → Delivered. The customer's order page must show each step, and the final card must offer no buttons.

## PR 12 — `feat(admin): catalog management`

- **Depends on:** 5, 7.
- **May touch:** `apps/web/src/features/admin/catalog/**`, admin routes, locale files.
- **Change:** the ingredient table (create, edit, availability toggle, archive) and the product list with a recipe editor that shows computed kcal (§7.3).
- **Visible result:** admins edit the menu in the browser.
- **Verification:**
  - Unit: form validation matches the contracts. The recipe editor's kcal equals `quoteBowl`.
  - Live: as the demo admin, mark edamame unavailable. Pass when edamame disappears from `/build` for the customer after a reload, and an order POSTed with edamame via curl returns 409 `INGREDIENT_UNAVAILABLE`.

## PR 13 — `feat(admin): statistics`

- **Depends on:** 6, 7.
- **May touch:** `apps/api/src/modules/stats/**`, `packages/contracts/src/stats.ts`, `apps/web/src/features/admin/stats/**`, `apps/api/test/**`, the seed (adds 60 days of historical orders, behind a seed flag).
- **Change:** `GET /admin/stats?from&to` with the metrics in §7.3, using one SQL query per metric with day buckets in `Asia/Ho_Chi_Minh`, and a dashboard page with charts.
- **Visible result:** the dashboard with 60 days of seeded history.
- **Verification:**
  - Unit: against fixed fixture orders, revenue per day counts only DELIVERED orders and sums to a hand-computed total. An order at 23:30 UTC lands on the next local day.
  - Live: note today's revenue on the dashboard, deliver one more order of 150,000 ₫ as admin, and reload. Pass when today's revenue rose by exactly 150,000 ₫ and "Delivered" rose by 1.

## PR 14 — `feat(chat): support chat`

- **Depends on:** 10.
- **May touch:** `apps/api/src/modules/chat/**`, the `realtime` module (chat events), `packages/contracts/src/chat.ts`, `apps/web/src/features/chat/**`, `apps/web/src/features/admin/chat/**`, `e2e/**`.
- **Change:** threads and messages in Postgres, `chat.send` with ack and rate limit, the customer drawer, the admin inbox with unread markers (§6.4, §8).
- **Visible result:** a two-way chat between the demo customer and the admin.
- **Verification:**
  - Unit: a sender spoofed in the payload is ignored. Customer B cannot read customer A's thread over HTTP (404) or over the socket. The 6th message within 10 s is rejected.
  - Live: the customer sends "Is the salmon fresh today?". Pass when it appears in the admin inbox within 2 s, marked unread. The admin's reply must appear in the customer's drawer within 2 s, and both messages must still be there after both sides reload.

## PR 15 — `feat(ai): bowl suggestions API`

- **Depends on:** 2, 5. It merges after 14, because the AI feature is the last phase.
- **May touch:** `apps/api/src/modules/ai/**`, `packages/domain/src/{solver,repair}.ts`, `packages/contracts/src/ai.ts`, the Prisma schema and migration (`AiUsage`, suggestion cache), `apps/api/test/**`, `.env.example`.
- **Change:** `POST /ai/bowl-suggestions` with the `AiClient` interface, the Anthropic client (`claude-opus-5-5`, structured output, enum-constrained ids), validation, repair, the deterministic solver fallback, rate limits, the monthly spend cap, the response cache, and fallback-only mode without a key (§9).
- **Visible result:** suggestions come back even with no API key.
- **Verification:**
  - Unit (CI, no network): `FakeAiClient` fixtures for good, off-target, rule-breaking, refusal, timeout and malformed output. For every response, the kcal of each suggestion equals `quoteBowl` of its items and every id is in the candidate set. A solver property test covers 1,000 random catalogs and targets. When the cap is exceeded, the response is `source: "fallback"` and no client call is made. A snapshot pins the prompt and schema.
  - Live: without `ANTHROPIC_API_KEY`, as the demo customer, POST `{targetKcal: 600, diet: ["no-seafood"], locale: "en"}`. Pass when the response has `source: "fallback"` and 1–3 bowls, each within 600 ± 40 kcal, and none contains an ingredient tagged `seafood`. With Kane's key on his machine (`npm run ai:smoke`), the same request must return `source: "model"` under the same conditions, and one new `AiUsage` row must record a cost under $0.05.

## PR 16 — `feat(web): AI suggestions in the builder`

- **Depends on:** 8, 15.
- **May touch:** `apps/web/src/features/ai-suggest/**`, `apps/web/src/features/bowl-builder/**` (one entry point), locale files, `e2e/**`.
- **Change:** a "Suggest bowls for my target" panel with a kcal slider and diet chips. It shows suggestion cards with name, reason, kcal and price, a "Use this bowl" button that loads the bowl into the builder, a badge when `source` is fallback, and a friendly message on 429.
- **Visible result:** a suggestion one click away from the cart.
- **Verification:**
  - Unit: a card's displayed kcal comes from the server response, and loading it into the builder gives the same total via `quoteBowl`.
  - Live: as the demo customer, request 700 kcal and pick the first card. Pass when the builder's total equals the card's kcal and lies within 700 ± 40. Add it to the cart and check out, and the admin must see an order whose `totalKcal` matches. Make 4 requests within a minute: the 4th must show the rate-limit message.

## PR 17 — `chore(deploy): production compose, tunnel, backups, runbook`

- **Depends on:** 14, and 16 if it is ready.
- **May touch:** `infra/**`, `apps/api/Dockerfile`, `.github/workflows/deploy.yml` (manual trigger only), `docs/runbook.md`, `apps/web/vercel.json`.
- **Change:** an ARM64 API image, `compose.prod.yml` with memory limits, `cloudflared` config, a nightly backup script with rotation and an R2 copy, a nightly demo reset, and a runbook covering first install, deploy, rollback and restore (§11.3).
- **Visible result:** a runbook Kane can follow. This PR deploys nothing.
- **Verification:**
  - Unit: CI builds the image with `docker buildx --platform linux/arm64`. `compose.prod.yml` passes `docker compose config`.
  - Live, on this host after Kane approves installing Docker (open question 2): `docker compose -f infra/compose.prod.yml up -d` with a throwaway `.env`, then `curl localhost:3000/api/v1/readyz`, which must return 200. Run the backup script, then restore it into a scratch database. Pass when the order count in the scratch database equals the source. Then `docker compose down -v`. The public deploy is Kane's action, following the runbook.

## PR 18 — `docs: v2 README with before and after numbers`

- **Depends on:** 17.
- **May touch:** `README.md`, `docs/architecture.svg`, `docs/adr/**`, `docs/screenshots/**`.
- **Change:** the portfolio README: what it is, a live demo link with the demo accounts, an architecture diagram, the before and after table from design §12 with every "after" value measured on `main`, how to run it locally, how it was built with coding agents (linking AGENTS.md and this plan), and credits to the v1 team by GitHub handle with a link to `v1-2024`.
- **Visible result:** the case-study page.
- **Verification:**
  - Unit: a link check passes over README and docs.
  - Live: follow "Run locally" word for word on a fresh clone. Pass when the app runs and the demo customer can place an order. Every number in the "after" column must be reproducible with the command named next to it.
