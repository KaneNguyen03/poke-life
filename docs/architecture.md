# Architecture

poke-life v2 as it is built on `main`, for a reader with ten minutes. The intent is in the
[v2 design](v2-design.md); the decisions behind it, one per record, are in [`adr/`](adr/README.md).
Where the code and the design differ, this page follows the code and says so
([below](#where-main-differs-from-the-design)). It was written against `main` at `fb72dab`; the
module table is checked against the lint rule on every pull request, the rest is kept by review.

## The pieces

| Piece | Where | Owns |
| --- | --- | --- |
| Web shell | `apps/web/src/app/` | The router (`routes.tsx`, admin routes as a lazy chunk behind `adminGuard`), the one `QueryClient`, the layout and header, the route error page |
| Web features | `apps/web/src/features/*` | One folder per screen family: `auth`, `demo`, `menu`, `bowl-builder`, `cart`, `checkout`, `orders`, `admin/layout`. Pages also export the query factories other features reuse (`menuQuery`, `orderQuery`) |
| Web shared | `apps/web/src/shared/` | `api/`: one API client per session slot, which parses every response with `packages/contracts`, holds the access token in memory and serialises refreshes; `realtime/`: one socket per slot; `ui/`, `i18n/` (en and vi, VND and kcal formatters) |
| Cart | `apps/web/src/features/cart/cart-store.ts` | A Zustand store persisted to `localStorage`: product ids, bowl selections and quantities, never prices |
| API modules | `apps/api/src/modules/*` | One NestJS module per area, each owning its tables and routes: `auth` (refresh tokens, slot sessions), `users`, `demo` (sandboxes, `scopeFor`, cleanup), `catalog`, `orders` (orders, lines, events, and the payment rows), `payments` (simulate route, expiry job), `realtime` (the socket gateway), and the infrastructure `config`, `prisma`, `http` (validation pipe, problem filter, policy guard and boot check, client IP, rate limits) |
| API common | `apps/api/src/common/` | What crosses modules without an edge: the `Actor` and `ACTOR_RESOLVER`/`TOKEN_VERIFIER` ports, `SESSION_ISSUER`, `ORDER_WATCH_POLICY`, the `OrderEvents` bus, `Clock`, `AppError`, the `Policy` decorators, `zodDto` |
| API outside modules | `apps/api/src/health/`, `openapi/`, `app.module.ts`, `app.setup.ts`, `main.ts` | `/healthz` and `/readyz`, the OpenAPI document at `/api/docs`, wiring, the `/api/v1` prefix and CORS |
| Contracts | `packages/contracts` | Every request, response, error code and socket event as a Zod schema; depends on `zod` only |
| Domain | `packages/domain` | Pure rules shared by both sides: `quoteBowl` and the bowl rules, the order and payment state machines (`canTransition`, `nextPaymentStatus`); no dependencies, 95 % line-coverage gate |
| Config | `packages/config` | Shared tsconfig files, the ESLint flat config with the module-boundary rule, the Allure reporter map |
| Database | `apps/api/prisma/` | Postgres 17, one schema; Prisma 7 models and migrations, with the row rules of design §5.3 as hand-written `CHECK` constraints at the end of each migration |
| Socket gateway | `apps/api/src/modules/realtime/` | Socket.IO namespace `/rt` on the API process, authenticated by the handshake token ([ADR 0006](adr/0006-socket-authenticated-by-handshake-token.md)) |
| Harness | `e2e/`, `scripts/`, `evals/`, `.github/workflows/`, `.claude/skills/` | Playwright specs on built apps; one database and port set per checkout (`scripts/dev-env.mjs`); the CI guards; the QA scripts that keep logs on `qa-logs` and send reports to the private report server; planted defects that CI must catch; the agents' skills |

Not built yet, though named in the design or in `EDGES`: the `chat`, `stats` and `ai` modules and
their web features, the `logger` module, and `infra/` beyond `compose.dev.yml` (plan PRs 14 to 21b).

## Layers and allowed directions

```mermaid
flowchart TB
  subgraph web["apps/web/src"]
    app["app/: router, providers, layout"] --> features["features/*: screens"]
    app --> shared
    features --> shared["shared/: API client per slot, socket client, ui, i18n"]
  end
  subgraph api["apps/api/src"]
    outside["health/, openapi/, app.module.ts"] --> modules
    modules["modules/*: edges as in EDGES"] --> common["common/: ports, tokens, event bus"]
  end
  subgraph packages["packages"]
    contracts["contracts: Zod wire schemas"]
    domain["domain: pure rules"]
  end
  features --> contracts
  features --> domain
  shared --> contracts
  modules --> contracts
  modules -- "catalog, orders, ai only" --> domain
  common --> contracts
  shared -. "HTTP /api/v1" .-> modules
  shared -. "Socket.IO /rt" .-> modules
  modules --> db[("Postgres 17")]
```

An arrow is an allowed import (solid) or a call over the network (dotted). Nothing points into
`apps/`: the packages import no app code, and the web and the API never import each other.

| Layer | May import | Enforced by |
| --- | --- | --- |
| `apps/web/src/app` | `features`, `shared`, packages | nothing |
| `apps/web/src/features/*` | `shared`, other features, `contracts`, `domain`; `features/admin` only through `import()` in the route table | the admin chunk: `@typescript-eslint/no-restricted-imports` in `apps/web/eslint.config.js`; the rest: nothing |
| `apps/web/src/shared` | `contracts`, other `shared` folders; never `features` or `app` | nothing (it holds today) |
| `apps/api/src/modules/<m>` | its own files, the modules of its row below, `contracts`, `domain` where the row says yes | `poke/module-boundaries` (`packages/config/eslint/module-boundaries.js`), in `npm run lint` |
| `apps/api/src/common` | `contracts` and frameworks, no module, not `domain` | `poke/module-boundaries` |
| `apps/api/src/health`, `openapi/`, root files | anything | nothing: the rule does not read them |
| `packages/domain` | itself only: no framework, no I/O | nothing |
| `packages/contracts` | `zod` and itself | nothing |

### API module edges

A module may import another module only along a row of this table; infrastructure modules may
import only `config`. What has to cross a missing edge goes through a port in `src/common/` (an
injection token and an interface, implemented by the module that owns the data) or the
`OrderEvents` bus. The table is generated from the lint rule: `node scripts/guards/module-table.mjs`
fails CI (workflow `docs`, job `docs-links`) when it and `EDGES` disagree, and
`node scripts/guards/module-table.mjs --print` prints the table to paste.

| Module | Kind | Built on main | May import | May import @poke-life/domain |
| --- | --- | --- | --- | --- |
| `config` | infrastructure | yes | none | no |
| `prisma` | infrastructure | yes | `config` | no |
| `logger` | infrastructure | no | `config` | no |
| `http` | infrastructure | yes | `config` | no |
| `auth` | product | yes | `config`, `prisma`, `logger`, `http`, `users` | no |
| `users` | product | yes | `config`, `prisma`, `logger`, `http` | no |
| `demo` | product | yes | `config`, `prisma`, `logger`, `http`, `users` | no |
| `catalog` | product | yes | `config`, `prisma`, `logger`, `http` | yes |
| `orders` | product | yes | `config`, `prisma`, `logger`, `http`, `demo`, `catalog` | yes |
| `payments` | product | yes | `config`, `prisma`, `logger`, `http`, `orders` | no |
| `realtime` | product | yes | `config`, `prisma`, `logger`, `http` | no |
| `chat` | product | no | `config`, `prisma`, `logger`, `http`, `demo`, `realtime` | no |
| `stats` | product | no | `config`, `prisma`, `logger`, `http`, `demo` | no |
| `ai` | product | no | `config`, `prisma`, `logger`, `http`, `catalog` | yes |
| `src/common` | shared ports | yes | none | no |

The edges in use on `main` are a subset: `auth → users`, `demo → users`, `orders → catalog`,
`orders → demo` (the pure `scope.ts` only) and `payments → orders` (`OrdersService.applyEvent`
only). `realtime` imports no product module; it reaches `auth` through `TOKEN_VERIFIER`, `orders`
through `ORDER_WATCH_POLICY` and the bus. `demo` reaches `auth` through `SESSION_ISSUER`. These
ports are bound in global Nest modules, so the dependency is real at run time even where no
import shows it.

## Three flows

### Flow 1: placing an order

1. **Checkout** (`apps/web/src/features/checkout/CheckoutPage.tsx`) makes a new
   `Idempotency-Key` (a UUID) for each attempt and posts the cart's ids and quantities, with the
   total the customer saw, to `POST /api/v1/orders`.
2. **Controller** (`apps/api/src/modules/orders/orders.controller.ts`): policy `authenticated`,
   the `writes` rate limit; the body is parsed by the global pipe with the contract's schema, and
   a key that is not a UUID is a 400.
3. **Idempotency** (`order-placement.ts`, `request-hash.ts`): the key is looked up for this user.
   Same key and same body hash: the first order again, with 200. Same key, other body: 422
   `IDEMPOTENCY_KEY_REUSED`. Two racing requests meet the unique index, and the loser replays.
4. **Totals** (`order-pricing.ts`): prices and kcal come from the catalog and `quoteBowl` in
   `packages/domain`, never from the client. A total that differs from the one the customer saw
   is 409 `CART_STALE` with the new totals.
5. **One transaction** writes the order (with the user's `sandboxId`), its lines, the first
   `OrderEvent` and a `PENDING` payment. The initial status comes from the domain's
   `initialOrderStatus`: card orders wait in `AWAITING_PAYMENT`, cash orders start `PLACED`.
   After the commit, the `OrderEvents` bus publishes the change.
6. **Payment** (`apps/web/src/features/checkout/PayPage.tsx` →
   `POST /payments/:orderId/simulate`, policy `owner(order)`): `PaymentsService` checks ownership
   inside the query, then calls `OrdersService.applyEvent` as the `system` actor; it never writes
   the order itself ([ADR 0005](adr/0005-simulated-payments.md)).
7. **`applyEvent`** (`orders.service.ts`) reads the order in one snapshot, asks the domain's
   `canTransition(from, to, actor)` (else 409 `ORDER_INVALID_TRANSITION`), updates it only where
   status and version are unchanged (else 409 `ORDER_CONFLICT`), moves the payment with
   `nextPaymentStatus`, writes an `OrderEvent`, and publishes on the bus after the commit.
8. **Expiry** (`payments/payment-expiry.scheduler.ts`): every 60 seconds, card orders unpaid for
   15 minutes go to `CANCELLED` through the same `applyEvent`.

### Flow 2: following an order live

1. **Connect** (`apps/web/src/shared/realtime/realtime.ts`): one socket per slot, on
   `/api/v1/socket.io`, namespace `/rt`, WebSocket only, with `auth: { token }` taken from that
   slot's API client.
2. **Admit** (`apps/api/src/modules/realtime/realtime.gateway.ts`): the origin must be in
   `WEB_ORIGINS` (else `FORBIDDEN`) and the token must verify (else `UNAUTHENTICATED`, and the
   client refreshes once and retries). The socket joins `user:{id}` and, for an admin, the
   `admins:{scope}` rooms from `ORDER_WATCH_POLICY`; a timer disconnects it when its token expires.
   Joining `order:{id}` goes through `order.watch`, checked by the same port.
3. **Emit**: the gateway subscribes to `OrderEvents`; each change goes to `order:{id}`,
   `user:{owner}`, `admins:real` and, for a sandbox order, `admins:{sandboxId}`, as
   `order.updated { id, status, at }`.
4. **React** (`apps/web/src/features/orders/order-live.ts`, used by `OrderPage.tsx`): the payload
   is parsed with the contract's schema; if it names the shown order, the order query and the
   history are invalidated, and TanStack Query fetches them again over HTTP. The same happens on
   every (re)connection. The event's data never goes into the cache.

### Flow 3: a demo visitor's sandbox and its two session slots

1. **"Try the demo"** (`apps/web/src/features/demo/DemoPanel.tsx`) calls `POST /demo/sandboxes`
   on the customer slot's client. The route is `public`, limited to 5 per hour per client IP.
2. **Create** (`apps/api/src/modules/demo/demo.service.ts`): under an advisory lock, refuse with
   `DEMO_FULL` at 500 live sandboxes; create a sandbox that expires in 24 hours, with a guest
   customer and a guest admin whose passwords are random and never shown. The controller issues a
   **customer**-slot session through the `SESSION_ISSUER` port: an access token in the body, and the
   `poke_rt_customer` cookie (`httpOnly`, `Secure`, `SameSite=Lax`, path `/api/v1/auth`).
3. **"Open admin view"** calls `POST /demo/sandboxes/current/admin-session` from the customer tab.
   The service accepts only a sandbox customer with a live sandbox and sets `poke_rt_admin` for
   that sandbox's admin; the web then opens `/admin` in a new tab.
4. **Slots** (`apps/web/src/shared/api/slot.ts`, `client.ts`): `/admin` and below use the `admin`
   slot, everything else `customer`. Each slot has its own client, Web Lock and `BroadcastChannel`
   (`poke-refresh:<slot>`), and sends `X-Poke-Slot`; the server touches only that slot's cookie and
   refuses a role that does not match it.
5. **Refresh rotation** (`apps/api/src/modules/auth/auth.service.ts`): the token family is locked,
   the presented token judged: current, rotate; replaced under 10 seconds ago, 409 `REFRESH_RACE`
   and the client retries once after 200 ms; older or revoked, the family is revoked and the answer
   is 401 `REFRESH_REUSED`. An expired sandbox's tokens are refused.
6. **Scope** (`demo/scope.ts`, `scopeFor`): a sandbox admin reads their sandbox plus the seed
   sandbox and writes only their own; a real admin reads everything. Catalog writes need a real
   admin.
7. **Cleanup** (`demo/sandbox-cleanup.ts`): deletes sandboxes expired more than 15 minutes ago,
   never the seed sandbox, and the cascade removes their users, orders and tokens. On `main` it runs
   only as `npm run demo:cleanup -w @poke-life/api`; the hourly timer comes with plan PR 21b.
