# poke-life v2 build plan

One section per pull request, in landing order. Each PR does one change, fits in one agent session, and can be read in full by a reviewer (target ≤ 600 changed lines, excluding the lockfile and generated migration SQL). The design is `docs/v2-design.md` (§ numbers point into it), and the schema is `docs/v2-schema.prisma`.

**Rules for every PR**

The procedures live in skills that every agent session loads, and the checks run in CI; this list
says what they enforce and where. Do not repeat their steps in a brief.

- **Build** with the skill `build-plan-pr`, **review** with `review-pr`, **answer a review** with `fix-review-findings`, **run the live scenario** with `run-live-scenario` (all in `.claude/skills/`).
- Title: `type(scope): subject`, and a plan PR's title is exactly its title below (CI: `pr-title`). Merge needs a green CI and an independent QA pass, and only the coordinator merges.
- A PR touches only the paths listed in its section. A test file beside a listed file (`x.test.ts` or `x.int.test.ts` next to `x.ts`) counts as listed, and so does `package-lock.json` when a listed `package.json` changes. Anything else is named in backticks under the PR body's `## Scope` with its reason (CI: `plan-scope`, `docs/process/plan-scope.json`). A change outside the plan is a dependency update or a small fix, with the rules in `scripts/guards/README.md`.
- **Verification** has two parts, and both must pass: the automated checks, and a live scenario. The author runs the scenario, QA repeats it, and the PR body records the result. **Every live scenario starts with `npm run db:reset`** (drop, migrate, seed).
- **Every test run leaves a log that is kept**: CI copies its reports to the `qa-logs` branch, and builders and reviewers save their live-scenario and review logs there with `scripts/qa/save-log.sh` (`docs/quality/README.md`). Each PR gets a row in `docs/quality/qa-log.md`.
- Breaks a reviewer makes that a check catches become planted defects (`evals/planted/`), replayed on every PR. A PR that lands the test for a v1 defect marks it done in `docs/quality/v1-defects.json`.
- From PR 5 on, "the demo customer" is the customer of a fresh sandbox created through "Try the demo". "The demo admin" is that sandbox's admin, opened with **"Open admin view"**, which opens a new tab in the same browser (§6.2 session slots, §6.5). Before PR 5, scenarios use the development-seed accounts `customer@dev.poke` and `admin@dev.poke` (password in `.env.example`).
- Seed figures used in the scenarios: rice 240 kcal per portion, salmon 180, edamame 60, shoyu 45, and a bowl fee of 30,000 ₫.
- Agents never deploy, merge, force-push or read secrets; the agent guard refuses them (`.claude/hooks/README.md`). PRs 21a and 21b prepare the deploy, and Kane runs it.

**Prerequisite of PR 3 and every PR after it: Docker on this host. It is met (design §11.1).**

- Docker and Compose are installed, the `postgres:17` arm64 image is present, and `ubuntu` is in the `docker` group.
- Agents started by the Orca server that is currently running lack that group. They reach Docker through `scripts/docker.sh` (added in PR 3), which falls back to `sg docker -c`.
- To check which case you are in: run `id -nG | grep -qw docker`. If it succeeds, plain `docker` works. If not, but `getent group docker` lists you, use the script. If neither, escalate.
- PRs 1 and 2 need no Docker.

## PR list and dependencies

| # | PR | Depends on |
|---|---|---|
| 0 | `docs(v2): v1 inventory, v2 design and build plan` (this PR) | — |
| 1 | `chore(repo): replace v1 with the v2 workspace skeleton and CI` | 0 |
| 2 | `feat(domain): bowl rules, totals and state machines` | 1 |
| 3 | `feat(api): core schema, migrations, seed and test harness` | 1 |
| 4a | `feat(api): http foundation: validation, errors, policies, client IP, rate limits` | 3 |
| 4b | `feat(api): auth with session slots and refresh rotation` | 4a |
| 5 | `feat(api): demo sandboxes` | 4b |
| 6 | `feat(api): catalog` | 2, 5 |
| 7 | `feat(api): orders and transitions` | 6 |
| 8 | `feat(api): simulated payments and expiry` | 7 |
| 9a | `feat(web): app shell, i18n, API client and sign-in` | 4b |
| 9b | `feat(web): menu, demo entry and admin view` | 6, 9a |
| 10 | `feat(web): bowl builder and cart` | 2, 9b |
| 11 | `feat(web): checkout, payment page and the e2e harness` | 8, 10 |
| 12 | `feat(web): order history, detail and cancel` | 11 |
| 13 | `feat(realtime): authenticated socket and live order tracking` | 12 |
| 14 | `feat(admin): orders board` | 13 |
| 15 | `feat(admin): catalog management` | 9b |
| 16 | `feat(admin): statistics` | 7, 9b |
| 17 | `feat(chat): chat API and socket events` | 13 |
| 18 | `feat(chat): customer drawer and admin inbox` | 17 |
| 19 | `feat(ai): bowl suggestions API` | 6; merges after 18 (AI is the last phase) |
| 20 | `feat(web): AI suggestions in the builder` | 10, 19 |
| 21a | `chore(deploy): release image, production compose with tunnel, deploy with rollback` | 18 |
| 21b | `chore(ops): backups, housekeeping jobs, monitoring and runbook` | 21a |
| 22 | `docs: v2 README with before and after numbers` | 21b and Kane's first deploy (which needs the DNS move in design §11.3) |

