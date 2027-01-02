# poke-life v2 design

This document is for an engineer who has not seen v1. Read it together with `docs/v1-inventory.md` (what v1 does and where it breaks), `docs/v2-schema.prisma` (the data model, validated) and `docs/v2-plan.md` (the build order). Section 13 lists Kane's decisions and the three questions still open. Everything else is a proposal with its reason stated.

## 1. Product in one paragraph

Customers browse a menu of signature poke bowls and sides, or build their own bowl from ingredients while the calorie total and price update as they pick. They order with a simulated payment, then watch the order move from placed to delivered in real time. Admins manage ingredients and menu items, move orders through the kitchen, read a small statistics page, and answer customers in a support chat. One AI feature suggests bowls that hit a calorie target, using only real ingredients, with totals the server checks. The UI is in English and Vietnamese. On the public demo, each visitor gets a private sandbox with a customer and an admin of their own (§6.5).

## 2. Scope

### Carried over from v1, rebuilt

- Menu of signature bowls and sides, browsable without signing in.
- Bowl builder with a live calorie and price total. In v1 the total was wrong (inventory C1), and a custom bowl never reached an order (C2).
- Cart, checkout, order history, order detail, and customer cancellation.
- Admin: ingredients, menu items, orders board with status changes, statistics.
- Realtime support chat between a customer and the admins.
- Email and password accounts with Customer and Admin roles.
- English and Vietnamese UI.

### Cut (decided by Kane on 2026-11-29)

| Cut | Why |
|---|---|
| Combos (`Combos`, `ComboItems`) | Combo ordering never worked in v1 (D2), and a combo is a pricing rule with little engineering signal. Signature bowls are recipes over the same ingredients, so they cover the "pick a ready-made bowl" need. |
| Reviews | The v1 UI showed hardcoded reviews and never called the review API. A real review feature needs moderation. |
| Google sign-in | It never worked in v1 (S6), and it adds an OAuth app plus secrets. Demo sandboxes cover the portfolio use. |

### Also removed, as consequences of the design

| Removed | Why |
|---|---|
| Separate `Customers` table | It duplicated `Users` with no foreign key. |
| CRUD endpoints for join tables (order-detail, combo-item, custom-dish-ingredient, transaction) | Most of v1's authorization holes were here (S3, S4). Lines and payments are written only as part of their order. |
| Admin user management | The v1 page was a 31-line stub. |
| MongoDB, express-session, Passport sessions | One chat collection, plus sessions that existed only for Google. |
| Marketing sections ("workouts", blog, about carousel) | Not part of the product. The home page is the menu. |
| Real payments, QR bank transfer | Payments are simulated. |

### Not in v2.0

Delivery maps, coupons, stock counts, push notifications, multiple restaurants, and a mobile app.

## 3. Decisions on the coordinator's proposals

| Proposal | Verdict | Reason |
|---|---|---|
| `apps/api`: NestJS + Prisma on Postgres only. Chat in Postgres. | **Keep** | Chat is small, relational and needs the same authorization as everything else. One database means one backup and one test fixture. |
| `apps/web`: React 19 + Vite + Tailwind 4 | **Keep** | This is the stack of Kane's portfolio site. Drop antd, Redux, moment and react-slick. TanStack Query holds server state, and a small Zustand store holds the cart. |
| Shared types between api and web | **Change: shared Zod schemas** | `packages/contracts` defines each request and response once as a Zod schema. The API validates with it, the web uses it for forms and response parsing, and the OpenAPI document is generated from it. Types alone would need a second validation layer that can drift from them, as v1's did: the `amount` field on `POST /transaction` carries two validators that contradict each other (S4). `packages/domain` holds pure rules shared by both sides (§5.3). |
| docker compose for local development, seed data, demo accounts | **Keep compose and seed. Change demo accounts to per-visitor sandboxes** | Compose runs Postgres only, and the apps run natively with watch mode. Shared public accounts would mix every visitor's data and share one AI quota (§6.5). |
| CI: lint, typecheck, test, build; API tests on real Postgres; Playwright e2e of ordering | **Keep, add checks** | Three additions: `prisma migrate diff` fails when schema and migrations disagree; an authorization-matrix test runs every route for each kind of caller; `npm audit` at level high. |
| English and Vietnamese UI | **Keep** | Catalog names are stored in both languages. Errors are stable codes that the web translates. |
| Payments simulated | **Keep** | A `PaymentProvider` interface with one `SimulatedProvider`, and the state machine a real provider would drive. |

## 4. Repository layout and tooling

```
apps/
  api/            NestJS app (src/modules/*, prisma/, test/)
  web/            React app (src/app, src/features/*, src/shared/*)
packages/
  contracts/      Zod schemas: requests, responses, error codes, socket events
  domain/         pure TS: bowl rules, totals, state machines, AI validation, solver
  config/         shared tsconfig and eslint flat config
e2e/              Playwright tests and fixtures
infra/            compose files, cloudflared config, deploy and backup scripts
docs/             inventory, design, schema sketch, plan, ADRs, runbook
.github/workflows/ ci.yml, release.yml, uptime.yml
AGENTS.md         conventions for coding agents (CLAUDE.md points to it)
```

- **Workspaces:** npm workspaces. npm 11 is already installed.
- **Node:** 26, the version on the host. Pinned in `.nvmrc` and `engines`.
- **Prisma:** the latest stable 7.x (7.10.1 on 2026-11-29). npm's `latest` tag currently points at an 8.0 release candidate, which this project does not use. In Prisma 7 the datasource URL lives in `prisma.config.ts`, not in the schema.
- **TypeScript:** strict everywhere, with `noUncheckedIndexedAccess`.
- **Lint:** ESLint flat config, typescript-eslint `strictTypeChecked`, and Prettier. `lint` never runs `--fix`, and CI uses `--max-warnings 0`. A `no-restricted-imports` rule enforces module boundaries (§6.6).
- **Tests:** Vitest everywhere (the API uses the SWC plugin for decorators) and Playwright for e2e.
- **Dependencies:** pinned by the lockfile. Renovate opens grouped weekly updates. CI runs `npm audit --omit=dev --audit-level=high`.

### From v1 to v2

1. Done: tag `v1-2024` on `fcd7c0a`. All history, including teammates' commits, stays on `main`.
2. Plan PR 1 deletes the v1 tree (`src/`, `test/`, `prisma/`, `nest-cli.json`, `tsconfig*.json`, `eslint.config.mjs`, `.eslintrc.js`, `package*.json`) in the same commit that adds the workspace skeleton. The tag, the history and `docs/v1-inventory.md` keep v1 reachable. Before PR 1 merges, Kane turns off auto-deploy for the old Render service, which would otherwise try to build v2 from `main`.
3. `poke-life-fe` is not touched (open question 2).

## 5. Domain model

### 5.1 Conventions

- Prisma models are PascalCase and singular, fields camelCase. Tables and columns are mapped to snake_case.
- IDs are UUID v7, generated in the app. Orders also carry a sequential `number` for display.
- **Money is an integer count of VND** (`Int`, suffix `Vnd`). VND has no minor unit. Totals are integer sums.
- **Calories are integer kcal.**
- Catalog rows are archived (`archivedAt`), never deleted. Orders keep snapshots of names, prices and kcal.
- Every table has `createdAt`, and every mutable table has `updatedAt`.

### 5.2 Schema

