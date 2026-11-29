# poke-life v2 design

This document is for an engineer who has not seen v1. Read it together with `docs/v1-inventory.md` (what v1 does and where it breaks) and `docs/v2-plan.md` (the build order). Section 13 lists the decisions Kane has not made yet. Everything else here is a proposal with its reason stated, and can be changed before the first code PR merges.

## 1. Product in one paragraph

Customers browse a menu of signature poke bowls and sides, or build their own bowl from ingredients while the calorie total and price update as they pick. They order with a simulated payment, then watch the order move from placed to delivered in real time. Admins manage ingredients and menu items, move orders through the kitchen, read a small statistics page, and answer customers in a support chat. One AI feature suggests bowls that hit a calorie target, using only real ingredients, with totals the server checks. The UI is in English and Vietnamese.

## 2. Scope

### Carried over from v1, rebuilt

- Menu of signature bowls and sides, browsable without signing in.
- Bowl builder with a live calorie and price total. In v1 the total was wrong (inventory C1), and a custom bowl never reached an order (C2).
- Cart, checkout, order history, order detail.
- Admin: ingredients, menu items, orders board with status changes, statistics.
- Realtime support chat between a customer and the admins.
- Email and password accounts with Customer and Admin roles.
- English and Vietnamese UI.

### Cut, with reasons

| Cut | Why |
|---|---|
| Combos (`Combos`, `ComboItems`) | Combo ordering never worked in v1 (D2), and a combo is a pricing rule with little engineering signal. Signature bowls are recipes over the same ingredients, so they cover the "pick a ready-made bowl" need. |
| Reviews | The v1 UI showed hardcoded reviews and never called the review API. A real review feature needs moderation, which a demo does not need. It can return later as "rate a delivered order" (one table, one owner-only endpoint). |
| Google sign-in | It never worked in v1 (S6), and it adds an OAuth app plus secrets. Public demo accounts cover the portfolio use. |
| Separate `Customers` table | It duplicated `Users` with no foreign key (inventory section 3). Profile fields move onto `User`. |
| CRUD endpoints for join tables (order-detail, combo-item, custom-dish-ingredient, transaction) | They were the source of most of the authorization holes (S3, S4). Lines and payments are written only as part of their parent aggregate. |
| Admin user management | The v1 page was a 31-line stub. Demo accounts are seeded. |
| MongoDB | It held one chat collection. Chat moves into Postgres. |
| express-session and Passport sessions | They existed only for Google OAuth. |
| Marketing sections ("workouts", blog, about carousel) | Not part of the product. The home page becomes the menu. |
| Real payments, QR bank transfer | Kane decided payments are simulated. |

### Not in v2.0

Delivery tracking with maps, promotions or coupons, inventory and stock counts, push notifications, multiple restaurants, and a mobile app.

## 3. Decisions on the coordinator's proposals

| Proposal | Verdict | Reason |
|---|---|---|
| `apps/api`: NestJS + Prisma on Postgres only. Chat in Postgres. | **Keep** | Chat is small, relational (thread → messages → users) and needs the same authorization as everything else. One database means one backup, one test fixture and one connection string. |
| `apps/web`: React 19 + Vite + Tailwind 4 | **Keep** | It is the stack of Kane's portfolio site, so components and habits carry across. Drop antd, Redux, moment and react-slick from v1. TanStack Query holds server state, and a small Zustand store holds the cart. |
| Shared types between api and web | **Change: shared Zod schemas, not just types** | The package `packages/contracts` defines each request and response once as a Zod schema. The API validates with it at the boundary, the web uses it for forms and to parse responses, and the OpenAPI document is generated from it. Types alone would still need a second validation layer (class-validator) that can drift, as v1's did (S4). A second package, `packages/domain`, holds pure business rules shared by both sides (section 5.3). |
| docker compose for local development, seed data, demo accounts | **Keep** | Compose runs Postgres only. The apps run natively with watch mode, which is faster on a 2-core host. Seed data is deterministic, with fixed UUIDs, so tests and screenshots are stable. Docker is not installed on this host yet (section 11). |
| CI: lint, typecheck, test, build. API tests on a real Postgres. Playwright e2e of ordering. | **Keep, and add two checks** | (1) `prisma migrate diff` fails the build when the schema and migrations disagree. (2) An authorization-matrix test runs every route against four callers: anonymous, customer A, customer B and admin. That test is aimed directly at v1's largest defect class. |
| English and Vietnamese UI | **Keep** | v1 had it, and it shows care for the real audience. Catalog names are stored in both languages (`nameEn`, `nameVi`). Error messages are translated on the web from stable error codes and are never sent as display strings by the API. |
| Payments simulated, no real money | **Keep** | The payment module sits behind a `PaymentProvider` interface with one `SimulatedProvider`. Its state machine is the one a real provider would drive. |