The dependencies are transitive. For example, 7 needs 2 through 6.

```
0 ─ 1 ─┬─ 2 ─────────────────┐
       └─ 3 ─ 4a ─ 4b ─┬─ 5 ─┴─ 6 ─┬─ 7 ─ 8 ─────────────────┐
                       │           │                          │
                       └─ 9a ──────┴─ 9b ─┬─ 10 ─────────────┴─ 11 ─ 12 ─ 13 ─┬─ 14
                                          ├─ 15                                └─ 17 ─ 18 ─ 19 ─ 20
                                          └─ 16 (also needs 7)                              │
                                                                     18 ─ 21a ─ 21b ─ [Kane deploys] ─ 22
```

**Changed from the previous revision:**

- PR 4 is split into 4a and 4b, PR 9 into 9a and 9b, and PR 21 into 21a and 21b. That makes 25 PRs.
- PR 6 now depends on 5. The real-admin policy for catalog writes ships with the catalog routes in PR 6 (SF-F).
- PR 22 waits for Kane's first deploy.

**Can run in parallel:**

- 2 with 3, 4a and 4b.
- 9a with 5 and 6.
- 7 and 8 with 9b and 10.
- 14, 15 and 16 once their inputs merge.
- 19 can be written while 14–18 are in review, but it merges last.
- 21a can be written alongside 19 and 20.

---

## PR 1 — `chore(repo): replace v1 with the v2 workspace skeleton and CI`

- **Depends on:** 0. Before merge, Kane turns off auto-deploy on the old Render service.
- **May touch:**
  - Delete: `src/`, `test/`, `prisma/`, `nest-cli.json`, `tsconfig.json`, `tsconfig.build.json`, `eslint.config.mjs`, `.eslintrc.js`, `package.json`, `package-lock.json`.
  - Add:
    - root `package.json` (workspaces), the lockfile, `.nvmrc`, `.editorconfig`, `.gitignore`, `.prettierrc`, `renovate.json`;
    - `packages/config/**`;
    - `apps/api/**` (Nest bootstrap and `/healthz` only) and `apps/web/**` (a placeholder page);
    - `packages/contracts/**` and `packages/domain/**`, each with one export and one test;
    - `.github/workflows/ci.yml` with the jobs `lint`, `typecheck`, `unit`, `build` and `audit`;
    - `AGENTS.md`, `CLAUDE.md`, and a short `README.md` linking to the tag and these docs.
- **Change:** a workspace that installs, lints, typechecks, tests and builds, enforced by CI.
- **Visible result:** `npm run dev` serves "Poke Life v2", and `GET /api/v1/healthz` returns `{"status":"ok"}`.
- **Verification:**
  - Unit: `npm run lint && npm run typecheck && npm test && npm run build` pass on a fresh clone. All CI jobs are green.
  - Live: run `git clone` → `npm ci` → `npm run dev` on this host. Pass when the page shows "Poke Life v2" and `curl localhost:3000/api/v1/healthz` returns 200 `{"status":"ok"}`. `git show v1-2024:src/main.ts` must still print the v1 file.

## PR 2 — `feat(domain): bowl rules, totals and state machines`

- **Depends on:** 1.
- **May touch:** `packages/domain/**`.
- **Change:** `quoteBowl`, the bowl-rules config, `canTransition` (including the failed-delivery cancel), and `nextPaymentStatus` (§5.3–5.5).
- **Visible result:** a test report listing the full transition table.
- **Verification:**
  - Unit:
    - All 36 order status pairs × 3 actors, and every payment pair.
    - Property tests: `kcal = Σ kcalPerPortion × portions`, and a valid selection has no violations.
    - Line coverage ≥ 95 %, enforced in CI.
  - Live: run `npx tsx -e` with `quoteBowl` on rice 1 + salmon 2 + edamame 1 + shoyu 1. Pass when it prints `kcal: 705`, `canTransition('PLACED','DELIVERED','admin')` prints `false`, and `canTransition('OUT_FOR_DELIVERY','CANCELLED','admin')` prints `true`.

## PR 3 — `feat(api): core schema, migrations, seed and test harness`

- **Depends on:** 1, and Docker (above).
- **May touch:**
  - `apps/api/prisma/**`, `apps/api/prisma.config.ts`, `apps/api/src/modules/{prisma,config}/**`, `apps/api/src/health/**`, `apps/api/test/setup/**`, `apps/api/package.json`;
  - `infra/compose.dev.yml`, `scripts/docker.sh`, `.env.example`;
  - root `package.json` (the `db:*` scripts);
  - `.github/workflows/ci.yml`: the `api` job with a `postgres:17` service, and `migrate-diff`.