The full schema is in **`docs/v2-schema.prisma`**. It passes `prisma validate` on Prisma 5.19.1, and on 7.10.1 once the URL moves to `prisma.config.ts` (output in PR #11). It names every relation and its `onDelete` rule:

| Relation | onDelete | Why |
|---|---|---|
| RefreshToken → User, ChatThread → User | Cascade | They have no meaning without the user |
| User, Order, ChatThread → Sandbox | Cascade | Deleting an expired sandbox removes everything it created |
| Order → User | NoAction | Real users with orders cannot be deleted. NoAction is checked at the end of the statement, so the sandbox cascade can still remove a guest and that guest's orders together. |
| OrderLine, OrderEvent, Payment → Order; OrderLineIngredient → OrderLine | Cascade | Children of the order aggregate |
| OrderLine → Product; OrderLineIngredient, ProductIngredient → Ingredient | Restrict | Catalog rows are archived, never deleted. A delete attempt is a bug and should fail. |
| ProductIngredient → Product | Cascade | The recipe belongs to the product |
| OrderEvent → User (actor), AiUsage → User | SetNull | Keep the audit row if a user disappears |
| ChatMessage → User (sender) | Cascade | Must be Cascade. With NoAction, deleting a sandbox fails as soon as a guest has chatted. Postgres checks the sender FK when the cascade removes the users, before the thread cascade removes the messages (reproduced on Postgres 17, PR #11). Users are only ever deleted by sandbox cleanup, so nothing else is lost. |
| RefreshToken → RefreshToken (rotation) | SetNull | Rotation chain |

**Which PR creates which tables.** PR 3 creates users, refresh tokens, catalog, orders and payments. PR 5 adds `Sandbox`. PR 17 adds the chat tables. PR 19 adds `AiUsage` and `AiSuggestionCache`. Each of these PRs edits `apps/api/prisma/schema.prisma` and adds its own migration, copying its models from `docs/v2-schema.prisma`.

### 5.3 Rules in the database and rules in the service

**SQL `CHECK` constraints.** These are rules that fit within one row. They are hand-written in the migration of the PR that creates the table:

- Money, kcal and grams ≥ 0. `orders.total_vnd = subtotal_vnd + delivery_fee_vnd`.
- `order_lines.quantity` between 1 and 20. Portions between 1 and 5 (`order_line_ingredients`, `product_ingredients`). `ingredients.max_portions` between 1 and 5.
- `order_lines`: `(kind = 'PRODUCT') = (product_id IS NOT NULL)`.
- `products`: `(kind = 'SIDE') = (kcal IS NOT NULL)`.
- `users`: `email = lower(email)`.
- `chat_messages`: body length between 1 and 2,000 characters.

**Service rules.** These rules span rows. Each is enforced in one service method inside the transaction that writes the rows, and each has a named integration test:

| Rule | Enforced in | Test |
|---|---|---|
| `subtotalVnd = Σ unitPriceVnd × quantity`, `totalKcal = Σ unitKcal × quantity` | `OrdersService.place` | `orders.totals.spec` |
| A custom bowl line satisfies the bowl rules and its snapshots match the catalog at order time | `OrdersService.place` via `quoteBowl` | `orders.custom-bowl.spec` |
| `Payment.amountVnd = Order.totalVnd` | `OrdersService.place` | `orders.totals.spec` |
| Card order in PLACED or later ⇒ payment SUCCEEDED, or REFUNDED after a cancel | `OrdersService.applyEvent` | `payments.consistency.spec` |
| `Order.sandboxId = User.sandboxId`, `ChatThread.sandboxId = customer's sandboxId` | `OrdersService.place`, `ChatService.openThread` | `sandbox.scope.spec`. A row that breaks this rule blocks that sandbox's cleanup. The spec therefore runs every row-writing flow inside a sandbox, then asserts that cleanup removes it completely. |

**Bowl totals.** A custom bowl is a list of `{ingredientId, portions}`. A single pure function in `packages/domain` serves both the web (the live total) and the API (the stored total):

```ts
quoteBowl(catalog: IngredientSnapshot[], selection: Selection[]):
  { ok: true; kcal: number; priceVnd: number } | { ok: false; violations: Violation[] }
```

The rules are 1 base, 1–2 proteins, up to 5 toppings, 1–2 sauces, and up to 2 crunch. Each ingredient allows 1 to `maxPortions` portions and must be available and in the catalog. The price is a fixed bowl fee plus Σ price × portions. kcal is Σ `kcalPerPortion` × portions. **A signature bowl's kcal is computed from its recipe when it is read**, with the same function, and is never stored. An ingredient edit therefore changes every product that uses it at once. Sides store their kcal. The API never trusts a price, a total or a kcal value from the client.

### 5.4 Order state machine

```
 AWAITING_PAYMENT ──pay ok──▶ PLACED ──▶ PREPARING ──▶ OUT_FOR_DELIVERY ──▶ DELIVERED
        │                       │            │                │
        │ declined / expired /  │ owner or   │ admin          │ admin, reason required
        │ owner cancels         │ admin      │                │ (e.g. delivery failed)
        ▼                       ▼            ▼                ▼
                               CANCELLED (terminal)
```

| From | To | Who |
|---|---|---|
| (new, card) | AWAITING_PAYMENT | system, on create |
| (new, cash) | PLACED | system, on create |
| AWAITING_PAYMENT | PLACED | system, on payment success |
| AWAITING_PAYMENT | CANCELLED | system (declined or expired after 15 min), owner |
| PLACED | PREPARING | admin |
| PLACED | CANCELLED | owner, admin |
| PREPARING | OUT_FOR_DELIVERY | admin |
| PREPARING | CANCELLED | admin |
| OUT_FOR_DELIVERY | DELIVERED | admin |
| OUT_FOR_DELIVERY | CANCELLED | admin, with a required reason. This is how a failed delivery is recorded. |
| DELIVERED, CANCELLED | (none) | — |

Any other pair returns `409 ORDER_INVALID_TRANSITION`. The table is data in `packages/domain`, and `canTransition(from, to, actor)` is tested for all 36 pairs × 3 actors (owner, admin, system). A transition runs as one transaction: `UPDATE … WHERE id = $1 AND status = $from AND version = $v`, an `OrderEvent` insert, and any payment change. If zero rows update, the caller gets `409 ORDER_CONFLICT`.

### 5.5 Payment state machine

| From | To | Trigger |
|---|---|---|
| PENDING | SUCCEEDED | card "pay" succeeds; or the cash order becomes DELIVERED |
| PENDING | FAILED | card "pay" is declined (the order is then CANCELLED) |
| PENDING | VOIDED | order cancelled before any payment (both methods) |
| SUCCEEDED | REFUNDED | card order cancelled after payment |
| FAILED, VOIDED, REFUNDED | (none) | — |

The payment module never writes `Order`. It calls `OrdersService.applyEvent()`, which changes both in one transaction. The simulated provider is a page with "Pay" and "Decline" buttons that calls `POST /payments/:orderId/simulate`. It is owner-only and valid only while the payment is PENDING. A job running every minute cancels card orders left unpaid for 15 minutes.

## 6. API

### 6.1 Conventions

- Base path `/api/v1`, JSON only. OpenAPI 3.1 is generated from `packages/contracts` and served at `/api/docs`.
- **Validation at the boundary:** a global `ZodValidationPipe` parses body, query and params. Unknown keys are rejected. Contract tests parse responses.
- **Errors:** RFC 9457 `application/problem+json` with `type`, `title`, `status`, `code` (from a closed list in `packages/contracts`), `detail`, optional `errors[{path, code}]`, and `traceId`. Unknown errors become 500 `INTERNAL` without internals. Errors are never swallowed.
- **Pagination:** cursor-based, with at most 50 items. An empty list is `200 []`.
- **Idempotency:** `POST /orders` requires an `Idempotency-Key` header. The order stores the key and a hash of the request body. The same key with the same body returns the first order (201 the first time, 200 on a replay). The same key with a different body returns `422 IDEMPOTENCY_KEY_REUSED`. The web makes a new key for each checkout attempt, so a retry after a declined card starts a new order instead of replaying the cancelled one.
- **Config:** a Zod schema parses the environment at boot. A missing secret stops the process, and no secret has a default.
- **CORS:** an exact-origin allowlist from config, with `credentials: true`, for both HTTP and the socket.
- **Client IP:** the API trusts `CF-Connecting-IP` only when the TCP peer is in `TRUSTED_PROXY_IPS`. In production that list holds one address: the fixed IP of the `cloudflared` container on the compose network (§11.3). Loopback cannot be used as the signal. A port published on `127.0.0.1` reaches the container from the Docker bridge gateway (for example `172.17.0.1`), not from loopback. A container on the same compose network is seen at its own address. Both facts were reproduced on this host (PR #11).
  - Peer in the list, header present: the client IP is the header value.
  - Peer in the list, header missing: one shared bucket with the strictest limit.
  - Peer not in the list: the client IP is the peer address, and any header is ignored.
  - In development the API runs natively, the list is empty, and the peer address is used.
  - PR 4a tests all four cases. PR 21a shows two header values landing in two separate buckets.
- **Rate limits** (in memory, single instance, with a bounded number of keys), keyed by the client IP above. An IPv6 client is keyed by its /64 prefix, because every subscriber holds at least a whole /64 and could otherwise rotate addresses inside it. An IPv4-mapped IPv6 address counts as its IPv4 address. The limits: sign-in and register 10 per minute, sandbox creation 5 per hour, writes 60 per minute per user. AI limits are in §9.4.
- **Logging:** pino JSON. Tokens, passwords, message bodies, phone numbers and addresses are never logged.
- **Health:** `/healthz` (process up) and `/readyz` (database answers within 1 s).

### 6.2 Authentication

- Register and sign in with email and password. Hashing uses argon2id, and passwords are 10–128 characters. Registration can be switched off (`REGISTRATION_ENABLED`), and is off on the public demo (§6.5).
- **Access token:** a 15-minute JWT (HS256) with the claims `sub`, `role` and `sbx` (sandbox id or null). There is no version claim. A role change or a revocation takes effect on the next refresh, at most 15 minutes later. The web keeps the access token in memory only.
- **Refresh token:** 256 random bits, stored only as a sha256 hash, valid for 30 days. It rotates on every use.
- **Two session slots per browser.** A visitor needs a customer view and an admin view open side by side, and the demo shows exactly that. A browser therefore holds up to two independent sessions:
  - **Cookies:** `poke_rt_customer` and `poke_rt_admin`, each `httpOnly; Secure; SameSite=Lax; Path=/api/v1/auth`.
  - **Which slot a tab uses** follows from its route: `/admin/*` uses `admin`, everything else uses `customer`.
  - **Server side:** `/auth/login`, `/auth/refresh` and `/auth/logout` take `X-Poke-Slot: customer | admin`, and read, rotate or clear only that slot's cookie. A slot accepts only its role: an ADMIN user cannot sign in to the customer slot, and the reverse returns `403 SLOT_ROLE_MISMATCH`.
  - **Web side:** the Web Lock and the `BroadcastChannel` are named per slot (`poke-refresh:admin`), so a token hand-off never crosses slots.
  - **Sockets** use the access token of their own tab.
- **Rotation races and reuse:** a slot's cookie is shared by all tabs of that slot. Once one tab rotates the token, every later request sends the new cookie. A race happens only when two refreshes leave before either response comes back. The rule:
  - A presented token that was **replaced less than 10 seconds ago** gets `409 REFRESH_RACE` and is not revoked. The client waits 200 ms and retries once, now carrying the new cookie.
  - A replaced token presented **after** the grace window, or a revoked one, is reuse. The whole family is revoked and the response is `401 REFRESH_REUSED`.
  - The web also serialises refreshes across tabs of a slot with the Web Locks API and passes the new access token to the slot's other tabs over `BroadcastChannel`, so the grace path is rare.
  - **Accepted edge case:** if a rotate response is lost on the network, the browser keeps the old cookie, presents it again after the grace window, and that slot is signed out. The visitor signs in again (or starts a new demo).
  - PR 4b tests: two concurrent refreshes with one cookie give one 200 and one 409, and the family stays valid. The same token presented after 11 s revokes the family. Rotating the customer slot leaves the admin slot's cookie untouched.
- **CSRF:** the cookie is read only by `/auth/refresh` and `/auth/logout`. Both require an allowlisted `Origin` and the header `X-Requested-With: poke-web`.
- Web (`poke.kanenguyen.com`) and API (`poke-api.kanenguyen.com`) share one registrable domain, so the API is same-site and a `SameSite=Lax` cookie is sent. The design depends only on that. Hostnames come from configuration.

### 6.3 Authorization

There are two roles, `CUSTOMER` and `ADMIN`. Every route declares exactly one policy: `public`, `authenticated`, `owner(resource)` or `admin`. A route with no policy fails at boot. Ownership is checked inside the query (`where: { id, userId }`). A resource the caller does not own returns 404. Admin queries go through one helper, `scopeFor(actor)` (§6.5). The authorization-matrix test runs every route as anonymous, customer A, customer B, real admin, sandbox-1 admin and sandbox-2 admin.

### 6.4 Resources

| Method & path | Policy | Purpose |
|---|---|---|
| POST /auth/register · /auth/login · /auth/refresh · /auth/logout | public | Session lifecycle (refresh and logout use the cookie) |
| GET · PATCH /me | authenticated | Profile, locale |
| POST /demo/sandboxes | public | Create a sandbox and return a session for its customer |
| POST /demo/sandboxes/current/admin-session | sandbox customer | Set the admin-slot cookie for the same sandbox's admin |
| GET /ingredients · /products · /products/:slug | public | Catalog and bowl rules |
| POST /bowls/quote | public | Server-side quote, the same function the web uses |
| POST /orders | authenticated | Place an order |
| GET /orders · /orders/:id | owner | History, detail, timeline |
| POST /orders/:id/cancel | owner | Cancel while AWAITING_PAYMENT or PLACED |
| POST /payments/:orderId/simulate | owner | `{outcome: "succeed" or "decline"}` |
| GET /chat/thread · /chat/thread/messages | authenticated | The caller's support thread |
| POST /ai/bowl-suggestions | authenticated | §9 |
| GET /admin/orders, POST /admin/orders/:id/transition | admin | Board and transitions |
| /admin/ingredients, /admin/products (+ recipe, archive) | admin; writes need a real admin | Catalog management |
| GET /admin/stats?from&to | admin | §7.3 |
| GET /admin/chat/threads · /admin/chat/threads/:id/messages | admin | Support inbox |
| GET /healthz · /readyz | public | Health |

That is about 32 routes, against 69 in v1.

### 6.5 Public demo: sandboxes

Shared demo accounts would show one visitor's orders, address and chat to the next visitor, and would put everyone on one AI quota. If the admin account were public, any visitor could read every customer's details and archive the menu. v2 isolates visitors instead:

- **"Try the demo"** calls `POST /demo/sandboxes`. This creates a `Sandbox` that expires after 24 hours, with a guest customer and a guest admin. Their emails are random addresses under `@sandbox.invalid`, and their passwords are random and never shown. The call returns a session for the customer. Limits: 5 per hour per client IP, 500 sandboxes alive at once.
- **"Open admin view"** works from the customer tab, signed in as the sandbox customer. It calls `POST /demo/sandboxes/current/admin-session`, which sets the `poke_rt_admin` cookie for that sandbox's admin (§6.2), then opens `/admin` in a new tab. The new tab refreshes in the admin slot. The customer tab keeps its own session, so both views run side by side in one browser. The endpoint only ever issues the admin of the caller's own sandbox.
- **Expiry:** once a sandbox expires, its refresh tokens are refused (`401 SANDBOX_EXPIRED`). Cleanup deletes only sandboxes that expired more than 15 minutes ago, which is longer than an access token lives. So no valid token ever points at a deleted user.
- **Scope:** `scopeFor(actor)` returns `{ sandboxId: null }` filtering nothing for a real admin. For a sandbox admin it returns rows whose `sandboxId` is their own sandbox or the fixed **seed sandbox**. The seed sandbox never expires and holds 60 days of fictional orders, so the board and the statistics are not empty. A sandbox admin can transition only their own sandbox's orders, not seed orders. Orders, chat threads and statistics all go through `scopeFor`.
- **Catalog writes** need a real admin. The catalog write routes use the policy `admin({ real: true })`, added in PR 6 together with those routes. Sandbox admins see the catalog pages read-only, and their writes return `403 DEMO_READ_ONLY`. The real admin account is not public. The `prod` seed profile (PR 3) creates it from `ADMIN_EMAIL` and `ADMIN_PASSWORD` and never creates the development accounts. Kane keeps the credentials.
- **Quotas** (AI, writes) are per user, so each sandbox has its own, on top of the per-IP limits.
- **Privacy:** on the public deploy, registration is off, so every customer is a sandbox guest. Checkout in a sandbox pre-fills a fictional name, phone and address, with a notice not to enter real personal data. A job deletes expired sandboxes hourly, and the cascade removes their users, orders and chat. The README states this.

### 6.6 Module boundaries (`apps/api/src/modules`)

| Module | Owns | May call |
|---|---|---|
| `config`, `prisma`, `logger`, `http` (client IP, rate limits, problem filter) | infrastructure | none |
| `auth` | credentials, tokens, guards, policy decorator | `users` |
| `users` | `User` | none |
| `demo` | `Sandbox`, `scopeFor`, cleanup job | `users` |
| `catalog` | `Ingredient`, `Product`, recipes | `domain` |
| `orders` | `Order`, lines, events, transitions | `catalog`, `demo`, `domain` |
| `payments` | `Payment`, `PaymentProvider`, expiry job | `orders.applyEvent` |
| `realtime` | Socket.IO gateway, rooms, handshake auth | listens to domain events |
| `chat` | threads, messages | `realtime`, `demo` |
| `stats` | read-only SQL over orders | `demo` |
| `ai` | `AiClient`, prompt, caps, `AiUsage`, cache | `catalog`, `domain` |

Modules talk through exported services and an in-process event bus (`order.status_changed`, `chat.message_created`). Only `orders` writes `Order`. ESLint `no-restricted-imports` enforces the edges (added in PR 4a with the first modules). Controllers parse, call one service method, and map the result.

## 7. Web

### 7.1 Structure (`apps/web/src`)

```
app/        router (React Router, library mode), providers, layout, error boundary
features/   auth/ demo/ menu/ bowl-builder/ cart/ checkout/ orders/ chat/ ai-suggest/
            admin/{orders, catalog, stats, chat}/
shared/     api client, realtime client, ui primitives, i18n, formatters (VND, kcal)
```

Server state uses TanStack Query. The cart is a Zustand store persisted to `localStorage` that holds ids and quantities only. Prices always come from the live catalog. Forms use react-hook-form with resolvers built from the contracts. Admin routes are lazy chunks.

### 7.2 Customer flows

1. **Menu (`/`).** Signature bowls and sides with kcal and price, a language switch, and a "Try the demo" button.
2. **Bowl builder (`/build`).** Ingredients by category, a sticky live total from `quoteBowl`, inline rule violations, and "start from a signature bowl".
3. **Cart**, with live subtotals.
4. **Checkout (`/checkout`).** Sign in or start a demo, keeping the cart. Contact and address (pre-filled with fictional data in a sandbox). Cash on delivery or simulated card. The API recomputes everything. If a price changed since the cart was filled, the API returns `409 CART_STALE` with the new totals, and the customer confirms them.
5. **Simulated payment (`/pay/:orderId`)**, card only.
6. **Order tracking (`/orders/:id`).** A timeline from `OrderEvent`, live over the socket, with a Cancel button while cancellation is allowed. `/orders` lists history.
7. **Support chat:** a drawer on every page for signed-in customers.

### 7.3 Admin flows (`/admin`)

- **Orders board:** columns by status, new orders arrive live, and buttons show only legal next statuses. Cancelling from Out for delivery asks for a reason.
- **Catalog:** ingredients and menu items, with a recipe editor that shows the computed kcal. It is read-only for sandbox admins.
- **Statistics** for a date range (default 30 days), bucketed in `Asia/Ho_Chi_Minh`: revenue per day from DELIVERED orders, orders per status, average order value, top 5 products, top 5 ingredients in custom bowls, and average custom-bowl kcal.
- **Support inbox:** threads by last message, with unread markers.

### 7.4 Visual design

The web app's look is **Direction 1, "Market Table"**: warm, photo-led and friendly. Kane picked the direction (decision 17), the timing right after plan PR 13 (decision 14), AI-generated dish photos (decision 15) and their style, shot from above on a light stone surface (decision 16). He also chose the mark beside the wordmark, the letter p whose bowl is a poke bowl (decision 24, §7.4.11). Everything else in this section comes from the design brief and the reference, among them the speckled off-white bowl and the grey of the table, the fonts, a photo for every product, and the statement that the photos are AI-generated. This section is the specification that plan PRs 13a to 13d build and that their reviewers check; every later screen (PRs 14 to 18 and 20) is built from it. The reference a reviewer compares against is in [`docs/design/market-table/`](design/market-table/README.md): its `tokens.css`, the direction's notes and the screenshots. Where the reference and this section differ, this section wins.

#### 7.4.1 Principles

- **The photo leads.** A dish is shown by its photo, cut out as a circle at the bowl's rim, at the sizes §7.4.7 sets. Ingredients are shown by flat drawings.
- **One main action per screen.** At most one solid terracotta (`brand`) button or link per screen state: the main action in the table below, or none. Every other action is quiet, brand-quiet, danger-quiet, a text button or a link. The pressed language button shows a state, not an action, and is not counted. The header's "Sign in" is quiet on every page.

| Page | State | Main action | Changed by |
|---|---|---|---|
| Menu `/` | no session | "Try the demo" | 13c |
| Menu `/` | a demo or a session runs | none ("Open admin view" is quiet) | 13c |
| Builder `/build` | any | "Add to cart" | 13c |
| Cart `/cart` | with lines / empty | "Checkout" / "Build a bowl" | 13c |
| Checkout `/checkout` | no session | "Try the demo"; the sign-in form's "Sign in" is quiet on this screen | 13d |
| Checkout `/checkout` | signed in / the `CART_STALE` panel shows / empty cart | "Place order" / "Confirm and place order" / "Build a bowl" | 13d |
| Pay `/pay/:orderId` | before paying / paid / declined | "Pay" ("Decline" is quiet) / "See your order" / "Try again" | 13d |
| Order placed `/order-placed/:orderId` | no session | "Try the demo" | 13d |
| Order placed `/order-placed/:orderId` | awaiting payment / otherwise | "Pay now" / none | 13d |
| Orders `/orders` | no session | "Try the demo"; "Sign in" is quiet | 13d |
| Orders `/orders` | with orders / none yet | none (each order's "Pay now" is quiet) / "See the menu" | 13d |
| Order detail `/orders/:id` | no session | "Try the demo"; "Sign in" is quiet | 13d |
| Order detail `/orders/:id` | awaiting payment / otherwise | "Pay now" / none ("Cancel order" and "Yes, cancel it" are danger-quiet, "Keep it" is quiet) | 13d |
| Sign in `/login`, `/admin/login` / Register `/register` | any | "Sign in" / "Create account" | 13d |
| Not found, the error page | any | none | no change (already quiet) |
- **Warm, not loud.** Every colour comes from §7.4.2 (no neutral grey, no `#000`), every corner from the radius tokens of §7.4.5 (no square corner on a card, button, pill or input), shadows are the warm brown ones of §7.4.5, and there is no emoji.

#### 7.4.2 Colour tokens

Each token is a `--color-*` variable in the `@theme` block of `apps/web/src/app/theme.css`, so Tailwind 4 makes it a utility (`bg-canvas`, `text-muted`). The dark values go in the existing `@media (prefers-color-scheme: dark) { :root { … } }` block; dark mode follows the system setting, as today. The names keep the eleven that `theme.css` already has and add eight; the hex values replace today's `oklch` values.

| Token | Light | Dark | Role |
|---|---|---|---|
| `canvas` | `#fbf5ec` | `#1c1613` | page background, the cream paper |
| `surface` | `#ffffff` | `#262019` | cards, inputs, quiet buttons, the header |
| `surface-muted` | `#f4eadb` | `#30281f` | oat: panels, pills, badges, hover of a quiet button |
| `line` | `#eadccb` | `#3f342a` | hairlines and card edges; never the only boundary of a control |
| `line-strong` | `#947f6c` | `#8f7d6c` | border of a control: quiet button, stepper, input |
| `ink` | `#2a1f1a` | `#f8f0e6` | text |
| `muted` | `#6b5a4e` | `#c9b8a8` | secondary text |
| `brand` | `#c4471f` | `#f2805c` | terracotta: the main action's fill, selected borders, timeline markers |
| `brand-strong` | `#a3391a` | `#ffa284` | links, brand text, the main action on hover |
| `on-brand` | `#ffffff` | `#1c1613` | text and icons on `brand` and `brand-strong` |
| `brand-soft` | `#fde4d8` | `#4a2a1e` | a selected card, the build-your-own banner |
| `accent` | `#f4b740` | `#f4b740` | mango: the "Max" pill, the Preparing badge, the shape behind the hero photo |
| `on-accent` | `#2a1f1a` | `#1c1613` | text on `accent` |
| `accent-soft` | `#e8efd5` | `#2f3a1f` | diet tags, the Delivered badge |
| `accent-strong` | `#44611c` | `#b9d88a` | text and icon on `accent-soft` |
| `highlight` | `#fff1c9` | `#4a3c14` | the timeline event that just arrived, and the `CART_STALE` confirmation panel at checkout; only text, links, the main action and the timeline marker sit on it (§7.4.3) |
| `danger` | `#b3261e` | `#ff978c` | error text, "Cancel order" |
| `danger-soft` | `#fbe3e0` | `#4a1e1a` | error panels, the Cancelled badge |
| `focus` | `#1f5aa6` | `#8cb8ff` | the focus ring |

The `--color-food-*` tokens of the reference `tokens.css` colour only the ingredient drawings (§7.4.8) and the mark's food (§7.4.11), and are never used for text or controls. Dark mode redefines only `--color-food-plate` among them.

#### 7.4.3 Contrast

Every pair below meets WCAG 2.2 AA: 4.5:1 for text (SC 1.4.3; no text here relies on the large-text 3:1), 3:1 for control boundaries, selected borders and the focus ring (SC 1.4.11). A disabled control is exempt, as SC 1.4.3 allows. A foreground and background that are not in this table are not used together until the pair is added here with its ratio.

The ratios are computed with the WCAG 2.2 relative-luminance formula from the hex values in [`tokens.css`](design/market-table/tokens.css), and truncated (never rounded up) to two decimals. Plan PR 13a turns this table into a unit test over `theme.css`, so a pair that drops below its minimum fails CI; plan PR 21c adds the mark's rows (§7.4.11) to it. A dash marks a scheme in which the pair is not used. The mark's three food colours have the same value in both schemes (§7.4.2; only `food-plate` changes in dark mode), and the favicon is one file on every ground, in the light `brand`, because a browser tab does not follow the app's theme.

| Pair | Use | AA minimum | Light | Dark |
|---|---|---|---|---|
| `ink` on `canvas` | body text | 4.5:1 | 14.79 | 15.84 |
| `ink` on `surface` | text on cards | 4.5:1 | 16.03 | 14.27 |
| `ink` on `surface-muted` | text on oat panels, pills and badges | 4.5:1 | 13.47 | 12.83 |
| `muted` on `canvas` | secondary text | 4.5:1 | 6.05 | 9.29 |
| `muted` on `surface` | secondary text on cards | 4.5:1 | 6.56 | 8.36 |
| `muted` on `surface-muted` | secondary text on oat panels | 4.5:1 | 5.51 | 7.52 |
| `brand-strong` on `canvas` | links and brand text | 4.5:1 | 6.13 | 9.16 |
| `brand-strong` on `surface` | links and brand text on cards | 4.5:1 | 6.65 | 8.25 |
| `brand-strong` on `surface-muted` | links on oat panels (the demo panel's link) | 4.5:1 | 5.58 | 7.42 |
| `brand-strong` on `highlight` | links on the `CART_STALE` panel | 4.5:1 | 5.91 | 5.52 |
| `on-brand` on `brand` | main action label, cart count, pressed language | 4.5:1 | 4.92 | 6.83 |
| `on-brand` on `brand-strong` | main action label on hover | 4.5:1 | 6.65 | 9.16 |
| `ink` on `brand-soft` | text in a selected card or the banner | 4.5:1 | 13.18 | 11.33 |
| `muted` on `brand-soft` | secondary text in a selected card | 4.5:1 | 5.39 | 6.64 |
| `brand-strong` on `brand-soft` | brand text on the brand tint | 4.5:1 | 5.46 | 6.55 |
| `on-accent` on `accent` | the "Max" pill, the Preparing badge | 4.5:1 | 8.93 | 9.96 |
| `ink` on `accent-soft` | text on the accent tint | 4.5:1 | 13.54 | 10.65 |
| `accent-strong` on `accent-soft` | diet tag, the Delivered badge | 4.5:1 | 5.96 | 7.59 |
| `accent-strong` on `surface` | accent text on cards | 4.5:1 | 7.06 | 10.17 |
| `ink` on `highlight` | the event that just arrived | 4.5:1 | 14.26 | 9.54 |
| `muted` on `highlight` | its time | 4.5:1 | 5.84 | 5.59 |
| `danger` on `canvas` | error text | 4.5:1 | 6.03 | 8.57 |
| `danger` on `surface` | error text and "Cancel order" on cards | 4.5:1 | 6.53 | 7.71 |
| `danger` on `danger-soft` | error panel, the Cancelled badge | 4.5:1 | 5.34 | 6.74 |
| `line-strong` on `canvas` | control border | 3:1 | 3.51 | 4.53 |
| `line-strong` on `surface` | control border on cards | 3:1 | 3.81 | 4.08 |
| `line-strong` on `surface-muted` | control border on oat panels | 3:1 | 3.20 | 3.67 |
| `line-strong` on `brand-soft` | stepper border in a selected card | 3:1 | 3.13 | 3.24 |
| `brand` on `canvas` | main action shape, selected border, the mark's letter (§7.4.11) | 3:1 | 4.53 | 6.83 |
| `brand` on `surface` | main action shape on cards, the mark's letter in the header | 3:1 | 4.92 | 6.15 |
| `brand` on `brand-soft` | selected card border, brand-quiet border on the banner, the check badge against its ring | 3:1 | 4.04 | 4.88 |
| `brand` on `surface-muted` | main action on an oat panel, the pressed language on its track | 3:1 | 4.13 | 5.53 |
| `brand` on `highlight` | main action on the `CART_STALE` panel, the arrived event's marker | 3:1 | 4.37 | 4.11 |
| `on-brand` on `danger` | the x on the Cancelled marker | 3:1 | 6.53 | 8.57 |
| `danger` on `highlight` | the Cancelled marker when that event just arrived | 3:1 | 5.81 | 5.16 |
| `focus` on `canvas` | focus ring | 3:1 | 6.30 | 8.87 |
| `focus` on `surface` | focus ring on cards | 3:1 | 6.83 | 7.99 |
| `focus` on `surface-muted` | focus ring on oat panels | 3:1 | 5.74 | 7.18 |
| `focus` on `brand-soft` | focus ring in a selected card | 3:1 | 5.62 | 6.34 |
| `focus` on `highlight` | focus ring on the `CART_STALE` panel | 3:1 | 6.08 | 5.34 |
| light `brand` on dark `canvas` | the favicon's letter on the app's dark `canvas` (§7.4.11); a browser's own tab colours are not among these grounds | 3:1 | — | 3.63 |
| light `brand` on dark `surface` | the favicon's letter on the app's dark `surface` | 3:1 | — | 3.27 |
| `food-outline` on `canvas` | the edge of the mark's salmon and leaf, light mode | 3:1 | 9.35 | — |
| `food-outline` on `surface` | the edge of the mark's salmon and leaf in the header, light mode | 3:1 | 10.14 | — |
| `food-salmon` on `canvas` | the edge of the mark's salmon, dark mode | 3:1 | — | 6.69 |
| `food-salmon` on `surface` | the edge of the mark's salmon in the header, dark mode | 3:1 | — | 6.02 |
| `food-greens-light` on `canvas` | the edge of the mark's leaf, dark mode | 3:1 | — | 8.85 |
| `food-greens-light` on `surface` | the edge of the mark's leaf in the header, dark mode | 3:1 | — | 7.97 |

Two limits follow from pairs that fail, so they are not used:

- **Nothing but text, links, the main action and the timeline marker on `highlight`.** A quiet button's, stepper's or input's `line-strong` border measures 2.73:1 on dark `highlight`.
- **The check badge keeps its ring.** A bare `brand` badge on the drawing's plate measures 2.19:1 in dark mode (`brand` on `--color-food-plate`), so the badge is always drawn with its 2 px `brand-soft` ring (§7.4.6), and is judged against that ring.

**The mark's food, in light and in dark (§7.4.11).** On light `canvas` the salmon measures 2.46:1 and the leaf 1.86:1, so in light mode their edge is the `food-outline` line (9.35:1 on `canvas`, 10.14:1 on `surface`). In dark mode the outline itself measures 1.76:1 on dark `canvas` and 1.58:1 on dark `surface`; kept, it would still leave the outline on the salmon (3.79:1) and on the leaf (5.01:1) to carry the edge, so this section allows the dark mark with or without it. Kane chose it without the outline (decision 25). In dark mode the fills are then the edge: the salmon 6.69:1 on dark `canvas` and 6.02:1 on dark `surface`, the leaf 8.85:1 and 7.97:1.

#### 7.4.4 Type

- **Fraunces** (display, variable): h1, h2, product names, prices, the order title, the stepper count and the wordmark. Weight 600 for h2, names and prices; 650 (`--font-weight-display`) for h1, the summary price, the order title, the stepper count and the wordmark. Optical size automatic, `SOFT` 100 and `WONK` 0 through `--font-display--font-variation-settings`. Roman only: no italics anywhere.
- **Be Vietnam Pro** (text): everything else. 400 body and captions; 500 labels (kcal pill, diet tag, slot badge, detail labels); 600 buttons, links, the cart pill, ingredient names, status badges; 700 the pressed language, step numbers, the cart count and `<strong>`.
- **Licence:** both families are under the SIL Open Font License 1.1. Their licence texts ship beside the font files as `OFL-Fraunces.txt` and `OFL-BeVietnamPro.txt` (the folder is flat).
- **Self-hosted:** WOFF2 files in `apps/web/public/fonts/` (Fraunces as one variable file per subset, Be Vietnam Pro as one file per weight and subset: ten files), each subset with its `unicode-range` and `font-display: swap`. The `@font-face` rules sit in `theme.css` right after `@import 'tailwindcss'`, which stays first, and outside `@theme`. In Tailwind 4 the class `font-display` sets the family, so the 650 weight is applied as `font-[650]` or `font-weight: var(--font-weight-display)`; it has no class of its own. No page requests a font from Google Fonts or any other host.
- **Vietnamese:** every Vietnamese letter and tone mark renders in these two families, with no fallback font: "Cá hồi truyền thống", "Đậu hũ vườn xanh" and "Gỏi rong biển" are the test strings. The `₫` sign (U+20AB) is in the vietnamese subset, so every page with a price loads it. Neither subset has `→` (U+2192): an arrow is an inline SVG icon.
- **Figures:** prices, kcal and counts use tabular figures (`tabular-nums`).

| Token | Size | Line height | Use |
|---|---|---|---|
| `--text-xs` | 0.8125rem | 1.25 | diet tags, the "Max" pill, the slot badge, detail labels, the cart count, the signed-in email in the header |
| `--text-sm` | 0.875rem | 1.35 | secondary text, quiet and text buttons, the language switch, the builder's "Start from" buttons, the signed-in name, the kcal pill, status badges, times; below 1024 px also nav links, the cart pill, the summary kcal and the builder bar's title (Be Vietnam Pro 600) |
| `--text-base` | 1rem | 1.55 | body, ingredient names, step numbers, the main action, brand-quiet buttons, inputs; below 1024 px also the lede and the build-your-own banner's text; from 1024 px nav links, the cart pill and the summary kcal |
| `--text-lg` | 1.125rem | 1.55 | large buttons, side names and prices; from 1024 px the lede and the build-your-own banner's text |
| `--text-xl` | 1.375rem | 1.3 | product names, prices, panel titles (the builder's "Start from" title, and its summary title from 1024 px), the order total, the stepper count |
| `--text-2xl` | 1.75rem | 1.2 | the builder's step titles (h2) at every width; below 1024 px the menu's section titles, the build-your-own banner's title and the summary price |
| `--text-3xl` | 2.25rem | 1.12 | the order title (its h1) below 1024 px; from 1024 px the menu's section titles and the build-your-own banner's title |
| `--text-4xl` | 3rem | 1.05 | from 1024 px: page titles (h1), the order title included, and the builder's summary price |
| `--text-5xl` | 4.25rem | 1 | the menu's hero title from 1024 px |
| `--text-h1-mobile` | 2.5rem | 1.08 | page titles (h1) and the hero title below 1024 px, except the order title |
| none | 1.5rem; 1.625rem from 1024 px | inherited | the wordmark |

Tracking: `--tracking-tight` (-0.02em) for display headings, `--tracking-snug` (-0.01em), `--tracking-normal`, `--tracking-wide` (0.02em) for small labels.

#### 7.4.5 Space, shape, shadow and motion tokens

| Token | Value | Use |
|---|---|---|
| `--spacing` | 0.25rem | Tailwind's spacing unit (unchanged) |
| `--spacing-gutter`, `--spacing-gutter-lg` | 1rem, 2rem | page side padding below 768 px, and from 768 px |
| Widths | 640, 768, 1024, 1200 px | from 640 px the bowl grid, the ingredient grid and the order details have two columns; from 768 px the wider gutter; from 1024 px the desktop layout (hero beside its text, the builder's sticky summary card, the larger titles); from 1200 px the header on one row |
| `--spacing-section`, `--spacing-section-lg` | 4rem, 5.5rem | space between page sections |
| `--container-page`, `--container-prose`, `--container-summary` | 77.5rem, 34rem, 23rem | page width, text measure, the builder's summary card |
| `--radius-sm`, `-md`, `-lg`, `-xl`, `-full` | 10px, 16px, 24px, 32px, 9999px | inputs; the highlight; ingredient cards and side cards; bowl cards, panels and the summary; pills, buttons and photos |
| `--shadow-sm`, `-md`, `-lg` | warm brown, three depths | resting controls; cards; a hovered card and the summary card |
| `--shadow-photo` | warm brown under a circle | every photo circle; in dark mode it adds a 1 px `line` ring |
| `--shadow-bar` | upward shadow | the builder's bottom bar below 1024 px |
| `--ease-out`, `--ease-in-out` | `cubic-bezier(0.22, 1, 0.36, 1)`, `cubic-bezier(0.65, 0, 0.35, 1)` | transitions |
| `--duration-fast`, `--duration-base` | 120ms, 200ms | presses; colour, border and shadow transitions |
| `--duration-highlight-hold`, `--duration-highlight` | 1000ms, 2000ms | the arrived event holds its highlight, then fades |

The exact values are those of the reference `tokens.css`. These tokens replace Tailwind's default type, radius and shadow scales, so PR 13a changes the look of every page at once; pages that 13c and 13d have not restyled yet look half-way until then.

#### 7.4.6 Components and states

Rules for every interactive element:

- **Focus:** on `:focus-visible`, a 3 px solid `focus` outline with a 3 px offset. Never removed, never replaced by a change of fill alone.
- **Touch target:** at least 44 × 44 px below 640 px of width. A link inside a sentence is exempt (WCAG 2.5.8).
- **Hover:** changes colour, border or shadow, or lifts a card by 2 px. Hover never carries information.
- **Disabled:** the `disabled` attribute (`aria-disabled="true"` on a link), 45 to 60 % opacity, `cursor: not-allowed`, no hover change.
- **Border widths:** a 1.5 px border in this section is the value in the CSS. Chromium 159, the Playwright build the captures use, computes and draws it as 1 px at a device pixel ratio of 1, 2 or 3, so a reviewer checks the CSS, not the computed width of a capture.
- **Selected or pressed:** shown by a shape or an icon as well as colour, and exposed with `aria-pressed`, `aria-current` or `checked`, or, for a selected ingredient, by its stepper and "Remove" replacing "Add" (§7.4.9).

| Component | Looks like | Hover | Disabled | Selected, pressed or current |
|---|---|---|---|---|
| **Button, primary** | Pill, `brand` fill, `on-brand` text 600, optional icon; at least 44 px tall (52 px in the builder's phone bar, 56 px in its desktop summary). At most one per screen state (§7.4.1). | `brand-strong` fill | 60 % opacity | Press scales to 0.98 |
| **Button, quiet** | Pill, `surface` fill, 1.5 px `line-strong` border, `ink` text | `surface-muted` fill | 60 % opacity | Press scales to 0.98 |
| **Button, brand-quiet** | Quiet, with a `brand` border and `brand-strong` text; for a second action on a `brand-soft` panel | `canvas` fill | 60 % opacity | Press scales to 0.98 |
| **Button, danger-quiet** | Quiet, with `danger` text and an x icon; "Cancel order" | `danger-soft` fill | 60 % opacity | Press scales to 0.98 |
| **Button, text** | No border, `ink` text 600 and an icon; "Remove" | underline | 60 % opacity | none |
| **Card** | `surface`, radius xl (a side card radius lg), `shadow-md`; a product card has its photo circle overlapping its top edge, so the card starts below the photo's centre line | A bowl card and a side card lift 2 px with `shadow-lg`; other cards do not move | Unavailable product: only the photo dims (60 % opacity) and there is no add button; the name, the price and the word "Unavailable" stay at full strength, so they keep their §7.4.3 ratios | none |
| **Panel** | `surface-muted`, radius xl, no shadow; the demo entry, order details | none | none | none |
| **Ingredient card** | `surface`, 1 px `line`, radius lg; the drawing on its plate, the name, kcal and price, a diet tag, and "Add" (quiet) on the right | `line-strong` edge | Unavailable: only the drawing dims (60 % opacity) and "Add" stays but is disabled; the name, kcal, price and the word "Unavailable" stay at full strength | `brand-soft` fill, 2 px `brand` border, a check badge on the drawing (a `brand` disc with an `on-brand` check inside a 2 px `brand-soft` ring), and a second row with the stepper and Remove |
| **Pill: kcal** | `surface-muted`, flame icon, `ink` text 500 at `--text-sm`, tabular figures | none | none | none |
| **Pill: diet tag** | `accent-soft`, `accent-strong` text and icon: leaf Vegan, sprout Vegetarian, fish Seafood, drumstick Meat. The word is always shown. One tag per ingredient, the first of its tags in that order (a vegan ingredient, also tagged vegetarian, shows Vegan only), and none when it has none of the four. | none | none | none |
| **Pill: Max** | `accent`, `on-accent` text, lock icon: "Max 3" when a portion count reaches its limit | none | none | none |
| **Badge: order status** | Pill at `--text-sm` with an icon and the status word: Awaiting payment and Placed on `surface-muted` (card, clock); Preparing on `accent` (pan); Out for delivery on `brand-soft` (bike); Delivered on `accent-soft` with `accent-strong` text (check); Cancelled on `danger-soft` with `danger` text (x) | none | none | none |
| **Badge: slot** | "Customer view" or "Admin view": `surface-muted` pill, 1 px `line` hairline, 500. Not interactive. | none | none | none |
| **Stepper** | Two round 44 px buttons, − and +, 1.5 px `line-strong` border on `surface`, the count between them in Fraunces 650 | `surface-muted` fill | At the minimum (−) or the maximum (+): dashed border, 45 % opacity | none |
| **Price** | The app's formatted amount (`159,000 ₫`, `159.000 ₫` in Vietnamese) in Fraunces 600, `ink`, tabular figures, beside a kcal pill. Totals in Fraunces at `--text-xl`, the builder's summary price at `--text-2xl`, `--text-4xl` from 1024 px (§7.4.4), and 650. A price is never coloured `brand`. | none | none | none |
| **Form field** | Label above (`--text-sm`, 500, `ink`); input `surface`, 1.5 px `line-strong`, radius sm, at least 44 px tall, `--text-base` (so a phone does not zoom); hint below in `--text-xs` `muted`, linked with `aria-describedby` | none | `surface-muted` fill, 60 % opacity | Error: 2 px `danger` border, `aria-invalid="true"`, and the message below with an icon, linked with `aria-describedby` |
| **Choice card** (payment method) | A `<label>` card holding a radio, the method name and a one-line note | `line-strong` edge | 60 % opacity | Checked: `brand-soft` fill, 2 px `brand` border, the radio's own dot |
| **Status timeline** | Ordered list. 32 px `brand` markers: a check for a past event, a ring for the event that just arrived, an x on `danger` for Cancelled; a `brand` line joins them. Each event: the status word (700), who did it, and the time in `muted` `--text-sm`. | none | none | The event that just arrived sits on `highlight`, radius md, for `--duration-highlight-hold`, then fades over `--duration-highlight`. Under reduced motion it stays until the next update. |
| **Header** | `surface`, 1 px `line` bottom edge. The wordmark (the mark of §7.4.11, the letter p whose bowl is a poke bowl, and "Poke Life" in Fraunces 650 as live text; the mark is hidden from assistive technology, and the link's accessible name stays "Poke Life"), the slot badge, nav links (600), the cart pill, the language switch and the session. Phones: row 1 holds the wordmark with the badge under it and the cart on the right; row 2 the nav, the language switch and the session. One row from 1200 px, in English and Vietnamese, signed out and signed in; from 1024 to 1199 px a signed-in session takes its own row. | Nav links: `brand-strong` | none | Current page: `aria-current="page"` and a 2 px `brand` bar under the link |
| **Cart pill** | Quiet pill: bag icon, the word "Cart", a count bubble (`brand` with `on-brand` above 0, `surface-muted` at 0). The link's accessible name starts with "Cart", and the link itself keeps `aria-live="polite"` and `aria-atomic="true"`, as today, so a screen reader hears "Cart (3)", not a bare number. | `surface-muted` fill | none | none |
| **Language switch** | EN and VI buttons in a `surface-muted` track, each with its `lang`; a group named "Language" | `ink` text | none | Pressed: `brand` fill, `on-brand` text, 700, `aria-pressed="true"` |
| **Session** | Signed out: "Sign in" quiet pill. Signed in: the name alone (600), on one line, cut with an ellipsis when it does not fit, then "Sign out" quiet pill (decision 19). "Signed in as" is not shown but stays in the accessible text, and the header shows no email. | as its button | none | none |
| **Demo entry** | A panel on the menu: one sentence on what the demo gives, "Try the demo" (the menu's main action), and a `muted` line with the session state; once a sandbox runs, "Open admin view" as a quiet button. Its status and error lines keep `role="status"` and `role="alert"`. | as its buttons | While busy: the button disabled | none |
| **Footer** | `muted` `--text-xs` on `canvas`: the credits (§7.4.7). A `contentinfo` landmark. | Links: `brand-strong` | none | none |

Icons are SVG drawn in this repository on a 24 grid, 2 px round strokes in `currentColor`, at 20 or 24 px. Seventeen are symbols `i-<name>` in the reference's [`drawings.svg`](design/market-table/drawings.svg): bag, bag-plus (the bowl card's add button, as in the reference), plus, minus, x, check, ring (the marker of the timeline event that just arrived), lock, leaf, sprout, fish, drumstick, flame, clock, pan, info and arrow. Two are not there, and plan PR 13a draws them the same way: bike and card. The file's `i-camera` belonged to the placeholder caption, which no longer applies, and is not used. An icon beside a word is hidden from assistive technology; a button that shows only an icon has an `aria-label`. A new icon is drawn the same way.

**Markup the tests read.** The web unit tests read the rendered HTML with regular expressions, and the restyling PRs keep their assertions as they are. So:

- An icon on a button, a link, or an element with `data-field`, `data-testid` or `role` is drawn by CSS on the element itself: a `::before` or `::after` whose `mask-image` is the icon's SVG as a `url("data:image/svg+xml,…")` in `theme.css` (the one `url(` form besides `/fonts/` that plan PR 13a's test allows), filled with `currentColor`. Such an element keeps its text as its only content, with no child element before or inside it. The one exception is the cart link: it keeps its `cart-count` span (the count bubble of the Cart pill), and its bag icon is drawn by CSS on the link. An `<svg aria-hidden="true">` element is used only where no test reads that markup.
- Decoration is added with classes on the existing elements, or with a wrapper `<div>` where no nesting is pinned. The attributes, classes and nesting that tests pin stay as they are; plan PRs 13a, 13c and 13d list them, file and line.

Each page follows its reference screenshot where one exists (menu, builder, order detail). A page without one (cart, checkout, pay, order placed, orders list, sign-in, register) is composed from the components above, with at most one main action, as §7.4.1 names for each state.

#### 7.4.7 Photos

- **The photos are AI-generated** (decision 15). All ten dish photos were generated with an AI image model; they are not photographs of food a restaurant made. As the design brief asks, the app says so in its footer on every page inside the app shell (the route error page is drawn outside it, with neither header nor footer) ("Dish photos are AI-generated." and "Ảnh món ăn được tạo bằng AI."), the repository's `README.md` says so under "Credits", and so does this section. The share image (§7.4.11) shows the Classic Salmon photo. The description that travels with a link to the site carries the footer's sentence, "Dish photos are AI-generated.", in the place Kane chose for the photo note (decision 26). Using the footer's sentence as the words is the builders' choice (plan PR 21d).
- **One style.** Shot straight from above on a light stone surface (decision 16); the design brief adds a square 1024 × 1024 source, one dish centred in a speckled off-white bowl or plate, a light grey table, and nothing crossing the rim. A photo that does not match is not used.
- **Every product has one** (design brief). The ten seeded products each have their own photo, named by the product slug.

| Photo | Product | Bowl ratio |
|---|---|---|
| `classic-salmon` | Classic Salmon | 0.73 |
| `spicy-tuna` | Spicy Tuna | 0.66 |
| `tropical-shrimp` | Tropical Shrimp | 0.68 |
| `garden-tofu` | Garden Tofu | 0.68 |
| `teriyaki-chicken` | Teriyaki Chicken | 0.59 |
| `salmon-tuna-duo` | Salmon & Tuna Duo | 0.58 |
| `miso-soup` | Miso soup | 0.50 |
| `salted-edamame` | Salted edamame | 0.70 |
| `gyoza` | Vegetable gyoza | 0.64 |
| `matcha-mochi` | Matcha mochi | 0.55 |

- **Bowl ratio:** the diameter of the bowl's or plate's rim divided by the frame width, to two decimals. Every ratio in the table was confirmed on the ten originals that ship (the files the WebP set is made from): each one, cut at its ratio with the rule below, shows no grey table inside the circle and keeps its rim. The Teriyaki Chicken photo was replaced after the reference mockup was made, so its ratio is 0.59, not the mockup's 0.71. PR 13b checks the same on screen.
- **The circle crop:** a wrapper with `border-radius: 50%` and `overflow: hidden` carries the photo's ratio as `--bowl`; the `<img>` uses `object-fit: cover` and `transform: scale(calc(1.03 / var(--bowl)))`, so the bowl fills the circle at 103 % and the table disappears. `--shadow-photo` sits under the circle.
- **Files:** `apps/web/public/images/products/<photo>-<w>.webp`, with `<w>` 192, 384, 768 and 1024 (four files per photo, forty in all). WebP only (every supported browser decodes it), sRGB, no metadata, and no file over 200,000 bytes. The PNG originals are not in the repository.
- **`imageUrl`:** the seed sets each product's `imageUrl` to `/images/products/<photo>-1024.webp`, a path the web app serves. The photo component builds `srcset` from that name with the four widths. Any other `imageUrl` (an admin's `https` URL) is shown as a single source with a ratio of 1. A product without one shows a `surface-muted` circle with the bowl mark and `alt=""`. The product write contract accepts only `http(s)` URLs, so an admin edit keeps a seeded `imageUrl` by not sending the field. No screen sets an `imageUrl` (plan PR 15), and the deployed web's `img-src` allows only its own origin and `data:` (plan PR 21a). So a URL on another host, which only a real admin's API call can set, is not fetched until Kane allows that host and 21a's header lists it.
- **Sizes a page may request** (the circle's diameter in CSS px; `sizes` is the diameter × 1.03 ÷ the bowl ratio, because the image is wider than the circle):

| Place | Phone | From 1024 px | Loading |
|---|---|---|---|
| Menu hero (Classic Salmon) | 264 | 500 | eager, `fetchpriority="high"` |
| Bowl card | 232 | 240 | `loading="lazy"` |
| Side card | 104 | 132 | `loading="lazy"` |
| Cart line (the order page lists its items without photos, as the reference does) | 48 | 48 | `loading="lazy"` |
| Builder "Start from" button | 28 | 28 | eager |

  Every `<img>` has `width="1024"`, `height="1024"` and `decoding="async"`.
- **Alt text:** in the page's language, from the product's name in that language: a bowl is "`{name}` poke bowl, from above" (vi "Bát `{name}`, nhìn từ trên xuống"), a side is "`{name}`, from above" (vi "`{name}`, nhìn từ trên xuống"). A photo inside a control or a line whose own text names the product (a "Start from" button, a cart or order line) has `alt=""`. The menu hero is the one photo whose alt names the dish, not a product, because it does not follow the catalog: "Salmon poke bowl, from above" (vi "Bát cá hồi, nhìn từ trên xuống"), from plan PR 15 on.
- **Dark mode:** the same photos; the circle gains its 1 px `line` ring from `--shadow-photo`.

#### 7.4.8 Ingredient drawings

- One flat drawing per ingredient (20 today): 2 to 4 shapes on a 40 × 40 grid, filled from the `--color-food-*` tokens, with a 1.5 px outline in `--color-food-outline` and round joins. The cube foods (salmon, tuna, tofu, mango) share one recipe: a base face, a `--color-food-shine` top and a `--color-food-shade` side.
- Their sources, with the icons and the bowl mark (`mark-bowl`), are in the reference's [`drawings.svg`](design/market-table/drawings.svg). Seven symbol ids there are short forms of the seed slug (`greens`, `chicken`, `seaweed`, `ginger`, `mayo`, `onion`, `tempura` for `mixed-greens`, `teriyaki-chicken`, `seaweed-salad`, `pickled-ginger`, `spicy-mayo`, `crispy-onion`, `tempura-flakes`); the app keys drawings by the seed slug.
- Inline SVG in one React component keyed by the ingredient slug, with a neutral fallback drawing for a slug it does not know (an ingredient an admin adds later). No icon package, no image file and no sprite fetched over the network.
- Each drawing sits on a plate disc in `--color-food-plate`, so dark foods keep their shape on dark cards. In the builder the 56 px disc is tinted with the food's main colour at 24 %; near-white foods (sushi rice, tofu) use `surface-muted` instead.
- A drawing is decorative (`aria-hidden="true"`): the ingredient's name is always beside it.
- A new ingredient gets its food token, its drawing and its tint in the same pull request that adds it to the seed.

#### 7.4.9 Accessibility and motion

- **Focus visible** on every interactive element (§7.4.6). A sticky bar never hides the focused control: the builder sets `scroll-padding-bottom` to the bar's height (WCAG 2.4.11).
- **44 px touch targets** on phones (§7.4.6).
- **Nothing by colour alone:** a selected ingredient has its check badge, and its stepper ("One more portion of {name}", "One less portion of {name}") and "Remove {name}" replace "Add {name}", which is how assistive technology hears that it is selected; a status has its word and icon; an error has its text, icon and `aria-invalid`; a diet tag has its word; the current page has its bar and `aria-current`; the cart shows its number.
- **Reduced motion:** every transition and every transform that moves sits inside `@media (prefers-reduced-motion: no-preference)`: colour, border and shadow transitions (`--duration-base`, `--ease-out`), the 2 px card lift and the 0.98 press. Under `reduce` nothing moves, and the arrived event's highlight stays static until the next update. A static transform is not motion and applies in both modes: the photo crop's `scale` (§7.4.7) stays outside the guard, or every reduced-motion visitor would see the grey table around each bowl.
- **Structure:** one `h1` per page, no skipped heading level, and the landmarks `banner`, `main` and `contentinfo`. `<html lang>` follows the chosen language.

#### 7.4.10 Dependencies

The design adds **no runtime dependency**: no UI kit, icon set, font package, animation library or image library. It is Tailwind 4 (already installed), CSS, inline SVG and the files in `apps/web/public/`. PRs 13a to 13d add no package at all, runtime or development, and no image or font tooling. A PR that finds it needs a package stops and asks Kane, through the coordinator, before adding it.

#### 7.4.11 The mark

Kane chose the mark on 2026-12-24 (decision 24). He had written "mà sao cái poke life v2 không thấy logo v bro". Asked "Logo cho poke-life v2 làm theo cách nào?", he picked "Làm ba mẫu cho tôi chọn"; shown the three samples and asked "Chọn mẫu logo nào cho poke-life v2?", he picked "Mẫu 2, chữ p có cái tô". Shown the dark mark with and without the brown outline around the food, and asked "Logo trên nền tối: bỏ viền nâu quanh miếng cá và chiếc lá, hay giữ viền?", he picked "B, bỏ viền" (decision 25). The builders' reading, not Kane's words: sample 2 is the one they named "A p with a bowl", described below. Plan PR 21c builds it.

- **What it is:** the p of Poke, drawn so that the letter's round part, which type designers call its bowl, is a poke bowl seen from above, with a cube of salmon and a leaf inside it. The ring is the bowl's rim seen from above, as the photos are shot (§7.4.7).
- **Drawn after Fraunces.** The letter is drawn by hand, not set from the font file, in the manner of Fraunces at weight 650 with `SOFT` 100 and `WONK` 0: a flag at the top of the stem, a bracketed foot, a full round bowl. The mark's letter and the wordmark share Fraunces: the words beside it stay live Fraunces text (§7.4.4), and a change to the wordmark's weight or axes redraws the letter to match.
- **Forms**, each on the 40 grid of `BowlMark` and the ingredient drawings, with their sources in `docs/design/logo/` (plan PR 21c):
  - colour, light: the letter in `brand`; the salmon in `food-salmon` with `food-salmon-fat` lines, and the leaf in `food-greens-light`, both outlined 1.2 in `food-outline` with round joins;
  - colour, dark: the letter in the dark `brand`; the food's fills as in light, without the outline, as Kane chose (decision 25; §7.4.3, "The mark's food");
  - one ink: the letter and the food in `ink` (the dark `ink` in dark mode), the salmon's lines cut out;
  - the favicon: the letter alone, in the light `brand` on every ground. It has a 16 px drawing on a 16 grid, so that the stem, the ring and the counter fall on whole pixels, and the 40-grid letter serves 32 and 48 px and the 180 px home-screen icon, which sits on an opaque `canvas` square. That icon is new: Kane saw the letter at 16, 32 and 48 px on a transparent ground, and is shown the home-screen icon in plan PR 21c's captures.
- **Smallest sizes:** the full mark from 32 px; the header draws it at 32 px below 1024 px and at 36 px from 1024 px. Below 32 px the food no longer holds and only the letter is used, and at 16 px only the 16 px drawing.
- **The lockup:** the mark, an 8 px gap, and "Poke Life" in Fraunces 650 with `--tracking-snug`, as the header sets them (§7.4.6). The words are never drawn into the mark, and the mark is hidden from assistive technology.
- **The share image** (decision 26): the picture a chat or a feed shows for a link to the site. It is 1200 × 630 px on `canvas`.
  - It holds the Classic Salmon photo at 392 px, cut as `ProductPhoto` cuts it (a circle at the bowl's rim, `scale(calc(1.03 / 0.73))`, `--shadow-photo` under it, §7.4.7). Behind it to the upper right is the menu hero's mango shape in `accent`, and under it the light lockup at 330 px.
  - Everything that matters sits in the middle 630 × 630 px (x 285 to 915), because some previews show only that square.
  - It carries no words but the name. Its description carries the photo note (§7.4.7).
  - Its source is `docs/design/logo/share.html`, and its file is `apps/web/public/share.png` (plan PR 21d).
- **Contrast:** the letter is held to 3:1 against its ground, as the main action's shape is. The food's edge is its outline in light mode and its fill in dark mode (§7.4.3). Pairs inside the drawing, such as the outline on the salmon (3.79:1) and the fat lines on the salmon (2.15:1), are the ingredient drawings' kind of use and have no minimum.
- The drawn bowl, `BowlMark` (`mark-bowl` in the reference's `drawings.svg`, §7.4.8), stays the drawing of a product without a photo (§7.4.7). It is no longer the header's mark.

## 8. Realtime

- Socket.IO on the API server, namespace `/rt`, using the same CORS allowlist.
- **Authentication:** the client connects with `auth: { token: <access JWT> }`. Handshake middleware verifies the token and rejects the connection otherwise. The server disconnects a socket when its token expires, and the client refreshes over HTTP and reconnects. Anonymous sockets are not allowed.
- **Rooms:** `user:{id}`, `admins:{sandboxId or "real"}`, and `order:{id}`. Joining `order:{id}` is checked for ownership or admin scope.
- **Server to client:** `order.updated {id, status, at}` goes to the order room, the owner and the admins in scope. `chat.message` goes to the thread's customer and the admins in scope.
- **Client to server:** `chat.send {body}` with an ack. The payload is validated with the contract schema and limited to 5 messages per 10 s. It is stored before it is emitted. The sender is the socket's verified user.
- The socket only notifies. On reconnect the client re-fetches over HTTP. A single API instance needs no Redis adapter.

## 9. AI feature: bowl suggestions for a calorie target

### 9.1 Contract

`POST /api/v1/ai/bowl-suggestions`

```ts
// request
{ targetKcal: number /* int 300..1200 */, exclude?: string[] /* ingredient ids */,
  diet?: ("vegetarian" | "vegan" | "no-seafood")[], locale: "en" | "vi" }
// response
{ source: "model" | "fallback",
  suggestions: Array<{ name: string; reason: string;           // localized, ≤ 160 chars
                       items: { ingredientId: string; portions: number }[];
                       kcal: number; priceVnd: number }> }     // 1..3, computed by the server
```

### 9.2 Keeping suggestions real and correct

1. The API builds the candidate list: available ingredients, minus `exclude`, minus any that conflict with `diet` by `tags`.
2. It asks Claude for structured output (`output_config.format`, a JSON schema). In that schema, `ingredientId` is an `enum` of the candidate ids, so the model cannot name an ingredient that does not exist. The prompt carries the candidates and the bowl rules. The request has no free-text field, so no user text reaches the prompt.
3. **The server never uses the model's numbers.** The model returns ids, portions, a name and a reason. The server runs `quoteBowl` on each suggestion and drops any that break a rule. It accepts a suggestion within ±max(40, 5 % of target) kcal. Otherwise a bounded search over base and protein portions (≤ 3^4 combinations) repairs it, or it is dropped.
4. If nothing survives, or the model call fails for any reason (refusal, `stop_reason: max_tokens`, timeout, invalid JSON), the deterministic solver in `packages/domain` builds up to 3 valid bowls, and the response says `source: "fallback"`.

### 9.3 Model, parameters, cost

- **Model:** `claude-opus-5-5` through the official `@anthropic-ai/sdk`, with `output_config.effort: "low"`. On Opus 5.5 thinking is always on, and thinking tokens count against `max_tokens` and are billed as output. `max_tokens` is therefore **3,000**: about 1,000 for the JSON plus room for low-effort thinking. Truncation is handled like any other failure (step 4).
- **Refusal fallback:** server-side `fallbacks: "default"` needs the beta endpoint (`client.beta.messages.create`) with the beta header `server-side-fallback-2026-07-01`. A rescued request is billed at the fallback model's rates (Opus 5 or Opus 4.8, $5/$25 per MTok). The cost of every call is therefore priced from the model that served it (`response.model` and `usage.iterations`), using a price table in config, never from one constant. If a later decision moves to a model without server-side fallback (Claude Haiku 5.5), the parameter and the header are dropped.
- **No reliance on prompt caching.** The prompt (about 2,500 tokens) is above Opus 5.5's 512-token minimum, so caching would work. But the cache lives 5 minutes, and demo traffic is sparse, so most calls would be cache writes. The budget therefore assumes every call is uncached.
- **Cost per request, Opus 5.5 at $4 / $20 per MTok:**
  - typical: about 2,500 input + 1,200 output = $0.010 + $0.024 ≈ **$0.035** (estimate; PR 19 measures it);
  - worst case: 2,500 input + 3,000 output = **$0.070**;
  - worst case when served by a $5/$25 fallback: **$0.0875**;
  - worst case of all, a mid-stream refusal (billed at normal rates) followed by a fallback rescue (also billed): $0.070 + $0.0875 ≈ **$0.16**.
- **Unverified until PR 19:** that structured outputs and server-side fallbacks work together in one request. If they do not, drop `fallbacks` and rely on the deterministic solver.

### 9.4 Abuse and cost protection

- **Who can call:** signed-in users only, so every call carries a user id and a sandbox id.
- **Rate limits:** 3 per minute and 15 per day per user, 30 per day per client IP (the real IP from §6.1), 300 per day in total. The limits count every request, cached or not, so the behaviour is predictable.
- **Spend cap:** before a model call, the API reserves the worst case ($0.16) against `AI_MONTHLY_BUDGET_USD`. After the call it records the real cost in `AiUsage`. When month-to-date spend plus the reservation would pass the cap, the endpoint serves the solver (`source: "fallback"`) and never errors. As a hard backstop, set a spend limit on the Anthropic workspace.
- **Response cache:** keyed on (target rounded to 25 kcal, sorted excludes, diet, locale, catalog version), kept 24 hours in `AiSuggestionCache`. The catalog version is a hash of `max(updatedAt)` and the row count of available ingredients, so no extra field is needed.
- **No key configured:** with `ANTHROPIC_API_KEY` unset, the module runs in fallback-only mode, logs that once, and the UI shows an "offline suggestions" badge. CI and local development need no key.

### 9.5 Testing without a model

`AiClient` is an interface. CI binds `FakeAiClient`, which replays recorded fixtures: good, off-target, rule-breaking, refusal, `max_tokens` truncation, timeout, malformed JSON, and a response served by a fallback model (to test pricing). The tests check that every returned suggestion's kcal equals `quoteBowl` of its items, and that every id is in the candidate set. Property tests (fast-check) over random catalogs and targets check that the solver always returns valid bowls within tolerance when a solution exists. A snapshot pins the prompt and the JSON schema. `npm run ai:smoke` calls the real API. It is run manually by Kane, and never in CI.

## 10. Testing and CI

| Layer | Tool | What it proves |
|---|---|---|
| `packages/domain` | Vitest, fast-check | Bowl rules, totals, both state machines, solver, repair. Line coverage gate 95 %. |
| API integration | Vitest + supertest, real Postgres 17 | Each endpoint's success and main failures, the §5.3 service rules, and the client-IP logic. One schema per test file. |
| Authorization matrix | Vitest, table-driven | Every route × {anon, customer A, customer B, real admin, sandbox-1 admin, sandbox-2 admin}. A route without rows fails the test. |
| Contract | Vitest | Responses parse against `packages/contracts`. The OpenAPI file is regenerated and diffed. |
| Web | Vitest + Testing Library | Builder totals, cart, checkout form, i18n key parity, cross-tab refresh lock |
| E2E | Playwright on built apps and a seeded database | Ordering, admin transitions, live status updates |

CI runs on every PR and on `main`. The jobs are `lint`, `typecheck`, `unit`, `api` (with a `postgres:17` service), `build`, `e2e`, `migrate-diff` and `audit`. All are required for merge, and the target is under 8 minutes in total. **Every live scenario in the plan starts with `npm run db:reset`** (drop, migrate, seed), so no scenario depends on the state another one left behind.

## 11. Deployment

### 11.1 The host (measured 2026-11-29)

aarch64 (Neoverse-N1). The kernel `6.17.0-1020-oracle` points to an Oracle Cloud Ampere VM. 2 cores, 11 GiB RAM (9.2 GiB available), 57 GB free disk, no swap.

**Prerequisite of PR 3: met.** Kane approved Docker Engine on this host on 2026-11-29. As of that day:

- Docker 29.10.1 and Compose v5.8.1 are installed.
- The `postgres:17` arm64 image is pulled.
- The `ubuntu` user is in the `docker` group (`getent group docker` → `docker:x:988:ubuntu`).

**The group catch.** Processes started by the Orca server that was already running do **not** have the group. Their groups come from that server's old login, so `docker ps` gives `permission denied`. They do get the group through `sg docker -c "…"`, which needs no sudo; QA verified this by running Postgres 17 that way. The plan does not depend on restarting Orca. Instead, every repo script calls Docker through `scripts/docker.sh` (added in PR 3):

```sh
#!/usr/bin/env sh
# Run docker with the docker group whether or not this process already has it.
if id -nG | tr ' ' '\n' | grep -qx docker; then exec docker "$@"; fi
if getent group docker | cut -d: -f4 | tr ',' '\n' | grep -qx "$(id -un)"; then
  exec sg docker -c "docker $(for a in "$@"; do printf "'%s' " "$(printf %s "$a" | sed "s/'/'\\\\''/g")"; done)"
fi
echo "docker: $(id -un) is not in the docker group" >&2; exit 1
```

**How an agent checks which case it is in:**

- `id -nG | grep -qw docker` succeeds: plain `docker` works.
- Otherwise, if `getent group docker` lists the user: use `scripts/docker.sh` or `sg docker -c '…'`.
- Otherwise: blocked. Escalate.

Node 26 and npm 11 are present. No Postgres client is needed on the host, because scenarios run `psql` inside the container.

### 11.2 Options

| | A. This host + Cloudflare Workers | B. Managed free tiers | C. Small paid PaaS |
|---|---|---|---|
| Web | Cloudflare Workers with static assets, Free plan | Vercel Hobby | Vercel Hobby |
| API | this host, Docker, behind a Cloudflare Tunnel | Render free | Railway or Fly.io |
| Postgres | this host, Docker, compose network only | Neon free (0.5 GB) | provider's Postgres |
| Monthly cost | **$0** + AI (capped at $5) | $0 + AI | about $5–10 + AI |
| Cold start | none | about 50 s after 15 min idle. This is why v1 looks dead today. | none |
| Risks | one shared box; Kane owns backups and patching | demo looks dead on first visit | cost; another account |

Option A put the web on Vercel Hobby. Decision 18 (2026-12-04) moved it to Cloudflare Pages, and decision 20 (2026-12-11) to Cloudflare Workers. Options B and C are kept as they were compared, with Vercel.

### 11.3 Recommendation: A

It costs nothing, it does not sleep, and it uses what exists. Hostnames are `poke.kanenguyen.com` (web) and `poke-api.kanenguyen.com` (API). Both are first-level subdomains, and they are same-site. Cloudflare's free Universal SSL covers the API's, and Cloudflare issues the web's for the Worker's Custom Domain (see "Web" below).

**DNS move: done on 2 January 2027.** A Cloudflare Tunnel hostname on the free plan needs the whole zone on Cloudflare. `kanenguyen.com` is there since that day, on the Free plan, active and with its universal certificate ([the portfolio's record](https://github.com/KaneNguyen03/kanenguyen-site/blob/main/site/docs/decisions.md), "The first deploy's record"). The apex and `www` are Custom Domains of the portfolio's own Worker in the same account. The domain has no DS, MX or TXT record, and "Always Use HTTPS" is on for the zone. `poke` and `poke-api` have no record, and none is added by hand: the tunnel's route makes the one of `poke-api`, and the Worker's first deploy the one of `poke` (see "Web" below). What is left of it for the first install is in the [runbook](runbook.md), section 1.

**Runtime.**

- `infra/compose.prod.yml` runs three services on one compose network with a fixed subnet (`10.88.0.0/24`): `db` (`postgres:17`), `api`, and `cloudflared` (the `cloudflare/cloudflared` image) at the fixed address `10.88.0.10`.
  - The named tunnel maps `poke-api.kanenguyen.com` → `http://api:3000`, with no inbound port opened.
  - The API runs with `TRUSTED_PROXY_IPS=10.88.0.10` (§6.1).
  - The API also publishes `127.0.0.1:3000`, for health checks on the host only. Those requests arrive from the bridge gateway, which is not trusted, so they are limited by that address and cannot spoof the header.
  - Postgres is not published.
  - Memory limits: 512 MB for the API, 1 GB for Postgres, 128 MB for cloudflared.
- **Web:** a Cloudflare Worker with static assets (decision 20), serving `poke.kanenguyen.com`. Workers Builds builds and deploys it from this repository on every merge to `main` (decision 21). Each statement below follows the Cloudflare page linked beside it, as read on 2026-12-11.
  - **The Wrangler file, `wrangler.jsonc` at the repository root (plan PR 21a).** Each deploy applies it, so the repository shows these settings:
    - `name`: `poke-life-web`. It must equal the Worker's name in the dashboard, or the build fails ([Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)).
    - `compatibility_date`, which is required. There is no `main`, because an assets-only Worker needs none ([Configuration](https://developers.cloudflare.com/workers/wrangler/configuration/)).
    - `assets.directory`: `./apps/web/dist`, the web's build output.
    - `assets.not_found_handling`: `"single-page-application"`. A request that matches no file gets `/index.html` with `200 OK`, so a hard reload of `/orders` or `/admin` reaches the router ([Single Page Application](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/)).
    - `routes`: `[{ "pattern": "poke.kanenguyen.com", "custom_domain": true }]`. The deploy attaches the Custom Domain, and Cloudflare creates its DNS record and issues its certificate. A Custom Domain cannot be created on a hostname that already has a CNAME record ([Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)). In CI, `wrangler deploy` replaces a conflicting DNS record for the Custom Domain without asking ([Wrangler 4.170.0, `publish-routes.ts`](https://github.com/cloudflare/workers-sdk/blob/wrangler%404.170.0/packages/deploy-helpers/src/triggers/publish-routes.ts)), so no `poke` record is added by hand.
    - `workers_dev: false`, which turns off the `poke-life-web.<subdomain>.workers.dev` address, and `preview_urls: false`, which turns off Version URLs and `workers.dev` Preview URLs ([Configuration](https://developers.cloudflare.com/workers/wrangler/configuration/), [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)). These hosts would be cross-site to `poke-api.kanenguyen.com`, so the `SameSite=Lax` refresh cookie (§6.2) is not sent, and their origin is not in the CORS allowlist (§6.1): they could not hold a session. QA runs the live scenarios on this host instead.
  - **Workers Builds, connected to this repository** (Settings > Build):
    - The production branch is `main`. "Enable Preview Builds" is unchecked under Branch control, so a push to another branch builds nothing ([Build branches](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/)).
    - The root directory is the repository root, where `wrangler.jsonc` is and where the commands run ([Monorepos](https://developers.cloudflare.com/workers/ci-cd/builds/advanced-setups/#monorepos)). There, Workers Builds installs the dependencies itself, takes Node's version from `.nvmrc` and npm's from `packageManager` ([Build image](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/)). That page names Node 22 and 24 as preinstalled and, of other versions, says only "All versions are available for override", so whether 26 (`.nvmrc`) installs is not known. `packageManager` is "the only way to change the npm version" (read again on 2027-01-02). Cloudflare's pages do not say which install command runs, though one names an `npm ci` error in a build log ([Troubleshoot](https://developers.cloudflare.com/workers/ci-cd/builds/troubleshoot/)), or whether lifecycle scripts run. The root `postinstall` only writes `.env` (`scripts/dev-env.mjs --sync`). Kane's first build shows all three.
    - Build watch paths (Settings > Build > Build watch paths) include `apps/web/*`, `packages/*`, `package.json`, `package-lock.json`, `.nvmrc` and `wrangler.jsonc`, so a docs-only merge does not rebuild and redeploy the web. A push with 20 or more commits, or 3,000 or more changed files, builds anyway ([Build watch paths](https://developers.cloudflare.com/workers/ci-cd/builds/build-watch-paths/)).
    - Build command: `npm run build -w @poke-life/web`. Deploy command: `npx wrangler deploy`, the default. Workers Builds runs the Wrangler version in `package.json` ([Configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)): `wrangler` `4.170.0`, a development dependency of the root `package.json` that plan PR 21a adds.
    - **How the web learns the API's origin.** The app reads `VITE_API_ORIGIN` (`apps/web/src/shared/api/browser.ts`, `apps/web/src/shared/realtime/realtime.ts`), which Vite writes into the bundle when it builds. It is set to `https://poke-api.kanenguyen.com` under Settings > Build > Build variables and secrets. Build variables reach the build and deploy commands, not the Worker at runtime ([Environment variables](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/#environment-variables)). Unset, the app would call `/api` on its own origin, where the Worker serves only the web.
  - **What Workers cannot give:**
    - **Workers Builds' settings are not in the repository.** That means the repository connection, the production branch, preview builds off, the root directory, the build watch paths, the two commands and `VITE_API_ORIGIN`. "Neither Wrangler configuration nor `cloudflare.config.ts` stores Workers Builds settings" ([Configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)), so nothing in this repository shows whether they are set. The page on build branches does not say whether "Enable Preview Builds" starts checked on a new connection, so Kane checks it when he connects. `preview_urls: false` keeps any preview off `workers.dev` either way.
    - **Files from the previous build are not kept for pages that are still open.** Each version holds its own static assets. A page loaded before a deploy may later request a file of its own build, such as the lazily loaded admin chunk. Under `single-page-application` handling, that request gets `/index.html` with `200 OK`, not a `404` ([Version skew](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/), [Single Page Application](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/)). The import then fails on the wrong content, so the user sees that screen fail to open until they reload the page.
  - **What Kane does once.** No agent holds a Cloudflare credential for this project. Only after `https://poke-api.kanenguyen.com/api/v1/readyz` answers 200, Kane installs and authorizes Cloudflare's GitHub app for this repository alone ([GitHub integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/)). The app asks for write access to administration, contents, pull requests, checks and deployments ([what it asks](https://api.github.com/apps/cloudflare-workers-and-pages), read on 2027-01-02). He then creates the Worker `poke-life-web` from this repository with the settings above, and selects "Save and Deploy". Right after, under Settings > Build, he unticks "Enable Preview Builds" and sets the build watch paths. That first build deploys the Worker and attaches `poke.kanenguyen.com` ([Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)). To roll back, he uses the dashboard (Deployments > Rollback) or `wrangler rollback`, to any of the Worker's 100 most recent versions ([Rollbacks](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)). A rollback holds only until the next production build deploys, and that includes a build already queued or running when he rolls back. So he first asks the coordinator to stop merging, and waits until no production build is queued or running. The check runs on `main`'s commits show the builds, and the Builds API can cancel one ([Builds API](https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/#cancel-a-build)). He then rolls back and checks the active version under Deployments. **Merges stay stopped after that**, because `main` still holds the change he rolled back from, and any merge would put it live again. The coordinator has a builder open the pull request that reverts or fixes that change. It is reviewed and merged like any other, and its build is the one that goes live. CI's `plan-scope` refuses the `Revert "…"` title GitHub's revert button writes. It accepts a `fix(<scope>): …` pull request of at most 10 files, each named under `## Scope` (`scripts/guards/README.md`). A change too large for that is undone by such a fix, or by a revert merged after an `exempt` entry for its number lands in `docs/process/plan-scope.json`. CI judges a pull request with the guards and `plan-scope.json` of its base commit (`.github/workflows/pr-guards.yml`), so a revert opened before its `exempt` entry merges needs a new event, a push or an edit of its body, to be judged against the new base; re-running the old run does not. Only then do other merges resume. This exit is the coordinator's rule. For a longer pause, Kane can disconnect the repository under Settings > Builds > Disconnect; no merge then builds until he connects it again ([Builds](https://developers.cloudflare.com/workers/ci-cd/builds/#disconnecting-builds)). Connecting again starts no build by itself ([Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)). So he connects again before the revert or fix merges. If it merged while the repository was disconnected, it has no build to retry: he starts a production build with a Deploy Hook ([Builds API](https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/#start-a-production-build)), or the next push that builds deploys it.
  - **A merge to `main`, step by step** (decision 21):
    1. The push to `main` starts a production build. The Free plan runs one build at a time, with 3,000 build minutes a month and 20 minutes for each build ([Build branches](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/), [Limits & pricing](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/)).
    2. Workers Builds installs the dependencies, runs the build command, then the deploy command.
    3. `wrangler deploy` uploads `apps/web/dist`, creates a version and deploys it to 100 % of traffic ([Versions & deployments](https://developers.cloudflare.com/workers/versions-and-deployments/)). The change reaches every Cloudflare location within a few seconds ([Version skew](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)).
    4. GitHub shows the build as a check run on the merge commit ([GitHub integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/)).

    A production build creates a version, and because it is configured to deploy, it promotes that version to the active deployment ([Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)). If the install or the build fails, the deploy command never runs, so no version is created. In that case, or if the deploy fails before it activates the new version, the version deployed before keeps serving. `wrangler deploy` activates the new version before it updates the Custom Domain ([Wrangler 4.170.0, `deploy.ts`](https://github.com/cloudflare/workers-sdk/blob/wrangler%404.170.0/packages/deploy-helpers/src/deploy/deploy.ts)), so a deploy that fails after that point leaves the new version live. After a failed deploy, Kane checks the active version under Deployments, and rolls back if it is not the one he wants. A merge never changes the API.
- **Release order (decision 21).** The web goes live on every merge, and the API goes live when Kane runs `infra/deploy.sh <tag>`. So a merged web change that needs an API newer than the one running breaks the live demo until Kane deploys. The coordinator's rule prevents it: once the site is live, a pull request whose web code needs an API change not yet deployed says so in its body, and the coordinator merges it only after Kane has deployed that API. The API is released from a tag on `main`, so that API change merges first, in its own pull request, and stays compatible with the web already live, as a migration expands first (below). A revert on `main` of an API change the live web needs names that dependency in its body too: the coordinator first has the web changed and deployed so it no longer needs that API, then merges the API revert, and Kane deploys the resulting API tag. After every merge that builds once the site is live, the coordinator watches the Cloudflare check run on `main`. A merge builds when it touches a build watch path, or brings 20 or more commits or 3,000 or more changed files (above); any other merge builds nothing and gets no check run ([GitHub integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/)). If the check run fails, they stop further merges, have a builder fix the failure, and follow the rollback procedure if the active web is broken. `main` being green in GitHub CI is not evidence that the web build deployed. For the first deploy, Kane creates the Worker only after the API's hostname answers (above).

**Image and release.**

- `release.yml` runs when a `v*` tag is pushed. It builds the API image on GitHub's `ubuntu-24.04-arm` runner, which builds arm64 natively with no QEMU and is free for public repositories. This repository is public. The image is pushed to **GHCR** as `ghcr.io/kanenguyen03/poke-life-api:<tag>` using the workflow's `GITHUB_TOKEN`. A package pushed this way starts private, so the runbook's first-release step makes it public: the repository is public, and the image contains no secrets. The host then pulls it without logging in.
- **Deploy is pull-based, so nothing opens SSH to the runner.** On the host, Kane runs `infra/deploy.sh <tag>`. The script:
  1. pulls the image;
  2. runs `prisma migrate deploy` in a one-off container;
  3. restarts the API with `docker compose up -d`;
  4. waits for `/readyz`;
  5. on failure, rolls back to the previous tag recorded in `infra/.current`.

  Agents never run it, except plan PR 21a's local rehearsal, `infra/deploy.sh local-<tag>`, run on this host with a throwaway `.env`, a dummy tunnel token and `cloudflared` disabled.

**Operations.**

- **Backups:** a nightly `pg_dump`, keeping 7 daily and 4 weekly copies, with an off-host copy to Cloudflare R2 (free tier; the account needs an R2 subscription first, with a payment method: [Get started](https://developers.cloudflare.com/r2/get-started/), [Billing policy](https://developers.cloudflare.com/billing/understand/billing-policy/), read on 2027-01-02). `infra/restore.sh` is tested in PR 21b.
- **Housekeeping:** an hourly job deletes sandboxes that expired more than 15 minutes ago. A nightly job restores the catalog, and rebuilds the seed sandbox with its 60 days of orders dated relative to that night, so the default 30-day statistics window is never empty.
- **Migrations and rollback:** `deploy.sh` rolls back the image, not the database. Every migration must therefore stay compatible with the previous release's code: expand first, contract one release later. A PR that drops or renames a column says which release removes the old use.
- **Monitoring:** `uptime.yml` is a scheduled GitHub workflow. Every 15 minutes it requests `/readyz` and the web root, and opens an issue after two failures in a row. Errors are reported to Sentry's free plan when `SENTRY_DSN` is set, and to logs only otherwise.

## 12. Before and after numbers for the README

| Metric | v1 (measured, `docs/v1-inventory.md`) | v2 target | How it is measured |
|---|---|---|---|
| Clean install and build | pass (API, 6.6 s); pass (web, 1,224 kB JS / 373 kB gzip) | pass | `npm ci && npm run build` |
| Tests that run and assert behaviour | 1 passing; 20 of 21 suites fail to load | ≥ 200, all passing | Vitest and Playwright reporters |
| Domain logic coverage | 0 % | ≥ 95 % lines | `vitest --coverage` on `packages/domain` |
| Lint errors | 3 (API); lint crashes (web) | 0, with 0 warnings | `npm run lint` |
| Type errors | 1 | 0 | `npm run typecheck` |
| Vulnerable prod dependencies (high and critical) | 18 (API), 19 (web) | 0 | `npm audit --omit=dev` |
| Endpoints any signed-in user can use on another user's data | **17**, plus 4 anonymous chat routes | 0 | v1: `node docs/tools/v1-routes.mjs`; v2: the authorization-matrix test |
| Can a custom bowl be ordered end to end? | no | yes | Playwright `ordering.spec.ts` |
| Initial JS for the menu page (gzip) | 373 kB | ≤ 150 kB | Vite build report |
| Public demo responds | no response in 15 s (2026-11-29) | `/readyz` p95 < 300 ms | `infra/latency.sh`: 200 requests from outside the host. Can only be measured after Kane's first deploy, so PR 22 waits for it. |
| API surface | 69 handlers | about 32 | OpenAPI path count |

## 13. Decisions and open questions

**Decided by Kane on 2026-11-29**

- Combos, reviews and Google sign-in are cut.
- Docker Engine may be installed on this host. It is installed (§11.1) and is the prerequisite of PR 3. Agents reach it through `scripts/docker.sh` until Orca restarts from a new login.
- The demo is served from `poke.kanenguyen.com`, and the API from `poke-api.kanenguyen.com`. Before the first public deploy, the `kanenguyen.com` zone moves to Cloudflare, following the runbook in §11.3.

**Decided by Kane on 2026-12-04 and 2026-12-11** (decisions 18, 20 and 21)

- The web is served by a Cloudflare Worker with static assets, not Vercel or Cloudflare Pages, and every merge to `main` deploys it. The API stays behind the Cloudflare Tunnel, and Kane deploys it (§11.3).

**Decided by Kane on 2026-12-24** (decisions 24, 25 and 26)

- The mark is the letter p whose bowl is a poke bowl (§7.4.11). Asked "Chọn mẫu logo nào cho poke-life v2?", Kane picked "Mẫu 2, chữ p có cái tô".
- In dark mode the mark's food has no outline (§7.4.11). Asked "Logo trên nền tối: bỏ viền nâu quanh miếng cá và chiếc lá, hay giữ viền?", Kane picked "B, bỏ viền".
- The share image is the bowl on the mango shape with the name (§7.4.11), and the note that the dish photos are AI-generated goes in its description (§7.4.7). Asked "Ảnh chia sẻ link của poke-life dùng mẫu nào?", Kane picked "Mẫu 2, tô poke". Asked "Nếu dùng mẫu có ảnh món ăn: ghi "ảnh món ăn do AI tạo" ở đâu?", he picked "Trong dòng mô tả dưới ảnh".

**Still open**

1. **AI key and budget** (to be asked when the AI phase is near). Which Anthropic account pays, and what is the monthly cap? *Recommended:* Kane's key, `claude-opus-5-5` at low effort, a $5 cap (about 140 typical calls; at least 31 even if every call hit the absolute worst case), and a workspace spend limit. If the cap is reached in practice, Claude Haiku 5.5 costs about 40× less per token, and the server-side checks in §9.2 keep results correct.
2. **The old frontend** (to be asked near the deploy). What happens to `poke-life-fe` and its Vercel project? *Recommended:* add a README pointer to this repo, archive the repository, and remove the old deployment, which points at a dead API and has a broken checkout.
3. **Photo hosts** (to be asked before PR 15 if a product needs a photo the repository does not ship). Which hosts may product photos come from? No screen sets a photo address (plan PR 15), and the web's `img-src` allows only its own origin and `data:` (plan PR 21a), so a photo from another host is not shown until Kane names that host and 21a's header lists it. *Recommended:* none for now; the ten shipped photos cover every product.