## 4. Repository layout and tooling

```
apps/
  api/            NestJS app (src/modules/*, prisma/, test/)
  web/            React app (src/app, src/features/*, src/shared/*)
packages/
  contracts/      Zod schemas for every request and response, error codes, socket events
  domain/         pure TS: bowl rules, pricing and calories, order and payment state machines, AI output validation
  config/         shared tsconfig and eslint flat config
e2e/              Playwright tests and fixtures
docs/             inventory, design, plan, ADRs, runbook
infra/            compose files, Cloudflare tunnel config, backup script
.github/workflows/ci.yml
AGENTS.md         conventions for coding agents (CLAUDE.md links to it)
```

- **Workspaces:** npm workspaces. npm 11 is already installed, and nothing in this repo needs pnpm or Turborepo. Root scripts are `lint`, `typecheck`, `test`, `build`, `e2e`, `db:*` and `dev`.
- **Node:** 26, the version on the host. Pinned in `.nvmrc` and `engines`, and used in CI.
- **TypeScript:** strict everywhere, `noUncheckedIndexedAccess` on, project references for the packages.
- **Lint and format:** ESLint flat config with typescript-eslint `strictTypeChecked` and Prettier. `lint` never runs `--fix`, and CI uses `--max-warnings 0`.
- **Tests:** Vitest in every workspace. The API uses the SWC plugin so Nest decorators compile. Playwright handles e2e.
- **Versions:** the current major of each dependency at scaffold time, pinned by the lockfile. Renovate opens grouped weekly updates.

### From v1 to v2

1. Done in this PR: tag `v1-2024` on `fcd7c0a`. All history, including teammates' commits, stays on `main`.
2. Plan PR 1 deletes the v1 tree (`src/`, `test/`, `prisma/`, `nest-cli.json`, the root `tsconfig*` files and the v1 `package.json`) in the same commit that adds the workspace skeleton. v1 cannot run without its databases, its tests do not load, and leaving it beside v2 would mislead people and agents that search the repo. The tag, the history and `docs/v1-inventory.md` keep it reachable. The README links to the tag.
3. `poke-life-fe` and its Vercel project are not touched by this work (see open question 5).

## 5. Domain model

### 5.1 Conventions

- Prisma models are PascalCase and singular. Fields are camelCase. `@@map` and `@map` make tables and columns snake_case and plural.
- IDs are UUID v7, generated in the app, so they sort by creation time. Orders also get a human-facing sequential `number`, for example `#1042`.
- **Money is an integer count of VND** (`Int`, field suffix `Vnd`). VND has no minor unit, which makes v1's `Decimal(10,2)` wrong. `Int` holds amounts up to 2.1 billion VND. Totals are computed in integers and never in floats.
- **Calories are integer kcal.** Each ingredient has `kcalPerPortion`, and bowl totals are exact integer sums.
- Catalog rows are archived (`archivedAt`), never deleted. Orders keep snapshots of names, prices and kcal, so they stay correct after catalog edits. Nothing else is soft-deleted.
- Every table has `createdAt`. Every mutable table also has `updatedAt`.

### 5.2 Prisma schema sketch