- **Change:**
  - The PR 3 models from `docs/v2-schema.prisma` and the first migration, with its CHECKs. Prisma 7 with `prisma.config.ts`.
  - A config schema that fails at boot when a variable is missing, and `/readyz`.
  - A deterministic seed with two profiles:
    - `dev`: 20 ingredients, 6 signature bowls, 4 sides, and the two development accounts;
    - `prod`: the same catalog plus the real admin from `ADMIN_EMAIL` and `ADMIN_PASSWORD`, with no development accounts.
  - `npm run db:up / db:migrate / db:seed / db:reset`. All of them go through `scripts/docker.sh` (design §11.1).
  - A per-file test schema helper.
- **Visible result:** `npm run db:reset` gives a seeded database, and `/readyz` returns 200.
- **Verification:**
  - Unit:
    - The database rejects an order with `total_vnd ≠ subtotal + fee`, and a `PRODUCT` line without `product_id`.
    - Deleting an ingredient used in a recipe is rejected (Restrict).
    - Booting with `JWT_SECRET` unset exits non-zero and names the variable.
    - The `prod` seed profile creates no `@dev.poke` users.
  - Live: run all of this from an Orca-started agent whose `id -nG` lacks `docker`, so the script fallback is exercised.
    - `npm run db:reset`, then `scripts/docker.sh compose -f infra/compose.dev.yml exec db psql -U poke -c "select count(*) from ingredients"` must show 20.
    - `npm run db:seed` a second time must exit 0 with the counts unchanged.
    - `curl /api/v1/readyz` returns 200. After stopping the db container, it must return 503.
    - Pass when all of the above hold.

## PR 4a — `feat(api): http foundation: validation, errors, policies, client IP, rate limits`

- **Depends on:** 3.
- **May touch:** `apps/api/src/modules/http/**`, `apps/api/src/common/**`, `packages/contracts/src/{errors,common}.ts`, `packages/config/eslint/**` (the module-boundary rule), `apps/api/test/**`.
- **Change:**
  - The global Zod pipe and the problem+json filter.
  - The policy decorator (`public`, `authenticated`, `owner`, `admin`, `admin({real})`), plus a boot check that fails on any route without a policy.
  - Client-IP resolution with `TRUSTED_PROXY_IPS` (§6.1).
  - The in-memory rate limiter.
  - The authorization-matrix harness.
  - The ESLint module-boundary rule.
  - A fixture controller in the tests exercises them. No product routes yet.
