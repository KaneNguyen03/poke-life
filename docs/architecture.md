# Architecture

poke-life v2 as it is built on `main`, for a reader with ten minutes. The intent is in the
[v2 design](v2-design.md); the decisions behind it, one per record, are in [`adr/`](adr/README.md).
Where the code and the design differ, this page follows the code and says so
([below](#where-main-differs-from-the-design)). It was written against `main` at `fb72dab`, and
still holds at `ad4f252`, where #54 changed no product code (documents, the plan's scope file and
one count in the guards' self-test). The module table is checked against
the lint rule on every pull request; the rest is kept by review.

## The pieces

| Piece | Where | Owns |
| --- | --- | --- |
| Web shell | `apps/web/src/app/` | The router (`routes.tsx`, admin routes as a lazy chunk behind `adminGuard`), the one `QueryClient`, the layout and header, the route error page |
| Web features | `apps/web/src/features/*` | One folder per screen family: `auth`, `demo`, `menu`, `bowl-builder`, `cart`, `checkout`, `orders`, `admin/layout`. Pages also export the query factories other features reuse (`menuQuery`, `orderQuery`) |
| Web shared | `apps/web/src/shared/` | `api/`: one API client per session slot, which parses every response with `packages/contracts`, holds the access token in memory and serialises refreshes; `realtime/`: one socket per slot; `ui/`, `i18n/` (en and vi, VND and kcal formatters) |
| Cart | `apps/web/src/features/cart/cart-store.ts` | A Zustand store persisted to `localStorage`: product ids, bowl selections and quantities, never prices |
| API modules | `apps/api/src/modules/*` | One NestJS module per area, each owning its tables and routes: `auth` (refresh tokens, slot sessions), `users`, `demo` (sandboxes, `scopeFor`, cleanup), `catalog`, `orders` (orders, lines, events, and the payment rows), `payments` (simulate route, expiry job), `realtime` (the socket gateway), `chat` (support threads and messages, and the `chat.send` socket event), `stats` (read-only SQL over orders), `ai` (bowl suggestions: the model behind `AiClient`, the solver fallback, its limits, monthly cap and cache), and the infrastructure `config`, `prisma`, `http` (validation pipe, problem filter, policy guard and boot check, client IP, rate limits) |
| API common | `apps/api/src/common/` | What crosses modules without an edge: the `Actor` and `ACTOR_RESOLVER`/`TOKEN_VERIFIER` ports, `SESSION_ISSUER`, `ORDER_WATCH_POLICY`, the `OrderEvents` bus, `Clock`, `AppError`, the `Policy` decorators, `zodDto` |
| API outside modules | `apps/api/src/health/`, `openapi/`, `app.module.ts`, `app.setup.ts`, `main.ts` | `/api/v1/healthz` and `/api/v1/readyz`, the OpenAPI document at `/api/docs` (outside the prefix), wiring, the `/api/v1` prefix and CORS |
| Contracts | `packages/contracts` | Every request, response, error code and socket event as a Zod schema; depends on `zod` only |
| Domain | `packages/domain` | Pure rules shared by both sides: `quoteBowl` and the bowl rules, the order and payment state machines (`canTransition`, `nextPaymentStatus`); no dependencies, 95 % line-coverage gate |
| Config | `packages/config` | Shared tsconfig files, the ESLint flat config with the module-boundary rule, the Allure reporter map |
| Database | `apps/api/prisma/` | Postgres 17, one schema; Prisma 7 models and migrations, with the row rules of design §5.3 as hand-written `CHECK` constraints at the end of the migration that creates each table (today only `20261129114534_init` has any) |
| Socket gateway | `apps/api/src/modules/realtime/` | Socket.IO namespace `/rt` on the API process, authenticated by the handshake token ([ADR 0006](adr/0006-socket-authenticated-by-handshake-token.md)) |
| Harness | `e2e/`, `scripts/`, `evals/`, `.github/workflows/`, `.claude/skills/` | Playwright specs on built apps; one database and port set per checkout (`scripts/dev-env.mjs`); the CI guards; the QA scripts that keep logs on `qa-logs` and send reports to the private report server; planted defects that CI must catch; the agents' skills |

Not built yet: the "Market Table" look of design §7.4, with its tokens, self-hosted fonts, product
photos and ingredient drawings (plan PRs 13a to 13d,
[ADR 0010](adr/0010-market-table-direction-and-ai-dish-photos.md)); the chat's web screens, the
AI suggestions' web feature; and `infra/` beyond `compose.dev.yml` (plan PRs 14 to 21b). The `logger` module is named in design §6.6 and in the lint
rule's infrastructure list, but no plan PR builds it.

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

A solid arrow is an allowed import (or, for Postgres, the modules' queries through `prisma`); a
dotted one is a call over the network. Nothing points into
`apps/`: the packages import no app code, and the web and the API never import each other.

| Layer | May import | Enforced by |
| --- | --- | --- |
| `apps/web/src/app` | `features`, `shared`, packages; `features/admin` only through `import()` | the admin-chunk rule of the next row; the rest: nothing |
| `apps/web/src/features/*` | `shared`, other features, `contracts`, `domain`; `features/admin` only through `import()` in the route table | the admin chunk: `@typescript-eslint/no-restricted-imports` in `apps/web/eslint.config.js`; the rest: nothing |
| `apps/web/src/shared` | `contracts`, other `shared` folders (it imports no feature and not `app` today; no document makes that a rule) | the admin-chunk rule of the row above; the rest: nothing |
| `apps/api/src/modules/<m>` | its own files, the modules of its row below, `contracts`, `domain` where the row says yes; of the rest of `apps/api`, only `test/` and only in a test. It re-exports no other product module and not `domain`; an infrastructure module, open to every module, it may | `poke/module-boundaries` (`packages/config/eslint/module-boundaries.js`), in `npm run lint`: every file under `src/` and every import form whose path is a string; an `import()` or `require()` whose path is computed fails |
| `apps/api/src/common` | `contracts` and frameworks, no module, not `domain`; of the rest of `apps/api`, only `test/` in a test | `poke/module-boundaries`, the same way |
| `apps/api/src/health`, `openapi/`, root files, any other file of `src/` | `src/common`, the infrastructure modules, packages but `domain`; `src/app.module.ts`, the composition root, every module (`WIRING` in the rule) | `poke/module-boundaries`, the same way |
| `packages/domain` | itself only: no framework, no I/O (AGENTS.md, "Layout") | `poke/pure-imports` (`PURE` in `packages/config/eslint/pure-packages.js`), on every file of `src/` but the `*.test.ts` files the build leaves out, which no other file may import |
| `packages/contracts` | `zod` and itself | `poke/pure-imports`, the same way |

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
| `chat` | product | yes | `config`, `prisma`, `logger`, `http`, `demo`, `realtime` | no |
| `stats` | product | yes | `config`, `prisma`, `logger`, `http`, `demo` | no |
| `ai` | product | yes | `config`, `prisma`, `logger`, `http`, `catalog` | yes |
| `src/common` | shared ports | yes | none | no |

The edges in use on `main` are a subset: `auth → users`, `demo → users`, `orders → catalog`,
`orders → demo`, `stats → demo` and `chat → demo` (the pure `scope.ts` only), `chat → realtime`
(the gateway's options, room names, socket types and `Unparsed`: `ChatGateway` handles `chat.send` on the same
`/rt` namespace, whose handshake `RealtimeGateway` authenticates) and `payments → orders`
(`OrdersService.applyEvent` only), and `ai → http` (`resolveClientKey` and `RateLimiter`). `realtime` imports no product module; it reaches `auth` through `TOKEN_VERIFIER`, `orders`
through `ORDER_WATCH_POLICY` and the bus. `demo` reaches `auth` through `SESSION_ISSUER`, and
`demo`, `payments`, `realtime`, `chat` and `ai` get `Clock` from auth's global module. These ports are bound in
global Nest modules, so the dependency is real at run time even where no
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
   `canTransition(from, to, actor)` (else 409 `ORDER_INVALID_TRANSITION`) and works out the
   payment's next status with `nextPaymentStatus` (through `payment-step.ts`). Then, in one
   transaction, it updates the order only where status and version are unchanged, writes an
   `OrderEvent` and moves the payment, any miss being 409 `ORDER_CONFLICT`; it publishes on the bus
   after the commit.
8. **Expiry** (`payments/payment-expiry.scheduler.ts` runs `payment-expiry.ts`): every 60 seconds,
   card orders unpaid for 15 minutes go to `CANCELLED` through the same `applyEvent`.

### Flow 2: following an order live

1. **Connect** (`apps/web/src/shared/realtime/realtime.ts`): one socket per slot, on
   `/api/v1/socket.io`, namespace `/rt`, WebSocket only, with `auth: { token }` taken from that
   slot's API client.
2. **Admit** (`apps/api/src/modules/realtime/realtime.gateway.ts`): the origin must be in
   `WEB_ORIGINS` (else `FORBIDDEN`) and the token must verify (else `UNAUTHENTICATED`, and the
   client refreshes once and retries). The socket joins `user:{id}` and, for an admin, the
   `admins:{scope}` rooms from `ORDER_WATCH_POLICY`; a timer disconnects it when its token expires.
   Joining `order:{id}` goes through `order.watch`, checked by the same port; no web code sends it
   yet, and the order page hears its order through `user:{id}`.
3. **Emit**: the gateway subscribes to `OrderEvents`; each change goes to `order:{id}`,
   `user:{owner}`, `admins:real` and, for a sandbox order, `admins:{sandboxId}`, as
   `order.updated { id, status, at }`.
4. **React** (`apps/web/src/features/orders/order-live.ts`, used by `OrderPage.tsx`): the payload
   is parsed with the contract's schema; if it names the shown order, the order query is
   invalidated and TanStack Query fetches it again over HTTP, and the history is marked stale, to
   be fetched when `/orders` shows it next. The same happens on every (re)connection. The event's data never goes into the cache.

### Flow 3: a demo visitor's sandbox and its two session slots

1. **"Try the demo"** (`apps/web/src/features/demo/DemoPanel.tsx`) calls `POST /demo/sandboxes`
   on the customer slot's client. The route is `public`, limited to 5 per hour per client IP.
2. **Create** (`apps/api/src/modules/demo/demo.service.ts`): under an advisory lock, refuse with
   `DEMO_FULL` at 500 live sandboxes; create a sandbox that expires in 24 hours, with a guest
   customer and a guest admin whose passwords are random and never shown. The controller issues a
   **customer**-slot session through the `SESSION_ISSUER` port: an access token in the body, and the
   `poke_rt_customer` cookie (`httpOnly`, `Secure`, `SameSite=Lax`, path `/api/v1/auth`).
3. **"Open admin view"** calls `POST /demo/sandboxes/current/admin-session` from the customer tab.
   The service accepts only a sandbox customer with a live sandbox and returns that sandbox's
   admin; the controller issues an admin-slot session for them through `SESSION_ISSUER`, which sets
   `poke_rt_admin` (204, no body). The web then opens `/admin` in a new tab.
4. **Slots** (`apps/web/src/shared/api/slot.ts`, `client.ts`): `/admin` and below use the `admin`
   slot, everything else `customer`. Each slot has its own client, Web Lock and `BroadcastChannel`
   (`poke-refresh:<slot>`). Its requests to `/auth/register`, `/auth/login`, `/auth/refresh` and
   `/auth/logout` carry `X-Poke-Slot`; a request with a bearer token carries it only if its caller
   adds it. On login, refresh and logout the server touches only that slot's cookie and refuses a
   role that does not match it; register always issues a customer session.
5. **Refresh rotation** (`apps/api/src/modules/auth/auth.service.ts`): the token family is locked,
   the presented token judged: current, rotate; replaced under 10 seconds ago, 409 `REFRESH_RACE`
   and the client retries once after 200 ms; older or revoked, the family is revoked and the answer
   is 401 `REFRESH_REUSED`. An expired sandbox's refresh tokens are refused; an access token
   already issued lives out its 15 minutes.
6. **Scope** (`demo/scope.ts`, `scopeFor`): a sandbox admin reads their sandbox plus the seed
   sandbox and writes only their own; a real admin reads everything. Catalog writes need a real
   admin.
7. **Cleanup** (`demo/sandbox-cleanup.ts`): deletes sandboxes expired more than 15 minutes ago,
   never the seed sandbox, and the cascade removes their users, orders and tokens. On `main` it runs
   only as `npm run demo:cleanup -w @poke-life/api`; the hourly timer comes with plan PR 21b.

## What is enforced automatically today

| Rule | Checked by | Runs in | Does not see |
| --- | --- | --- | --- |
| Module edges (design §6.6), for every file of `apps/api/src` and every import form: `import`, `import type`, `export … from`, `import()`, `require()`, `import x = require()`, `import('…')` types; a path through `@poke-life/api`, an absolute one or one that leaves `apps/api`; a module re-exporting another product module or `domain` | `poke/module-boundaries`, its RuleTester cases, and cases that check the API's lint config turns it on for `.ts`, `.mts`, `.cts` and `.tsx` files everywhere in `src/`; planted `p62-lint-module-edge-orders-users`, `p62-lint-common-imports-module` and `p65-lint-module-edges-every-folder` (row "The edges are enforced at all") | `CI / lint`, `CI / unit`, `planted-defects` | `apps/api/test/` and `prisma/` as importers; a declaration of a module's own that wraps or aliases what it imports (`export type OrderScope = SandboxScope`), which is that module's API; a path TypeScript resolves elsewhere than written, through a `package.json` or a symlink inside `src/`; `require` reached by another name, such as `module.require` or `createRequire` in a `.cts` file; a path a test hands Vitest at run time (`vi.importActual`, `vi.mock`); a `declare module` that augments another module's path; `.js`, `.mjs` and `.cjs` files, which TypeScript does not import without `allowJs` and the build does not ship |
| `packages/domain` imports no framework and no I/O, `packages/contracts` only `zod` | `poke/pure-imports`, its RuleTester cases, and cases that check both packages' lint configs turn it on; planted `p62-lint-pure-domain-imports-node-fs` and `p62-lint-pure-contracts-imports-node-fs` (row "The edges are enforced at all") | `CI / lint`, `CI / unit`, `planted-defects` | Their `*.test.ts` files; I/O through a Node global such as `fetch` or `process`, which their `tsconfig` types (`types: ["node"]`); a path resolved elsewhere than written, and `require` reached by another name, as for the module edges |
| The module table on this page matches the rule | `scripts/guards/module-table.mjs` and its self-test | `docs / docs-links` | Whether the rule is still wired into the lint config: the row below |
| The edges are enforced at all (ADR 0002): a rule switched off where a planted case sits fails a check; the lint config that turns both rules on, each workspace's `eslint.config` file and CodeRabbit's instructions change only as a harness change | Five planted cases that the root `npm run lint`, as `CI / lint` runs it, must refuse with an error of the rule's id: `orders` importing `users`, `src/common` importing a module, and one forbidden import in each of #65's ten module folders and in `src/common`, all eleven refused (`poke/module-boundaries`); `node:fs` in `packages/domain` and in `packages/contracts` (`poke/pure-imports`). Every folder under `apps/api/src/modules/` has a lint case of tier `pr` that adds a line in it and whose `catches` needs that folder's `Module "<folder>" may not import module` line, where another folder's or `src/common`'s line does not do: the planted self-test fails on a folder without one, so the PR that adds a folder adds its case (`evals/planted/README.md`, "Every module folder has a lint case"). A rule unplugged from `packages/config/eslint/index.js` or lowered to a warning; switched off for a module folder, `src/common/` or a pure package's `src/`, by a workspace's `eslint.config`, a nested `eslint.config` file, an `--ignore-pattern` in a `lint` script or an inline configuration comment in the file a case patches; or the `lint` script of the root, `apps/api`, `packages/domain` or `packages/contracts` replaced by a command that does nothing: each leaves a case uncaught and turns `planted-defects` red. `harness-change` (`packages/config/**`, `**/eslint.config.{js,mjs,cjs,ts,mts,cts}` and `.coderabbit.yaml` in `HARNESS`) labels the PR `harness`, `plan-scope` refuses them on the fix route; the lint-config cases of `module-boundaries.test.js` and `pure-packages.test.js` fail when a rule is unplugged | `planted-defects`, `planted-runner-selftest`, `pr-guards`, `CI / unit` | A PR that edits `evals/planted/run.test.mjs` to drop the check that every module folder has a lint case: the job runs the PR's copy (labelled `harness`). A covering case whose `catches` matches some other line lint prints: the self-test judges it against made-up `poke/module-boundaries` lines only. A rule switched off only for a file or sub-folder where no case plants a violation: an override or a nested `eslint.config` naming it (labelled `harness`), an `--ignore-pattern` in a workspace's `lint` script (no label), or an inline ESLint configuration comment in that file, such as `/* eslint poke/module-boundaries: "off" */` in `payments.service.ts`, which lint does not refuse and no label marks. An `eslint-disable` comment at the import (gap 12). A `lint` script that prints the line a case expects without running the rule: the cases read lint's output, not which file the error is in. `CI / lint` edited so it no longer runs `npm run lint` (labelled `harness`, as `.github/**`): the cases run `npm run lint` themselves, so they stay caught. A PR that changes only lint configuration and no product path passes with no route, under any title; it, a plan PR that names them under `## Scope` and a dependency update are labelled, not stopped: the label asks for the review |
| Admin pages load as a lazy chunk (§7.1) | `@typescript-eslint/no-restricted-imports` in `apps/web/eslint.config.js`, on every file of `src/` but `features/admin` | `CI / lint` | Type-only imports, by design |
| Every route declares exactly one policy (§6.3) | `PolicyBootCheck` stops the boot; its `[v1:M3]` test and planted `v1-m3-*` cases | `CI / unit`, `planted-defects` | Whether it is the right policy |
| Every route answers every kind of caller as its row says (§6.3, §10) | The authorization matrix in `apps/api/test/authz/`: 8 callers, and a route without rows fails | `CI / api` | Response contents, and how ownership is checked (gap 10) |
| Bodies, queries and params are parsed (§6.1) | The global `ZodValidationPipe`; `[v1:S4]` tests, planted `v1-s4-*` cases | `CI / unit`, `planted-defects` | Where the schema comes from (gap 7) |
| Strict TypeScript with `noUncheckedIndexedAccess` | `tsc` in every workspace and `e2e/` | `CI / typecheck`; `CI / build` compiles contracts, domain and the API with `tsc` and the web with Vite | `as` casts |
| typescript-eslint `strictTypeChecked`, Prettier, lint never fixes | ESLint with `--max-warnings 0`, `prettier --check`, `v1-checks.mjs` (M5) | `CI / lint`, `defect-register` | A used `eslint-disable` with no reason (gap 12) |
| Domain line coverage of at least 95 % (§10) | The Vitest threshold in `packages/domain` | `CI / unit` | The other workspaces have no threshold |
| Schema and migrations agree | `prisma migrate diff --exit-code` after `migrate deploy` | `CI / migrate-diff` | Hand-written `CHECK` constraints, which Prisma does not model; only CodeRabbit's migration instruction and the QA review read them |
| No high or critical advisory in production dependencies | `npm audit --omit=dev --audit-level=high` | `CI / audit` | Dev dependencies |
| The browser flows work end to end | Playwright on the built apps and a reset database | `CI / e2e` | Firefox and WebKit |
| Known defects stay caught | Planted cases, each a patch its check must fail | `planted-defects` (tiers pr, v1, db) | Anything no case covers; no case covers a gap below |
| Titles, scope, secrets, no "exists"-only test file, the harness label | The PR guards, run from the base commit's copy | `pr-guards` | See [CI guards](../scripts/guards/README.md) |
| Links resolve, the hub reaches every document, agent instructions name real paths | `doc-links.mjs` | `docs / docs-links` | Whether a document matches the code |
| Configuration is validated at boot, and no secret has a default | `config.test.ts`, planted `p14-*` cases, the built API booted in CI | `CI / unit`, `CI / build`, `planted-defects` | New keys without tests |
| A QA review carries a valid verdict record | `scripts/qa/review-verdict.mjs` | `review-verdict`, on the owner's review | The code: each record item is the reviewer's judgement |
| Merge needs green CI and an independent review ([ADR 0007](adr/0007-independent-review-enforced-by-qa-review-status.md)) | Branch protection on `main`: the required CI checks and the `qa-review` status | GitHub | Which checks are required is a repository setting, outside this page |

## Rules enforced by nothing today

Each rule below is written where its row says (the design, `AGENTS.md`, an ADR or this page), and
the change next to it passes every check above. Gaps 1, 2, 3, 6 and 15 to 19, the holes in the import checks, were shown in
rounds 1, 2 and 4 below and closed by #57; gap 4, shown in round 3, was closed when `packages/config/**` and `.coderabbit.yaml` became harness paths. They are in the table above, and the other rows keep their numbers.

| # | Rule, and where it is written | A change that slips through | Shown |
| --- | --- | --- | --- |
| 5 | A module writes only the tables it owns (§6.6, "Owns"; ADR 0002), and payments never writes `Order` (§5.5) | Prisma is infrastructure, open to every module: `payments.service.ts` adds `this.prisma.order.updateMany({ where: { id: orderId, userId }, data: { updatedAt: new Date() } })`; `order-placement.ts` adds `tx.user.update(...)` inside the order transaction (orders writing `User`, which `users` owns) | Rounds 1 (`Order`) and 4 (`User`) |
| 7 | Each wire shape is defined once, in `packages/contracts`, and both sides parse with it (§3, §6.1) | `payments.dto.ts` builds `SimulatePaymentBody` from a local `z.strictObject(...)`; `zodDto` accepts any Zod schema. On the web, a parser `{ parse: (v) => v as OrderView }` type-checks the same way | Round 2 (API side) |
| 8 | A socket event only notifies; order data reaches the cache over HTTP (§8, §7.1) | `order-live.ts` writes `update.status` into the order's cache with `setQueryData` before it refetches; the tests check only the state after the refetch | Round 1 |
| 9 | Controllers parse, call one service method and map the result (§6.6) | `OrdersController.cancel` calls `ownerOrder` and then `cancelAsOwner` | No: read from the tests |
| 10 | Ownership is checked inside the query (§6.3) | `ownerOrder` reads the order by id alone and compares `userId` in code; the matrix sees the same statuses | No: read from the tests |
| 11 | No code comments outside the keep list (`AGENTS.md`, "Rules") | `// TODO: paginate the events list` above `toOrderView` in `order.views.ts` | Round 2 |
| 12 | Lint rules are not disabled to get green (`AGENTS.md`, "Rules") | `// eslint-disable-next-line @typescript-eslint/no-explicit-any` over `export type LooseBody = any` in `packages/contracts/src/common.ts` | Round 2 |
| 13 | Tests assert behaviour (design §10, §12) | `expect(typeof quoteBowl).toBe('function')` as a whole test file passes the "exists"-only guard | Round 2 |
| 14 | A change that adds debt says so ([below](#technical-debt-register)) | `it.skip` on a web test with no word in the body: `plan-scope` reads only `## Scope`, and an untagged skipped test fails nothing | No: read from the guards |

**Shown** means the change was made on `fb72dab` in a scratch clone, never pushed, and these
checks ran with exit 0. Rounds 1 (gaps 5 and 8) and 2 (gaps 7, 11, 12 and 13): `npm run lint`,
`npm run typecheck`, `npm test` (with the domain coverage gate), `npm run build`, `npm run test:e2e`
(12 of 12), `npm run test:int` (27 files, 267 tests, the authorization matrix among them), the PR
guards on the fix route (`pr-title`, `plan-scope`, gitleaks, `no-exists-only-tests`, `v1-checks`)
and every planted case whose patch touches a changed file (28 in round 1, 1 in round 2); round 1
also `prisma migrate diff`. Round 3 (gap 4): lint of `packages/config` and `apps/api`, the
config package's tests, the API typecheck, `harness-change` and `plan-scope`. The diffs and the
logs are in [a comment on #55](https://github.com/KaneNguyen03/poke-life/pull/55#issuecomment-7578065920), the pull request that added this page.
Round 4 (gap 5's `User` write, found by the review of #55) was made on `ad4f252`,
whose code is that of `fb72dab`: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`,
`npm run test:int` (27 files, 267 tests), and the fix-route guards (`pr-title`, `plan-scope`,
gitleaks, `no-exists-only-tests`, `v1-checks`). Its diff and logs are in the pull request's answer to that review.

## Where main differs from the design

The code is right about what runs; these are the places a reader of the design would be misled.

- The module edges are enforced by the custom rule `poke/module-boundaries`, not by
  `no-restricted-imports` (§4, §6.6). Infrastructure modules may import `config` (§6.6 says they
  call nothing).
- `orders` writes the `Payment` rows as well as `Order`, as §5.3 and §5.5 describe, so §6.6's
  `payments` row (which owns `Payment` and a `PaymentProvider`) does not hold: there is no
  `PaymentProvider` interface, and `payments` owns the simulate route and the expiry job (§3).
- There is no `chat.message_created` bus event (§6.6): `chat`'s own gateway stores a `chat.send`
  and emits `chat.message` to the customer's room and the admin rooms of the thread's scope.
  `chat.send` carries a `threadId`, which an admin must give (§8 shows `{body}` only).
- The `Policy` decorators live in `src/common/policy.ts` and the guard in `http`, not in `auth`
  (§6.6). There is no `logger` module and no pino; logging uses Nest's `Logger` (§6.1).
- `scopeFor(actor, access)` returns `{}` for a real admin (§6.5 says `{ sandboxId: null }`) and
  narrows writes to the caller's own sandbox.
- `POST /demo/sandboxes/current/admin-session` declares `authenticated`, and the service accepts
  only a sandbox customer (§6.4 says "sandbox customer").
- The cleanup job has no timer (plan PR 21b) (§6.5, §11.3).
- The authorization matrix runs 8 callers: the 6 of §6.3 and two sandbox customers.
- The web router is a data router (`createBrowserRouter`), not library mode; forms read `FormData`
  and parse with the contracts, without react-hook-form; web tests do not use Testing Library
  (§7.1, §10).
- The web does not look as §7.4 specifies yet: `apps/web/src/app/theme.css` holds the eleven
  earlier `oklch` colour tokens, and there are no self-hosted fonts, photos or drawings. Plan PRs
  13a to 13d build it.
- The web's entry chunk, which every page loads, is 569.5 kB, 173.6 kB gzip (measured with
  `vite build` on `fb72dab`; only the 1.1 kB admin layout is split off), above the 150 kB gzip
  target for the menu page (§12).
- `ai` reads the available ingredients through `prisma`, so its `catalog` edge is unused: the
  cache key's catalog version needs `updatedAt`, which `catalog`'s views leave out (§6.6, §9.4).
  It rounds the target to 25 kcal before the prompt, the tolerance and the solver, not only in the
  cache key, caches only `source: "model"` answers, and answers `source: "fallback"` with no
  suggestion when no valid bowl of the candidates is on target (§9.1 says 1 to 3).
- Before a model call, `ai` reserves an upper bound computed for that request, not §9.4's fixed
  $0.16: a refused first attempt and a rescue, each writing `max_tokens` and reading at most one
  token per UTF-8 byte sent plus 2,000 for what the API adds, at the dearest rates in its table. The
  seed catalog's 600 kcal request reserves $0.227, so $5 admits at least 22 calls (§13 counts 31 at
  $0.16). A real cost above its reservation is recorded and logged as an error.
- `ai` sends `inference_geo: "global"`, so its global price table is what is billed (US-only inference
  costs 1.1 times as much); a workspace that allows only `us` answers 400, settled at $0, and the solver
  answers.
- Plan PR 21b puts code in `apps/api/src/modules/ops/`, which has no row in `EDGES`, so its first
  file fails lint until the row is added.

## Technical-debt register

A pull request that adds debt says so in its body, with where it is; CodeRabbit's pre-merge check
"Technical debt is declared" ([`.coderabbit.yaml`](../.coderabbit.yaml)) warns when it does not.
Debt that outlives its pull request gets a row here. The rows below start from what the reviews of
#47 to #53 left open (QA reviews, CodeRabbit, and each body's Tradeoffs); what was fixed before its
merge is left out. "On main" is as of `fb72dab`; #54 changed no product code since.

**Web: checkout, orders and the session client**

| Debt | Where | Cost | Recorded | On main |
| --- | --- | --- | --- | --- |
| Placing or paying an order empties the whole cart, not the lines it ordered | `checkout/CheckoutPage.tsx`, `checkout/PayPage.tsx` | Lines added in another tab, or a new cart, are lost when an older order is paid from history | [#47 QA N2](https://github.com/KaneNguyen03/poke-life/pull/47#pullrequestreview-6192778225), [#50 CodeRabbit](https://github.com/KaneNguyen03/poke-life/pull/50#pullrequestreview-6213927198) | Yes, accepted in #47 |
| The key of an order whose outcome is unknown lives in page memory | `checkout/CheckoutPage.tsx`, `checkout/attempts.ts` | A reload after a lost answer places a second order | [#47 QA N3](https://github.com/KaneNguyen03/poke-life/pull/47#pullrequestreview-6192778225) | Yes |
| The API client does not bind a request to the account that started it | `shared/api/client.ts`; order and history queries, checkout, cancel | After an account switch in one tab, one account's order can be cached or shown under the other's key, or placed with its details | [#47 CodeRabbit](https://github.com/KaneNguyen03/poke-life/pull/47#discussion_r4800094660), [#50 QA N6](https://github.com/KaneNguyen03/poke-life/pull/50#pullrequestreview-6213490559) | Yes, deferred to a client follow-up with no plan section |
| A refresh that answers after sign-out signs the tab back in | `shared/api/client.ts` (rotate) | The previous user's session returns for up to 15 minutes; the socket now starts such refreshes on its own | [#52 QA N2](https://github.com/KaneNguyen03/poke-life/pull/52#pullrequestreview-6226533495) | Yes |
| A resend after 422 replaces a corrected address or note with the committed one | `checkout/attempts.ts` | The order goes to the old address with no notice | [#47 QA re-review N5](https://github.com/KaneNguyen03/poke-life/pull/47#pullrequestreview-6201013239) | Yes; it was assigned to plan PR 12, which merged without it |
| A failure notice is lost when the cart changes while the order is sent | `checkout/CheckoutPage.tsx` | The customer is not told the press failed | [#47 QA re-review N4](https://github.com/KaneNguyen03/poke-life/pull/47#pullrequestreview-6201013239) | Yes |
| A signed-out visitor on `/pay/:id` is told the session ended, with no way on | `checkout/PayPage.tsx` | A misleading dead end | [#47 QA N9](https://github.com/KaneNguyen03/poke-life/pull/47#pullrequestreview-6192778225) | Yes |
| An unconfirmed cancel keeps the old snapshot and "Pay now"; history is not updated | `orders/order-cancel.ts`, `orders/OrderPage.tsx` | A stale action on screen; the API still refuses payment | [#50 CodeRabbit](https://github.com/KaneNguyen03/poke-life/pull/50#pullrequestreview-6212635211), [and again](https://github.com/KaneNguyen03/poke-life/pull/50#pullrequestreview-6213927198) | Partly: the socket corrects it while connected |
| A cancel conflict followed by the order's event can end on a contradictory notice | `orders/order-live.ts` (`cancelQueries`) | A confusing notice; nothing lost | [#52 QA N1](https://github.com/KaneNguyen03/poke-life/pull/52#pullrequestreview-6226533495) | Yes |
| The live socket goes silent when a token refresh fails on the network | `shared/realtime/realtime.ts` | About 45 s with no updates and no indicator | [#52 QA N3](https://github.com/KaneNguyen03/poke-life/pull/52#pullrequestreview-6226533495) | Yes |
| Rules no test pins: cart comparison by identity, `cancelQueries` in Pay, which 5xx count as unknown, timeline tie order, the per-order remount key on `OrderFlow` | `checkout/*`, `orders/OrderPage.tsx` | Mutants survive CI | [#47 QA re-review](https://github.com/KaneNguyen03/poke-life/pull/47#pullrequestreview-6201013239), [#47 QA final N2](https://github.com/KaneNguyen03/poke-life/pull/47#pullrequestreview-6202323218), [#50 QA N4](https://github.com/KaneNguyen03/poke-life/pull/50#pullrequestreview-6213490559) | Yes for #47's; the two of #50 not re-run since #52 |
| `socket.io-client` is imported statically | `shared/realtime/realtime.ts` | About 15 kB gzip more for every visitor, signed in or not | [#52 Tradeoffs](https://github.com/KaneNguyen03/poke-life/pull/52) | Yes (in the 173.6 kB gzip entry chunk) |
| The demo panel's frame is drawn twice: `DemoEntry` and the menu each wrap `DemoPanel` in `panelClass` | `orders/SignInFirst.tsx:10-15`, `menu/MenuPage.tsx:159-163` | A change to the panel is made twice, or on one page only | [#66 QA N3](https://github.com/KaneNguyen03/poke-life/pull/66#pullrequestreview-6402587512) | Yes, at `b6d8541`; no plan section touches both `features/menu` and `features/orders` |

**API and realtime**

| Debt | Where | Cost | Recorded | On main |
| --- | --- | --- | --- | --- |
| `order.watch` has no per-caller rate budget, and each message runs a query | `realtime/realtime.gateway.ts` | Any demo account can load the API and Postgres | [#52 QA N4](https://github.com/KaneNguyen03/poke-life/pull/52#pullrequestreview-6226533495) | Yes; the web never sends it yet |
| `order.unwatch` can be undone by an earlier watch still waiting on its check | `realtime/realtime.gateway.ts` | A socket stays in the room after both acks | [#52 QA re-review N5](https://github.com/KaneNguyen03/poke-life/pull/52#pullrequestreview-6236298839) | Yes |
| A bus handler that leaves a promise detached still crashes the API after the commit; there is no process-level rejection handler | `common/order-events.ts` | A committed order answers with a dropped connection, and every socket drops | [#52 QA final N1](https://github.com/KaneNguyen03/poke-life/pull/52#pullrequestreview-6242633526) | Yes |
| Bus rules without a test: handlers not awaited in turn, the gateway unsubscribing at shutdown | `common/order-events.ts`, `realtime/realtime.gateway.ts` | A refactor that breaks either passes CI | [#52 QA final N2, N3](https://github.com/KaneNguyen03/poke-life/pull/52#pullrequestreview-6242633526) | Yes |
| A handler that fails on every event logs a stack per event | `common/order-events.ts` | About 2 GB of log an hour at 1,000 events per second | [#52 QA re-review N4](https://github.com/KaneNguyen03/poke-life/pull/52#pullrequestreview-6236298839) | Yes |
| Refused Engine.IO connections stay open 45 s, from any origin | `realtime/realtime.gateway.ts` (gateway options) | Connection slots and memory on the single API instance | [#52 QA re-review N1](https://github.com/KaneNguyen03/poke-life/pull/52#pullrequestreview-6236298839) | Yes |
| `/auth/refresh` clears the slot's cookie on any error but `REFRESH_RACE` | `auth/auth.controller.ts` | A transient database error signs the slot out for good | [#52 CodeRabbit](https://github.com/KaneNguyen03/poke-life/pull/52#pullrequestreview-6237161454) | Yes, since #25 |
| The production WebSocket route is not in plan PR 21a, and deploy checks HTTP readiness only | `docs/v2-plan.md` PR 21a | Live tracking can fail in production with a green deploy | [#52 Blast Radius](https://github.com/KaneNguyen03/poke-life/pull/52) | Yes |
| A Node socket client must send an allowed `Origin`; plan PR 17's live step does not say so | `realtime/realtime.gateway.ts`, `docs/v2-plan.md` PR 17 | A debugging round for the next builder | [#52 QA N8](https://github.com/KaneNguyen03/poke-life/pull/52#pullrequestreview-6226533495) | Yes |
| `ws` pinned to 8.23.1 through an override under `engine.io-client` | root `package.json` | Every Socket.IO upgrade must recheck it by hand | [#52 Scope](https://github.com/KaneNguyen03/poke-life/pull/52) | Yes |
| A `wrangler` update rides Renovate's weekly "minor and patch updates" group, so nothing brings about the re-read of the Wrangler source lines that plan PR 21a asks for at each new version | `renovate.json` (`packageRules`) | After Kane's first deploy every merge deploys the web with the pinned Wrangler, so a bump goes live with the merge that brings it in, its dry run and deploy order unread | [#67 QA N8](https://github.com/KaneNguyen03/poke-life/pull/67#pullrequestreview-6409118609), [re-review N7](https://github.com/KaneNguyen03/poke-life/pull/67#pullrequestreview-6409659078) | Not yet: `wrangler` arrives with plan PR 21a |

**Tests, QA scripts and evaluations**

| Debt | Where | Cost | Recorded | On main |
| --- | --- | --- | --- | --- |
| `npm run test:e2e` resets the checkout's database before Playwright checks its ports | root `package.json` | Local data lost even when no test runs | [#47 QA N13](https://github.com/KaneNguyen03/poke-life/pull/47#pullrequestreview-6192778225) | Yes, as designed |
| A failed e2e run uploads traces holding throwaway session tokens, public for 90 days | `playwright.config.ts`, `ci.yml` | Low: the tokens come from the runner's own database | [#47 QA N11](https://github.com/KaneNguyen03/poke-life/pull/47#pullrequestreview-6192778225) | Yes, accepted |
| The kitchen e2e no longer pins the fetch after `ORDER_INVALID_TRANSITION` | `e2e/orders.spec.ts` | Only the unit test would catch it | [#52 QA N7](https://github.com/KaneNguyen03/poke-life/pull/52#pullrequestreview-6226533495) | Yes: in `orders.spec.ts` the page shows Preparing from the socket before the 409 arrives, so no assertion needs the fetch after it |
| Realtime tests fall under general labels in the Allure feature map | `packages/config/allure/index.js` | No realtime feature in the reports | [#52 QA N10](https://github.com/KaneNguyen03/poke-life/pull/52#pullrequestreview-6226533495) | Yes |
| The CI print filter prints encoded forms the log guard refuses; labels and NUL bytes bypass it; it over-masks and backtracks | `scripts/qa/qa.test.sh` | A failing run's evidence can leak into a public log, or be refused by `save-log.sh` | [#51 QA re-review S3, N7, N12](https://github.com/KaneNguyen03/poke-life/pull/51#pullrequestreview-6228142736) | Yes; #53 (open) addresses most |
| Neither log guard has a rule for a private-network IPv6 address | `scripts/qa/gitleaks-logs.toml`, `.gitleaks.toml` | Such an address passes into `qa-logs` and through `secret-scan` | [#51 QA re-review N12](https://github.com/KaneNguyen03/poke-life/pull/51#pullrequestreview-6228142736) | Yes; #53 adds it to the log guard only |
| `save-log.sh` scans once with gitleaks, which skips text across chunk cuts, behind binary signatures, without a rule keyword, and under a `node_modules/` path | `scripts/qa/save-log.sh` | A log can reach public `qa-logs` unscanned | [#53 QA N4, N8](https://github.com/KaneNguyen03/poke-life/pull/53#pullrequestreview-6271815437) | Yes (the `node_modules` case from QA's probe) |
| One refused item drops a CI attempt's whole archive; refusals print original paths | `scripts/qa/archive-ci-run.sh`, `save-log.sh` | Evidence lost after 90 days | [#53 CodeRabbit](https://github.com/KaneNguyen03/poke-life/pull/53#pullrequestreview-6254318005), [on paths](https://github.com/KaneNguyen03/poke-life/pull/53#pullrequestreview-6255373689) | Yes |
| Self-tests claim more than they check; kills do not check the process's identity, and a stub's kill can throw `ESRCH` and leave its temporary home; a late stub is never stopped; the recording start and a signal window are unpinned | `scripts/qa/qa.test.sh`, `scripts/qa/allure.test.mjs`, `scripts/qa/allure-run.sh` | Regressions pass; on the shared host a reused pid could be killed | [#51 QA re-review N6, N8 to N10, N12](https://github.com/KaneNguyen03/poke-life/pull/51#pullrequestreview-6228142736) | Yes; #53 (open) addresses some |
| Failing `node --test` output carries absolute home paths into public logs | `scripts/qa/qa.test.sh` | Host user names in public logs | [#51 QA N4](https://github.com/KaneNguyen03/poke-life/pull/51#pullrequestreview-6217110668) | Yes |
| The cause of the Allure self-test flake was never reproduced | `scripts/qa/allure-run.sh` | A required check could still flake on `main` | [#51 Tradeoffs](https://github.com/KaneNguyen03/poke-life/pull/51) | Not verified: 2 green runs since |
| A failed save of one eval tier leaves a run half-published; one refused file drops every tier, without naming the rule | `scripts/qa/archive-ci-run.sh`, `scripts/qa/eval-results.mjs` | Holes in the eval trend that a re-run cannot fill | [#48 QA](https://github.com/KaneNguyen03/poke-life/pull/48#pullrequestreview-6200425071), [#48 CodeRabbit](https://github.com/KaneNguyen03/poke-life/pull/48#discussion_r4804749073) | Yes |
| The scorer runs on the runner's Node, not Node 26; scored files have no size cap; format rules are partly pinned, and the writer rules do not say `ref` must be non-empty; scores from pull-request runs are trusted | `.github/workflows/test-logs.yml`, `scripts/qa/eval-results.mjs` | A later trend can break or read untrusted scores | [#48 QA N1, N6](https://github.com/KaneNguyen03/poke-life/pull/48#pullrequestreview-6200425071), [#48 CodeRabbit](https://github.com/KaneNguyen03/poke-life/pull/48#pullrequestreview-6200589719), [#48 QA re-review](https://github.com/KaneNguyen03/poke-life/pull/48#pullrequestreview-6200939625) | Yes; the Node one partly, since it works today |
| `review-verdict` is advisory: not required, judges a review only when submitted, its workflow comes from the PR, and nothing withdraws `qa-review` after a later failure | `.github/workflows/review-verdict.yml`, `docs/quality/README.md` | The coordinator's hand check is the real gate | [#49 Tradeoffs](https://github.com/KaneNguyen03/poke-life/pull/49), [#49 QA N3](https://github.com/KaneNguyen03/poke-life/pull/49#pullrequestreview-6212216440) | Yes, by design |
| The verdict contract is split between the schema and the code; a valid record need not list every finding; the CI archive keeps the conclusion, not the `ok` line; the by-hand check's `ok` line is not tied to the review being read; some invisible characters pass | `scripts/qa/review-verdict.*`, `scripts/qa/archive-ci-run.sh` | Eval scores and audits can undercount | [#49 QA N4](https://github.com/KaneNguyen03/poke-life/pull/49#pullrequestreview-6212216440), [#49 CodeRabbit](https://github.com/KaneNguyen03/poke-life/pull/49#pullrequestreview-6201790884), [#49 QA final](https://github.com/KaneNguyen03/poke-life/pull/49#pullrequestreview-6213775627) | Yes |

**Documents**

| Debt | Where | Cost | Recorded | On main |
| --- | --- | --- | --- | --- |
| The agent pipeline says CI keeps traces and videos of passing e2e tests; it keeps none | `docs/process/agent-pipeline.md` | A reviewer looks for evidence that does not exist | [#47 QA N7](https://github.com/KaneNguyen03/poke-life/pull/47#pullrequestreview-6192778225) | Yes |
| The documents describe an agent guard and an `agent-guard` workflow that are in open pull request #16, not on `main` | `docs/process/agent-pipeline.md`, `docs/quality/README.md`, `.github/workflows/test-logs.yml` | A reader takes a guard for granted that does not run | This page | Yes |
| Skills, the quality README and the QA log script cite "decision 11" (the `qa-review` status), which has no row in the decisions log on `main`; it and decision 12 (the protection of `qa-logs`) are drafted in open pull request #16 | `.claude/skills/*`, `docs/quality/README.md`, `scripts/qa/qa-log.mjs`, `docs/decisions.md` | A reader of `main` cannot find the rule's source | [#55 QA N4](https://github.com/KaneNguyen03/poke-life/pull/55#pullrequestreview-6284644280) | Yes, until #16 merges |
| The defect register names the e2e spec as C2's proof; the proof is the `[v1:C2]` unit test | `docs/quality/v1-defects.json` | The register points at the wrong guard | [#47 Tradeoffs](https://github.com/KaneNguyen03/poke-life/pull/47) | Yes |
| A heading and a link in the quality README name the private development host | `docs/quality/README.md` | Privacy hygiene; nothing new disclosed | [#48 QA N3](https://github.com/KaneNguyen03/poke-life/pull/48#pullrequestreview-6200425071) | Yes |

Closed since their reviews: `e2e` became a required check after #47; the preview proxy carries
WebSockets, the conflict refetch has an e2e test (#52); the in-flight checkout has its e2e test
(#50); #51 replaced the Allure self-test's `date` call, though the flake's cause was never
reproduced (the row above). Not debt: CodeRabbit's note on #50 that a 409
followed by a still-cancellable refetch hides Cancel cannot happen, as
[#52 QA N6](https://github.com/KaneNguyen03/poke-life/pull/52#pullrequestreview-6226533495) showed.