```prisma
enum Role { CUSTOMER ADMIN }
enum IngredientCategory { BASE PROTEIN TOPPING SAUCE CRUNCH }
enum ProductKind { SIGNATURE_BOWL SIDE }
enum OrderStatus { AWAITING_PAYMENT PLACED PREPARING OUT_FOR_DELIVERY DELIVERED CANCELLED }
enum PaymentMethod { CASH_ON_DELIVERY SIMULATED_CARD }
enum PaymentStatus { PENDING SUCCEEDED FAILED REFUNDED VOIDED }
enum LineKind { PRODUCT CUSTOM_BOWL }

model User {
  id           String   @id @db.Uuid
  email        String   @unique            // stored lower-cased
  passwordHash String                      // argon2id
  name         String
  phone        String?
  role         Role     @default(CUSTOMER)
  locale       String   @default("vi")     // "en" | "vi"
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  orders       Order[]
  refreshTokens RefreshToken[]
}

model RefreshToken {                       // opaque token, rotated on every use
  id          String    @id @db.Uuid
  userId      String    @db.Uuid
  familyId    String    @db.Uuid           // all rotations of one sign-in
  tokenHash   String    @unique            // sha256 of a 256-bit random token
  expiresAt   DateTime
  revokedAt   DateTime?
  replacedById String?  @db.Uuid
  createdAt   DateTime  @default(now())
  user        User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@index([familyId])
}

model Ingredient {
  id             String   @id @db.Uuid
  slug           String   @unique
  nameEn         String
  nameVi         String
  category       IngredientCategory
  kcalPerPortion Int                       // CHECK >= 0
  priceVnd       Int                       // CHECK >= 0
  portionGrams   Int
  tags           String[]                  // "vegetarian", "vegan", "seafood", "gluten", "spicy"
  maxPortions    Int      @default(3)
  isAvailable    Boolean  @default(true)
  archivedAt     DateTime?
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt
}

model Product {
  id          String   @id @db.Uuid
  slug        String   @unique
  kind        ProductKind
  nameEn      String
  nameVi      String
  descEn      String
  descVi      String
  priceVnd    Int
  kcal        Int                          // SIDE: entered by admin; BOWL: recomputed from recipe on every recipe write
  imageUrl    String?
  isAvailable Boolean  @default(true)
  archivedAt  DateTime?
  recipe      ProductIngredient[]          // SIGNATURE_BOWL only
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

model ProductIngredient {
  productId    String @db.Uuid
  ingredientId String @db.Uuid
  portions     Int
  @@id([productId, ingredientId])
}

model Order {
  id             String      @id @db.Uuid
  number         Int         @unique @default(autoincrement())
  userId         String      @db.Uuid
  status         OrderStatus
  subtotalVnd    Int
  deliveryFeeVnd Int
  totalVnd       Int                       // = subtotal + fee, CHECK in SQL
  totalKcal      Int
  contactName    String
  phone          String
  address        String
  note           String?
  idempotencyKey String
  version        Int         @default(0)   // optimistic concurrency on status changes
  lines          OrderLine[]
  events         OrderEvent[]
  payment        Payment?
  createdAt      DateTime    @default(now())
  updatedAt      DateTime    @updatedAt
  @@unique([userId, idempotencyKey])
  @@index([status, createdAt])
}

model OrderLine {
  id           String   @id @db.Uuid
  orderId      String   @db.Uuid
  kind         LineKind
  productId    String?  @db.Uuid           // PRODUCT lines
  nameEn       String                      // snapshot
  nameVi       String
  unitPriceVnd Int                         // snapshot
  unitKcal     Int                         // snapshot
  quantity     Int                         // 1..20
  ingredients  OrderLineIngredient[]       // CUSTOM_BOWL lines
}

model OrderLineIngredient {
  orderLineId    String @db.Uuid
  ingredientId   String @db.Uuid
  portions       Int
  kcalPerPortion Int                       // snapshot
  priceVnd       Int                       // snapshot, per portion
  @@id([orderLineId, ingredientId])
}

model OrderEvent {                          // audit trail and tracking timeline
  id        String       @id @db.Uuid
  orderId   String       @db.Uuid
  from      OrderStatus?
  to        OrderStatus
  actorId   String?      @db.Uuid          // null = system (for example payment expiry)
  reason    String?
  createdAt DateTime     @default(now())
}

model Payment {
  id          String        @id @db.Uuid
  orderId     String        @unique @db.Uuid
  method      PaymentMethod
  status      PaymentStatus
  amountVnd   Int
  provider    String        @default("simulated")
  providerRef String?
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt
}

model ChatThread {                          // one per customer
  id                 String   @id @db.Uuid
  customerId         String   @unique @db.Uuid
  lastMessageAt      DateTime?
  customerReadAt     DateTime?
  staffReadAt        DateTime?
  messages           ChatMessage[]
}

model ChatMessage {
  id        String   @id @db.Uuid
  threadId  String   @db.Uuid
  senderId  String   @db.Uuid
  body      String                         // 1..2000 chars
  createdAt DateTime @default(now())
  @@index([threadId, createdAt])
}

model AiUsage {                             // spend tracking for the AI feature
  id           String   @id @db.Uuid
  userId       String?  @db.Uuid
  ipHash       String
  model        String
  inputTokens  Int
  outputTokens Int
  costMicroUsd Int
  outcome      String                      // "ok" | "fallback" | "rejected" | "error"
  createdAt    DateTime @default(now())
  @@index([createdAt])
}
```

Hand-written SQL in the migrations adds the `CHECK` constraints that Prisma cannot express: non-negative money and kcal, `totalVnd = subtotalVnd + deliveryFeeVnd`, and quantity and portion ranges.