- **Visible result:** bad input returns problem+json, and an unannotated route stops the boot.
- **Verification:**
  - Unit:
    - Client IP: peer in the list with the header → the header. Peer in the list without it → the shared strict bucket. Peer not in the list with the header → the peer (header ignored). Empty list → the peer.
    - The 11th call in a minute from one client IP gets 429, and another client IP is not limited.
    - An unknown body key gets 400 `VALIDATION_FAILED`.
    - A route without a policy fails the boot check.
  - Live: start the API with `TRUSTED_PROXY_IPS=127.0.0.1` (here the API runs natively, so curl's peer really is loopback). Send 11 requests to the fixture route with `CF-Connecting-IP: 198.51.100.1`, then one with `198.51.100.2`. Pass when the 11th returns 429 problem+json and the next one returns 200. Restart with the list empty, and repeat with alternating headers: the 11th must return 429, because the header is ignored.

## PR 4b — `feat(api): auth with session slots and refresh rotation`

- **Depends on:** 4a.
- **May touch:** `apps/api/src/modules/{auth,users}/**`, `packages/contracts/src/auth.ts`, `apps/api/test/**`.
- **Change:**
  - Register (behind `REGISTRATION_ENABLED`), login, refresh and logout per slot (`X-Poke-Slot`, cookies `poke_rt_customer` and `poke_rt_admin`, `SLOT_ROLE_MISMATCH`).
  - Rotation with the 10 s race grace and reuse detection.
  - `GET/PATCH /me` (§6.2).
- **Visible result:** a customer session and an admin session held side by side by one curl cookie jar.
- **Verification:**
  - Unit:
    - Two concurrent refreshes with one cookie give 200 and 409 `REFRESH_RACE`, and the family stays valid.
    - The old token presented after 11 s gives 401 `REFRESH_REUSED` and revokes the family.
    - Logout revokes only the caller's family in the caller's slot (the regression test for v1 S2).
    - Rotating the customer slot leaves the admin cookie unchanged.
    - An ADMIN signing in to the customer slot gets 403 `SLOT_ROLE_MISMATCH`.
  - Live: `npm run db:reset`, then use one cookie jar.
    - Log in `customer@dev.poke` with slot `customer` and `admin@dev.poke` with slot `admin`.
    - Refresh each slot: both return 200, and `GET /me` with each new token returns the right user.
    - Present the first customer cookie again after 11 s: it gets 401 `REFRESH_REUSED`.
    - Pass when, after that, the admin slot still refreshes with 200.

## PR 5 — `feat(api): demo sandboxes`

- **Depends on:** 4b.
- **May touch:** `apps/api/src/modules/demo/**`, the Prisma schema and a new migration (`Sandbox`, and `sandboxId` on users and orders), the seed (the seed sandbox), `packages/contracts/src/demo.ts`, `apps/api/test/**`.
- **Change:**
  - `POST /demo/sandboxes` and `POST /demo/sandboxes/current/admin-session`, which sets the admin-slot cookie.
  - The `sbx` claim and `scopeFor(actor)`.
  - Refusing refresh after expiry (`SANDBOX_EXPIRED`).
  - The hourly cleanup of sandboxes that expired more than 15 minutes ago.
  - Matrix roles for two sandboxes (§6.5).
- **Visible result:** each "Try the demo" call gets its own customer and admin, both usable at once.
- **Verification:**
  - Unit:
    - `admin-session` called by a real customer, or by a sandbox admin, returns 403.
    - The 6th sandbox in an hour from one IP gets 429.
    - Refresh after expiry returns 401 `SANDBOX_EXPIRED`.
    - Cleanup skips a sandbox expired 10 minutes ago and removes one expired 20 minutes ago, with its users and orders. It leaves the seed sandbox and real users alone.
    - Cleanup of a sandbox in which every flow so far has written rows succeeds (§5.3). PR 17 extends this test to chat.
  - Live: `npm run db:reset`, then create two sandboxes, A and B, with curl, keeping A's cookies in one jar.
    - Call `admin-session` for A. `GET /me` with A's admin token must show role ADMIN and A's sandbox id. The customer token must still show the customer.
    - Set A's `expires_at` to 20 minutes ago and run the cleanup command.
    - Pass when A's users are gone and B's remain.

## PR 6 — `feat(api): catalog`

- **Depends on:** 2, 5.
- **May touch:** `apps/api/src/modules/catalog/**`, `packages/contracts/src/catalog.ts`, `apps/api/test/**`.
- **Change:**
  - `GET /ingredients`, `GET /products(/:slug)` and `POST /bowls/quote`.
  - Admin ingredient and product CRUD, the recipe endpoint, and archive, all with the policy `admin({ real: true })`, so sandbox admins get `403 DEMO_READ_ONLY`.
  - A signature bowl's kcal is computed on read (§5.3).
- **Visible result:** the menu at `/api/v1/products`, and OpenAPI at `/api/docs`.
- **Verification:**
  - Unit:
    - Matrix rows for every catalog route, including sandbox admin → 403 `DEMO_READ_ONLY` on each write.
    - Archived items are hidden from public lists.
    - `POST /bowls/quote` equals `quoteBowl`.
    - An ingredient edit changes the kcal of every product that uses it.
  - Live: `npm run db:reset`.
    - As `admin@dev.poke`, `PATCH` salmon's `kcalPerPortion` from 180 to 200. `GET /products/salmon-classic`, whose recipe has 2 portions of salmon, must show `kcal` exactly 40 higher.
    - The same `PATCH` as `customer@dev.poke` must return 403 `FORBIDDEN`.
    - As a fresh sandbox's admin, the same `PATCH` must return 403 `DEMO_READ_ONLY`.
    - Pass when all three hold.

## PR 7 — `feat(api): orders and transitions`

- **Depends on:** 6.
- **May touch:** `apps/api/src/modules/orders/**`, `packages/contracts/src/orders.ts`, `apps/api/test/**`.
- **Change:**
  - `POST /orders` for cash on delivery: idempotent with request-hash checking, one transaction, server totals and snapshots, `CART_STALE`, and the §5.3 service rules.
  - Owner `GET /orders(/:id)` and cancel.
  - `GET /admin/orders` and `POST /admin/orders/:id/transition`, both through `scopeFor`.
  - `OrderEvent` rows, and `OrdersService.applyEvent`.
- **Visible result:** a cash order placed and moved through the kitchen with curl.
- **Verification:**
  - Unit:
    - A failure injected after the line inserts leaves no rows (the regression test for v1 D1).
    - The same key with the same body returns the same order. The same key with a different body returns 422.
    - Two concurrent transitions give one 200 and one 409.
    - Customer B reading A's order gets 404, and sandbox 2's admin sees none of sandbox 1's orders.
    - Illegal transitions return 409. An OUT_FOR_DELIVERY cancel without a reason returns 400.
  - Live: `npm run db:reset`, then create a sandbox and its admin session.
    - As the customer, place a cash order with one custom bowl (rice 1, salmon 2, edamame 1, shoyu 1) and one side. It must be `PLACED`, with `totalKcal` = 705 + the side's kcal.
    - As the admin, `PREPARING` must return 200, and `DELIVERED` must then return 409 `ORDER_INVALID_TRANSITION`.
    - Pass when all three results hold.

## PR 8 — `feat(api): simulated payments and expiry`

- **Depends on:** 7.
- **May touch:** `apps/api/src/modules/payments/**`, `apps/api/src/modules/orders/**` (to accept card orders), `packages/contracts/src/payments.ts`, `apps/api/test/**`.
- **Change:** card orders start in `AWAITING_PAYMENT`. Adds `POST /payments/:orderId/simulate`, the 15-minute expiry job, refunds and voids (§5.5), and the payment-consistency rule.
- **Visible result:** a card order pays, declines or expires.
- **Verification:**
  - Unit:
    - A decline gives CANCELLED and FAILED.
    - A paid order cancelled from PREPARING gives REFUNDED. A cancelled cash order gives VOIDED. A delivered cash order gives SUCCEEDED.
    - The job expires an order with a 16-minute fake clock.
    - Simulating someone else's order returns 404.
  - Live: `npm run db:reset`, then create a sandbox.
    - A card order is `AWAITING_PAYMENT`. After `succeed` it is `PLACED`, with payment `SUCCEEDED`.
    - Pass when a second card order, after `decline`, is `CANCELLED` with payment `FAILED`.

## PR 9a — `feat(web): app shell, i18n, API client and sign-in`

- **Depends on:** 4b.
- **May touch:** `apps/web/src/{app,shared}/**`, `apps/web/src/features/auth/**`, locale files, `apps/web/package.json`, `packages/contracts/**` (exports only).
- **Change:**
  - Router, layout and the Tailwind 4 theme.
  - The en/vi i18n setup with a key-parity test.
  - The API client: contracts parsing, the access token in memory, the slot taken from the route, and refresh under a per-slot Web Lock with a per-slot `BroadcastChannel` hand-off.
  - Customer sign-in and register pages, and the admin sign-in page at `/admin/login`.
- **Visible result:** a signed-in shell in both languages.
- **Verification:**
  - Unit:
    - en and vi have identical keys.
    - Two tabs of one slot that both get a 401 make one refresh call. This test, with fake timers and a Web Locks mock, is the proof of the lock.
    - An admin-slot hand-off is never received by a customer tab.
  - Live: `npm run db:reset`.
    - Sign in as `customer@dev.poke` on `/` and as `admin@dev.poke` on `/admin/login` in a second tab, then reload both. Each tab must still show its own user.
    - DevTools must show no token in `localStorage`, and two cookies, `poke_rt_customer` and `poke_rt_admin`.
    - Wait 16 minutes and click in both tabs. Neither tab may be signed out. This is a smoke test: the 409 grace path would also keep it green, so the lock itself is proven only by the unit test.

## PR 9b — `feat(web): menu, demo entry and admin view`

- **Depends on:** 6, 9a.
- **May touch:** `apps/web/src/features/{menu,demo}/**`, `apps/web/src/features/admin/layout/**`, routes, locale files.
- **Change:** the menu page, "Try the demo", "Open admin view" (calls `admin-session`, then opens `/admin` in a new tab), and an admin layout with a role guard.
- **Visible result:** the seeded menu, with a working demo entry and a second tab showing the admin view.
- **Verification:**
  - Unit: a customer visiting `/admin` without an admin-slot session is sent to `/admin/login`. Menu cards render kcal and ₫ from the contract.
  - Live: `npm run db:reset`, then open `/`.
    - The 6 signature bowls and 4 sides show with ₫ and kcal. Tiếng Việt shows `nameVi`.
    - "Try the demo", then "Open admin view": a new tab shows the admin layout with the sandbox admin's name.
    - Pass when, after both tabs reload, the first tab is still the customer and the second is still the admin.

## PR 10 — `feat(web): bowl builder and cart`

- **Depends on:** 2, 9b.
- **May touch:** `apps/web/src/features/{bowl-builder,cart}/**`, routes, locale files.
- **Change:** `/build` with a live `quoteBowl` total, inline violations and "start from a signature bowl", plus a persisted cart (§7.2 steps 2–3).
- **Visible result:** totals update on each click, and the cart survives a reload.
- **Verification:**
  - Unit: 3 ingredients show their kcal sum. Removing the base shows "Pick 1 base" and disables "Add to cart". The cart store holds no prices.
  - Live: `npm run db:reset`.
    - Signed out, build rice 1 + salmon 1 + edamame 1. The summary must show 480 kcal and 30,000 ₫ plus the three ingredient prices.
    - Add salmon again: 660 kcal.
    - Pass when the bowl is still in the cart after adding it and reloading.

## PR 11 — `feat(web): checkout, payment page and the e2e harness`

- **Depends on:** 8, 10.
- **May touch:** `apps/web/src/features/checkout/**`, `apps/web/src/features/orders/OrderPlaced*`, routes, locale files, `e2e/**`, `playwright.config.ts`, `.github/workflows/ci.yml` (the `e2e` job).
- **Change:**
  - Checkout that starts a demo or signs in, keeping the cart. A sandbox pre-fills fictional contact data.
  - A new idempotency key for each attempt, and the `CART_STALE` confirmation.
  - The pay page and the order-placed confirmation.
  - The Playwright harness: built apps plus `db:reset`.
- **Visible result:** a full order from the browser.
- **Verification:**
  - Unit: VN phone validation. A `CART_STALE` response shows the new total and asks to confirm.
  - E2E (CI): `ordering.spec.ts` covers the live scenario below.
  - Live: `npm run db:reset`.
    - "Try the demo", build rice + salmon + edamame (480 kcal), and check out by simulated card with Pay.
    - Click "Open admin view". In the admin tab, the Placed list (or `GET /api/v1/admin/orders?status=PLACED` with that tab's token) must show the order with `totalKcal` 480 and the checkout total.
    - Repeat with cash on delivery: the order must be `PLACED` with no pay step.
    - Pass when both orders appear as described.

## PR 12 — `feat(web): order history, detail and cancel`

- **Depends on:** 11.
- **May touch:** `apps/web/src/features/orders/**`, routes, locale files, `e2e/**`.
- **Change:** `/orders` and `/orders/:id`, with a fetched timeline and a Cancel button shown only while cancellation is allowed.
- **Visible result:** customers see and cancel their orders.
- **Verification:**
  - Unit: Cancel shows for `PLACED` and not for `PREPARING`. Times show in the visitor's locale.
  - Live: `npm run db:reset`.
    - Start a demo, place 2 cash orders, and cancel the first.
    - Its timeline must end in "Cancelled", and the history must show 1 cancelled and 1 placed.
    - Pass when a second sandbox, started in a private window, gets "not found" for the first order's URL.

## PR 13 — `feat(realtime): authenticated socket and live order tracking`

- **Depends on:** 12.
- **May touch:** `apps/api/src/modules/realtime/**`, `apps/api/src/modules/orders/**` (emit on transition only), `packages/contracts/src/socket.ts`, `apps/web/src/shared/realtime/**`, `apps/web/src/features/orders/**`, `e2e/**`.
- **Change:** the `/rt` namespace with JWT handshake auth, rooms checked for ownership and scope, `order.updated`, and a web hook that applies events and re-fetches on reconnect (§8). Each tab's socket uses its own slot's token.
- **Visible result:** the order page changes status without a reload.
- **Verification:**
  - Unit:
    - A handshake without a token is rejected.
    - Customer B cannot join A's order room, and sandbox 2's admin gets no events from sandbox 1.
    - An expired token disconnects the socket.
  - E2E: `tracking.spec.ts`, with one browser context and two pages (customer tab and admin tab).
  - Live: `npm run db:reset`.
    - Start a demo, place an order, and keep `/orders/:id` open.
    - "Open admin view". In the admin tab, move the order to Preparing with the API call (the board arrives in PR 14).
    - The customer tab must show "Preparing" within 2 s with no reload.
    - A `wscat` connection to `/rt` without a token must be refused.
    - Pass when both hold.

## PR 14 — `feat(admin): orders board`

- **Depends on:** 13.
- **May touch:** `apps/web/src/features/admin/orders/**`, admin routes, locale files, `e2e/**`.
- **Change:** `/admin/orders`: status columns, live arrivals, buttons for legal next statuses only, and a reason dialog for cancelling from Out for delivery (§7.3).
- **Visible result:** the kitchen board.
- **Verification:**
  - Unit: a `PLACED` card shows exactly "Start preparing" and "Cancel". An `OUT_FOR_DELIVERY` cancel needs a reason.
  - Live: `npm run db:reset`.
    - Start a demo, "Open admin view", and put the two tabs side by side.
    - Place an order in the customer tab. It must appear in the admin tab's Placed column without a reload.
    - Click Preparing → Out for delivery → Delivered. The customer tab must show each step.
    - Pass when the final card has no buttons.

## PR 15 — `feat(admin): catalog management`

- **Depends on:** 9b.
- **May touch:** `apps/web/src/features/admin/catalog/**`, admin routes, locale files.
- **Change:** the ingredient table (create, edit, availability, archive) and the product list with a recipe editor showing computed kcal. Read-only with a banner for sandbox admins.
- **Visible result:** a real admin edits the menu in the browser.
- **Verification:**
  - Unit: forms match the contracts. The recipe editor's kcal equals `quoteBowl`. Save controls are hidden for sandbox admins.
  - Live: `npm run db:reset`.
    - As `admin@dev.poke` at `/admin/login`, mark edamame unavailable. Edamame must disappear from `/build` after a reload, and a curl order containing edamame must return 409 `INGREDIENT_UNAVAILABLE`.
    - A sandbox admin's tab must show the catalog read-only.
    - Pass when both hold.

## PR 16 — `feat(admin): statistics`

- **Depends on:** 7, 9b.
- **May touch:** `apps/api/src/modules/stats/**`, `packages/contracts/src/stats.ts`, `apps/web/src/features/admin/stats/**`, `apps/api/test/**`, the seed (60 days of fictional orders in the seed sandbox).
- **Change:**
  - `GET /admin/stats?from&to` with the §7.3 metrics: one SQL query per metric, `Asia/Ho_Chi_Minh` day buckets, and `scopeFor`.
  - The dashboard page.
  - Seed orders dated relative to the time the seed runs.
- **Visible result:** a dashboard with 60 days of history.
- **Verification:**
  - Unit:
    - Revenue counts only DELIVERED orders and matches a hand-computed total.
    - An order at 23:30 UTC falls on the next local day.
    - Sandbox 1's admin does not see sandbox 2's revenue.
    - A seed run with the clock 40 days ahead still fills the last 30 days.
  - Live: `npm run db:reset`.
    - Start a demo, open the admin view, and note today's revenue.
    - Deliver one cash order of 150,000 ₫ from the customer tab, then reload the dashboard.
    - Pass when today's revenue rose by exactly 150,000 ₫ and "Delivered" rose by 1.

## PR 17 — `feat(chat): chat API and socket events`

- **Depends on:** 13 (and so on 5).
- **May touch:** `apps/api/src/modules/chat/**`, `apps/api/src/modules/realtime/**` (chat events), the Prisma schema and a new migration (`ChatThread`, `ChatMessage` with its CHECK; the sender FK is **Cascade**, §5.2), `packages/contracts/src/chat.ts`, `apps/api/test/**`.
- **Change:** threads and messages, `GET /chat/thread(/messages)`, the admin thread endpoints through `scopeFor`, `chat.send` with ack, validation and rate limit, and read markers.
- **Visible result:** a chat round trip with socket clients.
- **Verification:**
  - Unit:
    - A spoofed `senderId` is ignored.
    - Customer B cannot read A's thread over HTTP (404) or over the socket, and sandbox 2's admin cannot see sandbox 1's threads.
    - The 6th message in 10 s is rejected.
    - **Cleanup of a sandbox whose customer, guest admin and the real admin have all sent messages succeeds and leaves no rows behind.** This is the regression test for the NoAction failure found in PR #11.
  - Live: `npm run db:reset`.
    - Start a demo and its admin session. With two small Node socket clients, the customer sends "Is the salmon fresh today?".
    - The admin's `GET /admin/chat/threads` must list the thread as unread, and the admin client must receive the message within 2 s.
    - The admin's reply must reach the customer client.
    - Set the sandbox's `expires_at` to 20 minutes ago and run cleanup.
    - Pass when its thread and messages are gone.

## PR 18 — `feat(chat): customer drawer and admin inbox`

- **Depends on:** 17.
- **May touch:** `apps/web/src/features/chat/**`, `apps/web/src/features/admin/chat/**`, locale files, `e2e/**`.
- **Change:** the chat drawer for customers, and the admin inbox with unread markers (§7.2 step 7, §7.3).
- **Visible result:** two-way chat in the browser.
- **Verification:**
  - Unit: a sent message shows as pending until acknowledged. The unread badge clears when the thread opens.
  - Live: `npm run db:reset`.
    - Start a demo, "Open admin view", and put the tabs side by side.
    - The customer sends "Is the salmon fresh today?". It must appear in the admin tab's inbox within 2 s, marked unread.
    - The reply must appear in the drawer within 2 s.
    - Pass when both messages remain after both tabs reload.

## PR 19 — `feat(ai): bowl suggestions API`

- **Depends on:** 6. It merges after 18, because AI is the last phase. Ask open question 1 (key and cap) before it starts. The PR needs no key.
- **May touch:** `apps/api/src/modules/ai/**`, `packages/domain/src/{solver,repair}.ts`, `packages/contracts/src/ai.ts`, the Prisma schema and a new migration (`AiUsage`, `AiSuggestionCache`), `apps/api/test/**`, `.env.example`.
- **Change:**
  - `POST /ai/bowl-suggestions` with the `AiClient` interface.
  - The Anthropic client: `claude-opus-5-5`, effort low, `max_tokens` 3,000, structured output with enum ids, and `fallbacks: "default"` on the beta endpoint with `server-side-fallback-2026-07-01`.
  - Pricing from the model that served the call.
  - Validation, repair and the solver fallback.
  - Rate limits, counted before the cache.
  - The monthly cap with a $0.16 reservation per call.
  - The cache, and fallback-only mode with no key (§9).
- **Visible result:** suggestions come back even with no key.
- **Verification:**
  - Unit (CI, no network):
    - Fixtures: good, off-target, rule-breaking, refusal, `max_tokens`, timeout, malformed, and fallback-served.
    - Each suggestion's kcal equals `quoteBowl`, and every id is a candidate.
    - A solver property test over 1,000 cases.
    - With the cap reached, the response is `source: "fallback"` and the client is never called.
    - A fallback-served fixture is priced at $5/$25.
    - A snapshot of the prompt and the schema.
  - Live:
    - `npm run db:reset`, start a demo, and with no key POST `{targetKcal: 600, diet: ["no-seafood"], locale: "en"}`. The response must be `source: "fallback"`, with 1–3 bowls of 560–640 kcal and nothing tagged `seafood`.
    - The 4th request in a minute must return 429.
    - Kane runs `npm run ai:smoke` with his key. The same request must return `source: "model"` under the same conditions, and its `AiUsage` cost must be ≤ $0.16 and equal its tokens × the served model's price. This run also confirms that structured outputs and fallbacks work together.

## PR 20 — `feat(web): AI suggestions in the builder`

- **Depends on:** 10, 19.
- **May touch:** `apps/web/src/features/ai-suggest/**`, `apps/web/src/features/bowl-builder/**` (one entry point), locale files, `e2e/**`.
- **Change:** a "Suggest bowls for my target" panel with a kcal slider and diet chips. Cards show name, reason, kcal and price, with "Use this bowl", a fallback badge, and a rate-limit message.
- **Visible result:** a suggestion one click away from the cart.
- **Verification:**
  - Unit: a card's kcal comes from the response, and loading the bowl into the builder gives the same total.
  - Live: `npm run db:reset`.
    - Start a demo, ask for 700 kcal, and use the first card. The builder's total must equal the card's kcal, which must be within 660–740.
    - Ordering it must show that `totalKcal` in the admin tab.
    - The 4th request in a minute must show the rate-limit message.
    - Pass when all three hold.

## PR 21a — `chore(deploy): release image, production compose with tunnel, deploy with rollback`

- **Depends on:** 18. Writing this PR needs no DNS. Running the public deploy does (design §11.3).
- **May touch:** `apps/api/Dockerfile`, `.github/workflows/release.yml`, `infra/compose.prod.yml`, `infra/cloudflared/**`, `infra/deploy.sh`, `infra/test/**`, `apps/web/vercel.json`.
- **Change:**
  - `release.yml`: on a `v*` tag, build on `ubuntu-24.04-arm` and push to GHCR.
  - `compose.prod.yml`: `db`, `api` and a `cloudflared` container at `10.88.0.10`, with `TRUSTED_PROXY_IPS` and memory limits (§11.3).
  - `deploy.sh <tag>`: pull, migrate, restart, wait for `/readyz`, and on failure restore the previous tag and record it in `infra/.current`.
  - `vercel.json` with previews off.
  - The PR states that it may exceed the 600-line target, because of the Dockerfile, compose and script, and says why.
- **Visible result:** a production stack that runs on this host against a throwaway `.env`.
- **Verification:**
  - Unit: the release workflow builds the image on a PR without pushing. `scripts/docker.sh compose -f infra/compose.prod.yml config` passes.
  - Live, on this host, with a throwaway `.env`, a dummy tunnel token and `cloudflared` disabled:
    1. **Good deploy:** `infra/deploy.sh local-good` with an image built from this PR. `curl 127.0.0.1:3000/api/v1/readyz` must return 200, and `infra/.current` must read `local-good`.
    2. **Rollback:** build `local-bad` from `infra/test/Dockerfile.unready`, a two-line image whose server answers 503 on every path, so migrate succeeds and readiness fails *after* the restart. Run `infra/deploy.sh local-bad`. It must exit non-zero. `infra/.current` must still read `local-good`. `docker inspect` must show the API container running the `local-good` image, and `/readyz` must return 200. If rollback is broken, the container would be running `local-bad` and this step fails.
    3. **Client IP:** from a throwaway container attached to the compose network at `10.88.0.10`, send 11 requests to the sign-in route with `CF-Connecting-IP: 198.51.100.1`, then 1 with `198.51.100.2`. The 11th must get 429 and the 12th must not. The same header sent from the host to `127.0.0.1:3000` must be ignored, so those requests share the gateway's bucket.
    4. Tear everything down. Pass when 1–3 hold.

## PR 21b — `chore(ops): backups, housekeeping jobs, monitoring and runbook`

- **Depends on:** 21a.
- **May touch:** `infra/backup.sh`, `infra/restore.sh`, `infra/systemd/**` (timers), `infra/latency.sh`, `.github/workflows/uptime.yml`, `apps/api/src/modules/ops/**` (Sentry wiring behind `SENTRY_DSN`), `docs/runbook.md`.
- **Change:**
  - A nightly backup with rotation and an R2 copy, and a restore script.
  - Timers for the hourly sandbox cleanup and for the nightly catalog reset and seed-sandbox rebuild with relative dates.
  - `uptime.yml`, which stays disabled until the first deploy, and `latency.sh`.
  - Sentry.
  - `docs/runbook.md`, covering:
    - the DNS move, step by step from design §11.3;
    - first install, including making the GHCR package public;
    - deploy and rollback, including the expand/contract rule for migrations;
    - restore.
- **Visible result:** a runbook Kane can follow.
- **Verification:**
  - Unit: `restore.sh` refuses to run against a database that holds data unless `--force` is passed.
  - Live, on the 21a stack with a throwaway `.env`:
    - Back up, then restore into a scratch database. The order count must match.
    - Run the nightly job with the clock set 40 days ahead. The seed sandbox must again hold orders in the last 30 days.
    - Pass when both hold. Tear everything down.

## PR 22 — `docs: v2 README with before and after numbers`

- **Depends on:** 21b, **and Kane's first public deploy**. The "public demo p95" figure can only be measured against the live site.
- **May touch:** `README.md`, `docs/architecture.svg`, `docs/adr/**`, `docs/screenshots/**`.
- **Change:** the portfolio README:
  - what the project is, with a live demo link, how sandboxes and "Open admin view" work, and a privacy note;
  - an architecture diagram;
  - the design §12 before and after table, with every "after" value measured on `main` and on the live site;
  - how to run it locally;
  - how it was built with coding agents;
  - credits to the v1 team by GitHub handle, with a link to `v1-2024`.
- **Visible result:** the case-study page.
- **Verification:**
  - Unit: a link check passes over the README and docs.
  - Live: follow "Run locally" word for word on a fresh clone. Pass when the app runs, a demo order with the admin view side by side works, and every "after" number reproduces with the command named next to it.