### 5.3 Bowl rules and totals (`packages/domain`)

A custom bowl is a list of `{ingredientId, portions}`. A single pure function serves both the web, for the live total, and the API, for the authoritative total:

```ts
quoteBowl(catalog: IngredientSnapshot[], selection: Selection[]):
  { ok: true; kcal: number; priceVnd: number } | { ok: false; violations: Violation[] }
```

The rules live in one config object: 1 base, 1–2 proteins, up to 5 toppings, 1–2 sauces, up to 2 crunch. Each ingredient allows 1 to `maxPortions` portions, has to be available, and has to be in the catalog. Bowl price is a fixed base fee plus the sum of ingredient price × portions. kcal is the sum of `kcalPerPortion × portions`. Because both sides run the same code on the same catalog, the number shown in the builder is the number stored on the order. The API never trusts a price, a total or a kcal value from the client.

### 5.4 Order state machine

```
AWAITING_PAYMENT ──pay ok──▶ PLACED ──▶ PREPARING ──▶ OUT_FOR_DELIVERY ──▶ DELIVERED
      │  pay failed / 15 min expiry      │              │
      ▼                                  ▼              ▼
  CANCELLED ◀────────────────────── CANCELLED ◀─── CANCELLED (admin only)
```

| From | To | Who |
|---|---|---|
| (new, card) | AWAITING_PAYMENT | system, on create |
| (new, cash) | PLACED | system, on create |
| AWAITING_PAYMENT | PLACED | system, on payment success |
| AWAITING_PAYMENT | CANCELLED | system (payment failed or expired), owner |
| PLACED | PREPARING | admin |
| PLACED | CANCELLED | owner, admin |
| PREPARING | OUT_FOR_DELIVERY | admin |
| PREPARING | CANCELLED | admin |
| OUT_FOR_DELIVERY | DELIVERED | admin |
| DELIVERED, CANCELLED | (none, terminal) | — |

Every other pair is illegal and returns `409 ORDER_INVALID_TRANSITION`. The table is data in `packages/domain`, and `canTransition(from, to, actor)` is tested against all 36 status pairs × 3 actors. In the API, a transition is one database transaction: `UPDATE … WHERE id = $1 AND status = $from AND version = $v`, an insert into `OrderEvent`, and any payment side effect. If zero rows update, the caller gets `409 ORDER_CONFLICT`, so two admins clicking at once cannot double-apply a change.

### 5.5 Payment state machine

| From | To | Trigger |
|---|---|---|
| PENDING | SUCCEEDED | simulated card "pay" succeeds; or cash collected when the order becomes DELIVERED |
| PENDING | FAILED | simulated card "pay" fails |
| PENDING | VOIDED | order cancelled before payment (both methods) |
| SUCCEEDED | REFUNDED | order cancelled after a card payment succeeded |
| FAILED, VOIDED, REFUNDED | (none, terminal) | — |

Order and payment change together in one transaction. The payment module never writes `Order` itself: it calls `OrdersService.applyEvent()`. The simulated provider is a page in the web app with "Pay" and "Decline" buttons that call `POST /payments/:orderId/simulate`. That endpoint is owner-only and valid only while the payment is PENDING. A scheduled job expires unpaid card orders after 15 minutes.

## 6. API

### 6.1 Conventions

- Base path `/api/v1`. JSON only. OpenAPI 3.1 is generated from `packages/contracts` and served at `/api/docs`.
- **Validation at the boundary.** A global `ZodValidationPipe` parses body, query and params against the contract schema. Unknown keys are rejected (`.strict()`). Handlers receive typed, parsed values. Responses go through the response schema in tests (contract tests), not in production.
- **Error shape:** RFC 9457 `application/problem+json`.

  ```json
  { "type": "https://poke.kanenguyen.com/errors/order-invalid-transition",
    "title": "Order cannot move to that status", "status": 409,
    "code": "ORDER_INVALID_TRANSITION", "detail": "PLACED → DELIVERED is not allowed",
    "errors": [{ "path": "items[2].portions", "code": "too_big" }], "traceId": "…" }
  ```

  `code` comes from a closed list in `packages/contracts`, and the web maps each code to an en or vi message. Unknown errors become 500 with `code: INTERNAL` and no internals in the response. Errors are never swallowed.
- **Pagination:** cursor-based (`?cursor=&limit=`, max 50). An empty list is `200 []`, never 404.
- **Idempotency:** `POST /orders` requires an `Idempotency-Key` header. A repeated key returns the first result.
- **Config:** environment variables are parsed by a Zod schema at boot. A missing secret stops the process. Nothing has a default secret.
- **Rate limits** (in-memory, single instance): sign-in and register 10/min per IP; writes 60/min per user; AI section 9.
- **Logging:** pino JSON with request id, user id and route. Tokens, passwords and message bodies are never logged.

### 6.2 Authentication

- Register and sign in with email and password. Passwords are hashed with argon2id and must be 10–128 characters.
- **Access token:** a 15-minute JWT (HS256) with claims `sub`, `role` and `ver`. The web keeps it in memory only and sends it as `Authorization: Bearer`.
- **Refresh token:** 256 random bits, stored only as a sha256 hash in `RefreshToken`, lifetime 30 days. It is sent as an `httpOnly; Secure; SameSite=Lax; Path=/api/v1/auth` cookie. It rotates on every use. A revoked token presented again counts as theft and revokes the whole `familyId`. Logout revokes the current family.
- **CSRF:** the cookie is only read by `/auth/refresh` and `/auth/logout`. Both require the `Origin` header to be on the allowlist and the custom header `X-Requested-With: poke-web`.
- The web and the API share one registrable domain (open question 1), so a `SameSite=Lax` cookie works without third-party cookies.

### 6.3 Roles and authorization

There are two roles, `CUSTOMER` and `ADMIN`. Every route declares exactly one policy: `public`, `authenticated`, `owner(resource)` or `admin`. A route with no policy fails at boot, so nothing is open by accident. Ownership is checked in the service query (`where: { id, userId }`), not after loading the row. When the caller does not own the resource, the API returns 404, not 403, so it does not reveal that the resource exists.

### 6.4 Resources

| Method & path | Policy | Purpose |
|---|---|---|
| POST /auth/register · /auth/login · /auth/refresh · /auth/logout | public (refresh/logout use the cookie) | Session lifecycle |
| GET · PATCH /me | authenticated | Profile, locale |
| GET /ingredients | public | Available ingredients, with bowl rules |
| GET /products · /products/:slug | public | Menu |
| POST /bowls/quote | public | Server-side quote for a selection, the same function as the web uses |
| POST /orders | authenticated | Place an order (items, contact, payment method) |
| GET /orders · /orders/:id | owner | History, detail, timeline |
| POST /orders/:id/cancel | owner | Cancel while AWAITING_PAYMENT or PLACED |
| POST /payments/:orderId/simulate | owner | `{outcome: "succeed" or "decline"}` |
| GET /chat/thread · /chat/thread/messages | authenticated | The caller's support thread |
| POST /ai/bowl-suggestions | authenticated | Section 9 |
| GET /admin/orders | admin | Filter by status and date |
| POST /admin/orders/:id/transition | admin | `{to, reason?}` |
| GET · POST · PATCH /admin/ingredients(/:id), POST /admin/ingredients/:id/archive | admin | Ingredient management |
| GET · POST · PATCH /admin/products(/:id), PUT /admin/products/:id/recipe, POST …/archive | admin | Menu management |
| GET /admin/stats?from&to | admin | Section 7.3 |
| GET /admin/chat/threads · /admin/chat/threads/:id/messages | admin | Support inbox |
| GET /healthz · /readyz | public | Liveness, plus database readiness |

That is about 30 routes, against 69 in v1.

### 6.5 Module boundaries (`apps/api/src/modules`)

| Module | Owns | May call |
|---|---|---|
| `config`, `prisma`, `logger` | infrastructure | none |
| `auth` | users' credentials, tokens, guards, policy decorator | `users` |
| `users` | `User` | none |
| `catalog` | `Ingredient`, `Product`, recipes | `domain` |
| `orders` | `Order`, lines, events, transitions | `catalog`, `domain` |
| `payments` | `Payment`, `PaymentProvider` | `orders.applyEvent` |
| `realtime` | Socket.IO gateway, rooms, handshake auth | listens to domain events |
| `chat` | threads, messages | `realtime` |
| `stats` | read-only SQL over orders | none |
| `ai` | `AiClient`, prompt, caps, `AiUsage` | `catalog`, `domain` |

Modules talk through exported services and an in-process event bus (`order.status_changed`, `chat.message_created`). Only `orders` writes `Order`. An ESLint `no-restricted-imports` rule enforces these edges. Controllers stay thin: parse, call one service method, map the result.

## 7. Web

### 7.1 Structure (`apps/web/src`)

```
app/        router (React Router, library mode), providers, layout, error boundary
features/
  auth/  menu/  bowl-builder/  cart/  checkout/  orders/  chat/  ai-suggest/
  admin/{orders, catalog, stats, chat}/
shared/     api client (fetch + contracts parsing), ui primitives, i18n, formatters (VND, kcal)
```

Server state uses TanStack Query, and its keys come from `shared/api`. The cart is a Zustand store persisted to `localStorage`, keyed by catalog id with no prices stored. Prices come from the live catalog, so a stale cart cannot hold a stale price. Forms use react-hook-form with resolvers built from the contract schemas. Admin routes are lazy-loaded chunks.

### 7.2 Customer flows

1. **Menu (`/`).** Signature bowls and sides with kcal and price. A language switch sits in the header. Browsing needs no account.
2. **Bowl builder (`/build`).** Ingredients grouped by category. A sticky summary shows the live kcal and price from `quoteBowl`, and rule violations appear inline (for example "pick 1 base"). "Start from" loads a signature bowl's recipe so the customer can edit it.
3. **Cart.** Signature items, sides and custom bowls, each with a quantity and a live subtotal.
4. **Checkout (`/checkout`).** Sign in if needed, with the cart preserved. The customer gives contact and address and picks cash on delivery or the simulated card. The API recomputes everything. If a price changed since the cart was filled, the API returns `409 CART_STALE` and the web shows the new totals for the customer to confirm.
5. **Simulated payment (`/pay/:orderId`)**, card only, with Pay and Decline buttons.
6. **Order tracking (`/orders/:id`).** A status timeline from `OrderEvent` that updates live over the socket. The customer can cancel while allowed. `/orders` lists history.
7. **Support chat.** A drawer on every page for signed-in customers.

### 7.3 Admin flows (`/admin`)

- **Orders board:** columns by status, oldest first. New orders arrive live. Each card shows only the legal next statuses as buttons.
- **Catalog:** ingredient table (create, edit, toggle availability, archive). Menu items with a recipe editor that shows the recipe's computed kcal.
- **Statistics:** for a date range (default last 30 days), revenue per day from orders DELIVERED in that range, orders per status, average order value, top 5 products, top 5 ingredients in custom bowls, average custom-bowl kcal. Dates are bucketed in `Asia/Ho_Chi_Minh`.
- **Support inbox:** threads sorted by last message, with unread markers.

## 8. Realtime

- Socket.IO on the API's HTTP server at namespace `/rt`. The CORS allowlist is shared with HTTP.
- **Authentication:** the client connects with `auth: { token: <access JWT> }`. Handshake middleware verifies it and rejects the connection with `UNAUTHENTICATED` otherwise. The server disconnects a socket when its token expires. The client then refreshes over HTTP and reconnects. Anonymous sockets are not allowed.
- **Rooms:** `user:{id}` (joined on connect), `admins` (role ADMIN), `order:{id}`. A client asks to join `order:{id}`, and the server checks ownership or admin before joining it.
- **Events, server to client:** `order.updated {id, status, at}` goes to `order:{id}`, `user:{owner}` and `admins`. `chat.message` goes to the thread's customer and to `admins`.
- **Events, client to server:** `chat.send {body}` with an ack. The payload is validated with the same Zod schema, rate-limited to 5 messages per 10 s, and stored in Postgres before it is emitted. The sender comes from the socket's verified identity, never from the payload.
- Realtime is a notification channel only. The truth stays on HTTP, and on reconnect the client re-fetches the order or thread. A single API instance needs no Redis adapter. A second instance would need one (recorded as an ADR).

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

1. The API builds the candidate catalog itself: available ingredients minus `exclude`, minus any that conflict with `diet` (by `tags`).
2. It calls Claude with **structured outputs** (`output_config.format` with a JSON schema). In that schema, `ingredientId` is an `enum` of the candidate ids, so the model cannot name an ingredient that does not exist. The prompt carries the catalog (id, name, category, kcal per portion, tags) and the bowl rules. The catalog block is a stable, cached prefix.
3. **The model's numbers are never used.** The model returns only ids, portions, a name and a reason. The server runs `quoteBowl` from `packages/domain` on each suggestion. It drops a suggestion that breaks a rule. It accepts one whose kcal is within ±max(40, 5 % of target). Otherwise it runs a deterministic **repair**: a bounded search over base and protein portions (at most 3^k combinations, k ≤ 4) that moves the total into tolerance without breaking a rule. A suggestion that cannot be repaired is dropped.
4. If no suggestion survives, the deterministic **solver** in `packages/domain` builds up to 3 valid bowls near the target from the same candidates, using fixed templates and the same search. The response then says `source: "fallback"`.

### 9.3 Model and cost

- **Model: `claude-opus-5-5`** with `output_config.effort: "low"`, `max_tokens` 2,000, server-side refusal `fallbacks: "default"`, and the official `@anthropic-ai/sdk`. Opus 5.5 is the current default Claude model. Low effort fits this small, structured task.
- **Price:** $4 per million input tokens and $20 per million output tokens, with cache reads at $0.20 per million. One request is about 2,500 input tokens (mostly cached) and up to about 1,200 output tokens, so about **$0.03 at most per request**. Open question 3 covers a cheaper model.

### 9.4 Abuse and cost protection

- **Signed-in users only.** The demo accounts are public, so limits also apply per IP.
- **Rate limits:** 3 per minute and 15 per day per user. 30 per day per IP (stored as an HMAC of the IP). 300 per day in total.
- **Spend cap:** `AiUsage` records the cost of every call from the response's `usage`. Before a call, the month-to-date total is checked against `AI_MONTHLY_BUDGET_USD` (default 5). Above the cap, the endpoint serves the deterministic solver (`source: "fallback"`) and never errors. As a hard backstop, set a spend limit on the Anthropic workspace.
- **Response cache:** keyed on (target rounded to 25 kcal, sorted excludes, diet, locale, catalog version), held for 24 hours in Postgres. Repeat clicks in the demo cost nothing.
- **No key configured** (`ANTHROPIC_API_KEY` unset): the module starts in fallback-only mode and logs it once, and the UI shows an "offline suggestions" badge. Local development and CI need no key.
- User text never reaches the prompt. The request has no free-text field, which closes off prompt injection.

### 9.5 Testing without a model

`AiClient` is an interface. CI binds `FakeAiClient`, which replays recorded fixtures: a good answer, an off-target answer that needs repair, an answer that breaks the rules, a refusal, a timeout and malformed JSON. The tests check that every response's kcal equals `quoteBowl` of its items, and that every id is in the candidate set. Property tests over the solver (fast-check, random catalogs and targets) check that output is always valid and within tolerance whenever a solution exists. A snapshot test pins the prompt and JSON schema. `npm run ai:smoke` calls the real API with a key. It is manual and is never part of CI.

## 10. Testing and CI

| Layer | Tool | What it proves |
|---|---|---|
| `packages/domain` | Vitest, fast-check | Bowl rules, totals, both state machines (exhaustive), solver and repair. Coverage gate 95 % on lines. |
| API integration | Vitest + supertest on a real Postgres 17 | Every endpoint's happy path and main failures. Each test file runs in its own schema, migrated once and truncated between tests. |
| Authorization matrix | Vitest, table-driven | Every route × {anon, customer A, customer B, admin} → expected status. A new route without a row fails the test. |
| Contract | Vitest | Responses parse against `packages/contracts`. The OpenAPI file is regenerated and diffed. |
| Web | Vitest + Testing Library | Builder totals and violations, cart, checkout form, i18n key parity between en and vi |
| E2E | Playwright (Chromium) on the built API and the web preview, seeded database | Ordering flow, admin transitions, live status update in a second browser context |

CI (`.github/workflows/ci.yml`) runs on every PR and on `main`. The jobs are `lint`, `typecheck`, `unit` (domain and web), `api` (with a `postgres:17` service), `build` and `e2e` (depends on `build`). Two more checks run: `prisma migrate diff --exit-code` and `npm audit --omit=dev --audit-level=high`. Every job is required for merge. The dependency cache is keyed on the lockfile. The target is under 8 minutes in total.

## 11. Deployment

### 11.1 The host (measured 2026-11-29)

aarch64 (Neoverse-N1). The kernel `6.17.0-1020-oracle` points to an Oracle Cloud Ampere VM. 2 cores, 11 GiB RAM (9.2 GiB available), 57 GB free disk, no swap. **Docker is not installed.** No `cloudflared` process or config was visible to this user, so how the other project is exposed through Cloudflare could not be confirmed.

### 11.2 Options

| | A. This host + Vercel | B. Managed free tiers | C. Small paid PaaS |
|---|---|---|---|
| Web | Vercel Hobby (existing account) | Vercel Hobby | Vercel Hobby |
| API | this host, Docker, behind a Cloudflare Tunnel | Render free web service | Railway or Fly.io |
| Postgres | this host, Docker, bound to localhost | Neon free (0.5 GB) | provider's Postgres |
| Monthly cost | **$0**, plus AI usage capped at $5 | $0, plus AI | about $5–10, plus AI |
| Cold start | none | about 50 s after 15 min idle. This is why the v1 API "did not respond". | none |
| WebSockets | yes (Cloudflare proxies them) | yes, but the service sleeps | yes |
| Risks | single box shared with another project; Kane owns backups and patching | demo looks dead on first visit; free-tier limits change | cost; another account |

### 11.3 Recommendation: A

It costs nothing, it has no cold start (a sleeping demo is the failure v1 already shows), and it uses what exists. The setup:

- `infra/compose.prod.yml` runs `api` (Node 26 image, ARM64) and `postgres:17`. Postgres listens on the compose network only. Limits are 512 MB for the API and 1 GB for Postgres, so the other project keeps its headroom.
- **Cloudflare Tunnel** (`cloudflared` as a systemd service) maps `api.poke.kanenguyen.com` to `localhost:3000`. No inbound port opens.
- **Vercel:** a new project rooted at `apps/web` serves `poke.kanenguyen.com`. Every PR gets a preview deployment, which the QA review can use. The old `poke-life-fe` project is untouched.
- **Backups:** a nightly `pg_dump` with 7 daily and 4 weekly copies on the host, and an off-host copy to Cloudflare R2 (free tier, 10 GB).
- **Releases:** a manual `deploy` workflow (on a GitHub-hosted runner, over SSH through Cloudflare Access) pulls the tagged image, runs `prisma migrate deploy` and restarts the API. Agents never deploy. Kane triggers it.
- **Demo reset:** the database re-seeds nightly at 04:00 ICT so the public demo stays clean.

Prerequisites outside the repo, for Kane: install Docker Engine, install `cloudflared`, create the two DNS records, and create the Vercel project.

## 12. Before and after numbers for the README

| Metric | v1 (measured, `docs/v1-inventory.md`) | v2 target | How it is measured |
|---|---|---|---|
| Clean install and build | pass (API); pass (web, 1,224 kB JS, 373 kB gzip) | pass | `npm ci && npm run build` on CI |
| Tests that run and assert behaviour | 1 passing; 20 of 21 suites fail to load | ≥ 200, all passing | Vitest and Playwright reporters in CI |
| Domain logic coverage | 0 % | ≥ 95 % lines | `vitest --coverage` on `packages/domain` |
| Lint errors | 3 (API); lint crashes (web) | 0, with 0 warnings | `npm run lint` |
| Type errors | 1 | 0 | `npm run typecheck` |
| Known vulnerable prod dependencies (high/critical) | 18 (API), 19 (web) | 0 | `npm audit --omit=dev` |
| Endpoints a customer can use against another user's data | 23 (+4 anonymous chat routes) | 0 | authorization matrix test |
| Can a custom bowl be ordered end to end? | no | yes | Playwright ordering test |
| Initial JS for the menu page (gzip) | 373 kB | ≤ 150 kB | Vite build report |
| Public demo responds | no response in 15 s (2026-11-29) | `/healthz` p95 < 300 ms | Cloudflare analytics / uptime check |
| API surface | 69 handlers | about 30 | OpenAPI path count |

## 13. Open questions for Kane

1. **Domain.** Are `poke.kanenguyen.com` (web) and `api.poke.kanenguyen.com` (API) acceptable, and is `kanenguyen.com` on Cloudflare DNS? *Recommended:* yes to both names, with DNS on Cloudflare. Sharing one registrable domain is what lets the refresh cookie work with `SameSite=Lax`.
2. **Docker on the shared host.** Can Docker Engine and `cloudflared` be installed next to the other project? *Recommended:* yes, with the memory limits in section 11.3 and Postgres not exposed outside Docker. The alternative is native Postgres from apt, with the API under systemd.
3. **AI model and budget.** Which Anthropic account pays, and which model? *Recommended:* Kane's own key, `claude-opus-5-5` at low effort, with a $5 monthly cap plus a workspace spend limit. If the cap is reached in practice, `claude-haiku-5-5` costs about 40× less per token, and the server-side validation in section 9.2 keeps quality safe either way.
4. **Scope cuts.** Do you accept cutting combos, reviews and Google sign-in (section 2)? *Recommended:* yes. Each can come back later as one small PR without changing the design.
5. **The old frontend.** What happens to `poke-life-fe` and its Vercel project once v2 is live? *Recommended:* leave the code as it is, add a README pointer to this repo, archive the GitHub repo, and delete the old Vercel deployment. It points at a dead API and shows a broken checkout.
