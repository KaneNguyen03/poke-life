# poke-life v2 build plan

One section per pull request, in landing order. Each PR does one change, fits in one agent session, and can be read in full by a reviewer (target ≤ 600 changed lines, excluding the lockfile and generated migration SQL). The design is `docs/v2-design.md` (§ numbers point into it), and the schema is `docs/v2-schema.prisma`.

**Rules for every PR**

The procedures live in skills that every agent session loads, and the checks run in CI; this list
says what they enforce and where. Do not repeat their steps in a brief.

- **Build** with the skill `build-plan-pr`, **review** with `review-pr`, **answer a review** with `fix-review-findings`, **run the live scenario** with `run-live-scenario` (all in `.claude/skills/`).
- Title: `type(scope): subject`, and a plan PR's title is exactly its title below (CI: `pr-title`). Merge needs a green CI and an independent QA pass, and only the coordinator merges.
- A PR touches only the paths listed in its section. A test file beside a listed file (`x.test.ts` or `x.int.test.ts` next to `x.ts`) counts as listed, and so does `package-lock.json` when a listed `package.json` changes. Anything else is named in backticks under the PR body's `## Scope` with its reason (CI: `plan-scope`, `docs/process/plan-scope.json`). A change outside the plan is a dependency update or a small fix, with the rules in `scripts/guards/README.md`.
- **Verification** has two parts, and both must pass: the automated checks, and a live scenario. The author runs the scenario, QA repeats it, and the PR body records the result. **Every live scenario starts with `npm run db:reset`** (drop, migrate, seed).
- **Every test run leaves a log that is kept**: CI copies its reports to the `qa-logs` branch, and builders and reviewers save their live-scenario and review logs there with `scripts/qa/save-log.sh` (`docs/quality/README.md`). The QA log is generated from GitHub on every merge; no PR writes a row in it.
- From PR 5 on, "the demo customer" is the customer of a fresh sandbox created through "Try the demo". "The demo admin" is that sandbox's admin, opened with **"Open admin view"**, which opens a new tab in the same browser (§6.2 session slots, §6.5). Before PR 5, scenarios use the development-seed accounts `customer@dev.poke` and `admin@dev.poke` (password in `.env.example`).
- Seed figures used in the scenarios: rice 240 kcal per portion, salmon 180, edamame 60, shoyu 45, and a bowl fee of 30,000 ₫.
- Agents never deploy, merge, force-push or read secrets (`AGENTS.md`, Rules). PRs 21a and 21b prepare the deploy. Kane deploys the API; the web deploys itself on every merge to `main`, which only the coordinator makes (decision 21, design §11.3). Once the site is live, every builder follows design §11.3's "Release order" rule, including naming an undeployed API dependency in the PR body.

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
| 13a | `feat(web): design system: tokens, fonts and base components` | 13 |
| 13b | `feat(catalog): product photos and ingredient drawings` | 13a |
| 13c | `feat(web): restyle the menu, the bowl builder and the cart` | 13b |
| 13d | `feat(web): restyle checkout, payment, orders, tracking and sign-in` | 13b |
| 14 | `feat(admin): orders board` | 13c, 13d |
| 15 | `feat(admin): catalog management` | 13c, 13d |
| 16 | `feat(admin): statistics` | 13c, 13d |
| 17 | `feat(chat): chat API and socket events` | 13 |
| 18 | `feat(chat): customer drawer and admin inbox` | 17, 13c, 13d |
| 19 | `feat(ai): bowl suggestions API` | 6; merges after 18 (AI is the last phase) |
| 20 | `feat(web): AI suggestions in the builder` | 10, 19 |
| 21a | `chore(deploy): release image, production compose with tunnel, deploy with rollback` | 18 |
| 21b | `chore(ops): backups, housekeeping jobs, monitoring and runbook` | 21a |
| 21c | `feat(web): the Poke Life mark in the header, its favicon and the README lockup` | 13b; lands after 21b and before 22 |
| 21d | `feat(web): the share image and the page head a link preview reads` | 21c |
| 22 | `docs: v2 README with before and after numbers` | 21b, 21c and Kane's first deploy (which needs the DNS move in design §11.3) |

The dependencies are transitive. For example, 7 needs 2 through 6.

```
0 ─ 1 ─┬─ 2 ─────────────────┐
       └─ 3 ─ 4a ─ 4b ─┬─ 5 ─┴─ 6 ─┬─ 7 ─ 8 ─────────────────┐
                       │           │                          │
                       └─ 9a ──────┴─ 9b ─── 10 ─────────────┴─ 11 ─ 12 ─ 13 ─┬─ 13a ─ 13b ─┬─ 13c ─┬─ 14, 15, 16
                                                                              │             └─ 13d ─┘
                                                                              └─ 17 ─ 18 (also needs 13c and 13d) ─ 19 ─ 20
                                                                     18 ─ 21a ─ 21b ─ [Kane deploys] ─ 22
                                                               13b ─ 21c (alongside 21b) ─────────────── 22
                                                                     21c ─ 21d (22 does not wait for it)
```

**Changed in the revision of 2026-12-24:**

- PR 21c builds the Poke Life mark Kane chose (decisions 24 and 25, design §7.4.11): the mark in the header, the favicon and the lockup in `README.md`. A PR added later takes the number of the PR it lands after and the next free letter, as 13a to 13d took 13's in the revision of 2026-12-09; 21c lands after 21b and before 22. That makes 30 PRs.
- 22 now waits for 21c too, and keeps its lockup.
- PR 21d builds the share image Kane chose (decision 26, design §7.4.11): the picture a link preview shows, and the page head that names it. By the same rule it lands after 21c, the merged PR it follows, and takes 21c's number with the next free letter; 22 does not wait for it. That makes 31 PRs.

**Changed in the revision of 2026-12-09:**

- The visual design track, PRs 13a to 13d (design §7.4), lands after 13 and before 14, as Kane decided (decision 14). That makes 29 PRs.
- 14, 15, 16 and 18 now wait for 13c and 13d, so every admin and chat screen is built on the design system instead of being restyled later.
- The live bowls of PRs 10 and 11 gain shoyu: without a sauce the bowl rules (§5.3) keep "Add to cart" disabled. PR 11's figure becomes 525 kcal, the bowl its e2e spec already orders.

**Changed in the revision of 2026-11-29:**

- PR 4 is split into 4a and 4b, PR 9 into 9a and 9b, and PR 21 into 21a and 21b. That makes 25 PRs.
- PR 6 now depends on 5. The real-admin policy for catalog writes ships with the catalog routes in PR 6 (SF-F).
- PR 22 waits for Kane's first deploy.

**Can run in parallel:**

- 2 with 3, 4a and 4b.
- 9a with 5 and 6.
- 7 and 8 with 9b and 10.
- 13c with 13d.
- 17 with 13a to 13d (17 has no screen).
- 14, 15 and 16 once their inputs merge.
- 19 can be written while 14–18 are in review, but it merges last.
- 21a can be written alongside 19 and 20.
- 21c with 21b.
- 21d with 22 (21b has merged).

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
    - Add shoyu (the rules need a sauce before "Add to cart" is enabled): 705 kcal. Add the bowl to the cart and reload.
    - Pass when the bowl is still in the cart.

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
    - "Try the demo", build rice + salmon + edamame + shoyu (525 kcal; the rules need a sauce), and check out by simulated card with Pay.
    - Click "Open admin view". In the admin tab, the Placed list (or `GET /api/v1/admin/orders?status=PLACED` with that tab's token) must show the order with `totalKcal` 525 and the checkout total.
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

## PR 13a — `feat(web): design system: tokens, fonts and base components`

- **Depends on:** 13. PRs 13a to 13d are the visual design track (design §7.4); the reference is `docs/design/market-table/`.
- **May touch:** `apps/web/src/app/{theme.css,theme.test.ts,Shell.tsx,Header.tsx}`, `apps/web/src/shared/ui/**`, `apps/web/public/fonts/**`, `apps/web/index.html`, locale files.
- **Change:**
  - `theme.css`: the colour tokens of §7.4.2 (light in `@theme`, dark in the existing media block), the type, space, shape, shadow and motion tokens of §7.4.4 and §7.4.5, the `@font-face` rules, and base styles: body in Be Vietnam Pro on `canvas`, headings in Fraunces, the focus ring, and motion only under `prefers-reduced-motion: no-preference`.
  - `apps/web/public/fonts/`: the ten WOFF2 files named in the reference README (§2) and the two licence files `OFL-Fraunces.txt` and `OFL-BeVietnamPro.txt`. The coordinator supplies the files; the PR adds no font package and no download tooling. `index.html` preloads the Latin files of Fraunces and of Be Vietnam Pro 400. The icons and the bowl mark come from the reference's `drawings.svg`; 13a adds the bowl mark, which 13b reuses for a product without a photo, and draws the `bike` and `card` icons, which the file lacks, the same way (§7.4.6).
  - `apps/web/src/shared/ui/`: the buttons (`buttonClass` keeps its name and its `primary` and `quiet` variants, and gains `brand-quiet`, `danger-quiet` and `text`), card, panel, pills and badges, price, form field with its error state, choice card, and the icons, each as §7.4.6 describes. `Field` and `buttonClass` keep their exports, so no feature file changes.
  - The header and the shell in the new look (§7.4.6 Header, Cart pill, Language switch, Session). The header's "Sign in" becomes quiet (§7.4.1).
  - Every page keeps working and keeps its flows. Pages that 13c and 13d restyle look half-way until then. The stepper (13c) and the status timeline (13d) arrive with their first users.
  - The PR adds no package (§7.4.10). The font files do not count toward the 600 lines. The PR may still pass 600 (`theme.css` alone grows to about 240 lines, beside the components, icons, header and contrast test); its body says by how much and why.
- **Must not change:** any route; the header's `banner` landmark; the single `main` landmark in `Shell.tsx` (`<main id="main">`, which `e2e/orders.spec.ts:14` and `e2e/tracking.spec.ts:163` and `:186` read); the link names "Poke Life", "Build a bowl" and "Orders"; the cart link's name starting with "Cart", its `aria-live` and `aria-atomic`, and its `cart-count` test id; `current-user`; the "Language" group with `aria-pressed` and `lang` on each button; "Sign in" and "Sign out".
- **Visible result:** every page in Fraunces and Be Vietnam Pro on cream paper, with the new header, in light and dark.
- **Comparing with the reference** (13a to 13d): capture each named page full-page with Playwright's Chromium at 390 × 844 and 1440 × 900, with the colour scheme light and dark and the language English and Vietnamese. Use one browser context and one demo session for the whole run, switching width, scheme and language inside it: "Try the demo" allows 5 sandboxes an hour per address (`apps/api/src/modules/http/rate-limiter.ts:13`). Never commit a capture. Save the live log folder with them: `scripts/qa/save-log.sh` keeps each image's record (name, size and sha256), not the image (`docs/quality/README.md`), and the reviewer takes their own captures in their live run. Compare each with its reference in `docs/design/market-table/screenshots/`, and list every difference in the PR body as *content* (data, names, times, cart contents), *spec* (the build follows design §7.4 where the reference differs, as the reference README lists: the light `line-strong` colour, the replaced Teriyaki Chicken photo, the sides' own photos), *later* (a part a later design PR restyles) or *defect* (anything else that departs from design §7.4). A capture with no reference (dark or Vietnamese beyond the menu's first screen, and the pages without one) is checked against §7.4 itself. Pass when no difference is a defect.
- **Verification:**
  - Unit:
    - `theme.test.ts` reads `theme.css` and checks every pair of the §7.4.3 table, in light and in dark, against its minimum, and that each of the 19 colour tokens of §7.4.2 has a light and a dark value. Setting light `--color-muted` to `#8c7b6f` (3.74:1 on `canvas`) must make it fail.
    - The same test fails on any `url(` in `theme.css` whose argument, after an optional quote, starts with neither `/fonts/` nor `data:image/svg+xml,` (the icon masks of §7.4.6).
    - The existing header, route and feature tests pass with no change to their assertions. `Header.test.tsx` reads the cart count as `data-testid="cart-count">` (line 52, so that attribute stays last on its element) and the Orders link's text (line 74, so the link holds only its text).
  - E2E: no change to `e2e/`; every spec passes.
  - Live: `npm run db:reset`, then `npm run dev`.
    - Open `/` and `/build` signed out, and `/orders` after "Try the demo", at both widths, in both schemes and both languages.
    - Every font request goes to the web app's own origin under `/fonts/`. DevTools (`CSS.getPlatformFontsForNode`) reports Fraunces for the `h1` and Be Vietnam Pro for body text (its 500 and 600 files report their internal names, "Be Vietnam Pro Medium" and "Be Vietnam Pro SemiBold"), on the Vietnamese pages too, and no other family.
    - Compare the header with `menu-390.png`, `menu-1440.png` and `menu-390-dark-first-screen.png` as above.
    - Tab from the top of `/` through the header: each control shows the focus ring. At 390, each header control measures at least 44 × 44.
    - A cash order still goes through: build rice + salmon + edamame + shoyu (525 kcal), check out by cash on delivery, and the order page shows Placed.
    - Pass when all hold.

## PR 13b — `feat(catalog): product photos and ingredient drawings`

- **Depends on:** 13a.
- **May touch:**
  - `apps/web/public/images/products/**`;
  - `apps/api/prisma/seed/**` and `apps/api/prisma/seed.ts` (each product's `imageUrl` only);
  - `apps/web/src/shared/ui/ProductPhoto*`, `apps/web/src/shared/ui/IngredientDrawing*`;
  - `apps/web/src/app/theme.css` (the `--color-food-*` tokens) and `apps/web/src/app/Shell.tsx` (the footer);
  - `apps/web/src/features/menu/ProductCard.tsx` and `apps/web/src/features/bowl-builder/BowlBuilderPage.tsx` (placing the photo and the drawing only);
  - locale files, and `README.md` (a "Credits" section).
- **Change:**
  - The forty WebP files of design §7.4.7 (ten photos at 192, 384, 768 and 1024 px). The coordinator supplies them, made from the ten AI-generated originals; the PR adds no image tooling and no package.
  - The seed sets each of the ten products' `imageUrl` to `/images/products/<slug>-1024.webp`. No other seed value changes.
  - `ProductPhoto`: the circle crop with the photo's bowl ratio, `srcset` and `sizes`, `width`, `height`, `decoding` and loading, the alt text in English and Vietnamese, and the fallbacks for another URL and for none (§7.4.7).
  - `IngredientDrawing`: the twenty drawings of §7.4.8 keyed by slug, taken from the reference's `drawings.svg`, the fallback drawing, and the food tokens in `theme.css`.
  - The photo on each menu card and the drawing on each builder ingredient. Laying out those pages is 13c's.
  - The footer with the credits line in both languages, and a "Credits" section in `README.md`: the dish photos are AI-generated.
  - The images do not count toward the 600 lines. If the twenty drawings take the PR past 600, the PR body says so.
- **Must not change:** the product card's `product-card` test id, `data-slug`, `data-available`, `data-field` and `data-action="add-to-cart"` attributes and its accessible name "Add to cart: {name}" (`cart.addNamed`); the single `main` landmark in `Shell.tsx`, which the footer goes after; the builder's test ids, `data-field`s, `data-action`s and labels; any seed id, price, kcal or recipe (the figures PRs 6 to 12 test).
- **Visible result:** every product shows its own photo, and every ingredient its drawing.
- **Verification:**
  - Unit:
    - For each of the ten photos, the four files exist in `apps/web/public/images/products/`, and none is over 200,000 bytes (§7.4.7).
    - `ProductPhoto` with a seeded URL lists the four widths in `srcset`, sets `sizes` from the circle's diameter and the photo's ratio, and sets `--bowl`. With an `https` URL it renders that one source with a ratio of 1; with none, the empty circle with `alt=""`.
    - The alt text is "Classic Salmon poke bowl, from above" in English and "Bát Cá hồi truyền thống, nhìn từ trên xuống" in Vietnamese, "Miso soup, from above" for a side, and `alt=""` where the caller marks the photo decorative.
    - `IngredientDrawing` renders a drawing for each of the twenty seed slugs, with `aria-hidden`, and the fallback for an unknown slug.
    - The seed's integration test: every product has an `imageUrl` of the form above.
  - E2E: no change to `e2e/`; every spec passes.
  - Live: `npm run db:reset`, then `npm run dev`.
    - `GET /api/v1/products` lists ten products, each with its own `imageUrl` of the form above.
    - Open `/` and `/build` at both widths, in both schemes and both languages. Every menu card shows its own dish in a circle with no grey table inside it and no rim cut off; every builder ingredient shows its drawing.
    - The network log of `/` at 1440 shows only `.webp` photo requests, one width per photo (the one `srcset` picks for its `sizes`), and no `.png`.
    - The accessibility tree gives each card photo its alt text in the page's language.
    - The footer reads "Dish photos are AI-generated." in English and "Ảnh món ăn được tạo bằng AI." in Vietnamese, and `README.md` says it under "Credits".
    - Compare `/` with `menu-390.png` and `menu-1440.png` as in 13a. The side cards now show their own photos and no placeholder caption: a *content* difference.
    - Pass when all hold.

## PR 13c — `feat(web): restyle the menu, the bowl builder and the cart`

- **Depends on:** 13b. It can be built alongside 13d.
- **May touch:** `apps/web/src/features/{menu,demo,bowl-builder,cart}/**`, `apps/web/src/shared/ui/Stepper*`, `apps/web/src/app/Header.tsx` and its test, `e2e/header.spec.ts`, locale files.
- **Change:**
  - Menu (`/`) as in the reference: the hero with Classic Salmon's photo and the mango shape, the demo entry panel ("Try the demo" solid without a session, "Open admin view" quiet once one runs, §7.4.1), the build-your-own banner with ingredient drawings and its brand-quiet "Build a bowl", the bowl cards with their photos overlapping the card tops, and the side cards.
  - Builder (`/build`): the "Start from a signature bowl" buttons with 28 px photos; numbered steps; ingredient cards in their default, selected, maxed and unavailable states, with diet tags and the "Max" pill; the summary as a sticky card from 1024 px and as a bottom bar on phones, with `scroll-padding-bottom`.
  - The stepper moves from `features/bowl-builder/controls.tsx` to `shared/ui/Stepper.tsx` in the §7.4.6 look, with its `data-action`s and labels unchanged, and the cart uses it too.
  - Cart (`/cart`): each line with a 48 px photo (a product) or the bowl's drawings (a custom bowl), the stepper, Remove, the totals, and "Checkout" as the page's main action.
  - The header's session block as design §7.4.6 now has it (decision 19): signed in, the name alone on one line, cut with an ellipsis when it does not fit, "Signed in as" kept in the accessible text only, and no email. To hold one row from 1200 px, the session block stops wrapping at that width, the name drops its fixed `basis-40`, and a maximum width lets `truncate` cut the name before the whole block wraps. The review of #58 measured about 5.5rem available for the name in Vietnamese at 1200 px; this PR measures and sets the cap. If it is too tight, free width elsewhere in the header and say where in the PR body.
  - Built from 13a's components and 13b's photo and drawings, and no package.
- **Size:** it may pass the 600-line target: it restyles about 850 lines of pages. Its body says by how much and why.
- **Must not change:** the routes `/`, `/build` and `/cart` and their flows; every `data-testid`, `data-field`, `data-action`, `data-slug`, `data-available`, `data-category` and `data-violation` on these pages, among them `product-card`, `demo-panel`, `bowl-summary`, `add-to-cart`, `add`, `start-from`, `decrement`, `increment` and `remove` (`MenuPage.test.tsx:117`, `BowlBuilderPage.test.tsx:49` and `:50`); the `status` and `alert` roles the tests query; the names the tests query, among them "Try the demo", "Open admin view", "Build a bowl", "Add to cart" (exact), "Checkout" (exact) and "Add to cart: {name}"; the English and Vietnamese strings; the markup listed under Verification; in the header, everything plan PR 13a's list protects: the `banner` landmark; the link names "Poke Life", "Build a bowl" and "Orders"; the cart link's name starting with "Cart", its `aria-live`, `aria-atomic` and `cart-count`; `current-user`; the "Language" group with `aria-pressed` and `lang` on each button; and "Sign in" and "Sign out". `Header.test.tsx` keeps every existing assertion unchanged; 13c only adds cases. No test on `main` reads the email or "Signed in as" from `current-user`: `e2e/fixtures.ts:221` reads the name "Demo admin" and `e2e/header.spec.ts:55` its visibility, and both stay as they are.
- **Visible result:** the menu, the builder and the cart look like the reference.
- **Verification:**
  - Unit: the existing menu, demo, builder and cart tests pass with no change to their assertions. They read the markup design §7.4.6 protects; on these pages (line numbers at `fb72dab`):
    - text-only buttons and links: `DemoPanel.test.tsx:36`, `ProductCard.test.tsx:51`, `CartPage.test.tsx:247`;
    - first-text readers of `data-field`, `data-testid`, `data-violation` and `role`: `ProductCard.test.tsx:29`, `CartPage.test.tsx:59` and `:73`, `BowlBuilderPage.test.tsx:45`, `:50` and `:59`, `DemoPanel.test.tsx:129`, `MenuPage.test.tsx:85` and `:86`; bare `<li>` items: `CartPage.test.tsx:67`, `BowlBuilderPage.test.tsx:57`;
    - pinned classes and nesting: `class="text-muted"` right after the role on the cart's and builder's status and error lines (`CartPage.test.tsx:237` and `:256`, `BowlBuilderPage.test.tsx:203`); the menu's `<h2>` directly followed by its `<ul>` (`MenuPage.test.tsx:79`); `data-available` directly after `data-slug` on a product card (`MenuPage.test.tsx:117`); each builder `data-category` element before its `<ul>` (`BowlBuilderPage.test.tsx:49`); the subtotal's `</span></p>` directly followed by the Checkout link, and `data-testid="cart-subtotal"` last on its element (`CartPage.test.tsx:73` and `:247`); an unavailable ingredient's Add present and disabled (`BowlBuilderPage.test.tsx:132`).
  - The stepper disables − at 1 and + at its maximum, and the builder shows "Max 3" at Cucumber's maximum.
  - E2E: no change to `e2e/` other than `e2e/header.spec.ts`; every spec passes. The header case closes S1 of [the review that passed 13a](https://github.com/KaneNguyen03/poke-life/pull/56#pullrequestreview-6292449128): it also measures the slot badge and the signed-in name with the controls, runs in English as well as Vietnamese, and has one enlarged-text cell (for example 390 px with the root font size at 200 %). Each of that review's mutants turns it red: M38 (the English cart breakpoint `@max-[17.75rem]` lowered to `@max-[10rem]`), M39 (the Vietnamese cart rule removed) and M40 (the nav's `flex-wrap` removed).
  - Live: `npm run db:reset`, then `npm run dev`, signed out.
    - In `/build`, make the reference bowl: brown rice, salmon 2, edamame, avocado, cucumber 3, spicy mayo and crispy onion. The summary must show 924 kcal and 186,000 ₫, and Cucumber's + must be disabled with "Max 3". Add it to the cart, then add Classic Salmon from the menu.
    - Capture `/`, `/build` (with the bowl in progress) and `/cart` at both widths, in both schemes and both languages, and compare with `menu-*`, `builder-*` and the contact sheet as in 13a. The cart has no reference: check it against §7.4.6.
    - Tab through `/build` at 390: no focused control is hidden under the bottom bar. Every control on the three pages measures at least 44 × 44 at 390.
    - Each screen state has the main action design §7.4.1 names for it and no other solid `brand` button or link (the pressed language button is not counted): "Try the demo" on the menu without a session, "Add to cart" in the builder, "Checkout" in the cart.
    - With reduced motion emulated, a card and a button have a computed `transition-duration` of `0s`.
    - Signed in, at 1200 and 1440 px, in English and Vietnamese, with a short name ("Demo guest") and then a name longer than the cap (such as "Nguyễn Thị Minh Khai"): every header control sits in one row, and none overlaps another. The long name is cut with an ellipsis, not wrapped.
    - Pass when all hold.

## PR 13d — `feat(web): restyle checkout, payment, orders, tracking and sign-in`

- **Depends on:** 13b. It can be built alongside 13c.
- **May touch:** `apps/web/src/features/{checkout,orders,auth}/**`, `apps/web/src/shared/ui/StatusTimeline*`, locale files.
- **Change:**
  - Order detail (`/orders/:id`) as in the reference: the title with its status badge, "Cancel order" as danger-quiet, the status timeline of §7.4.6 with the highlight for the event that just arrived, the items (without photos, as in the reference) and the totals, and the details panel.
  - Orders list (`/orders`): one card per order with its number, date, status badge and total.
  - Checkout (`/checkout`): the form fields and the payment-method choice cards of §7.4.6, the `CART_STALE` confirmation as a `highlight` panel, the totals, and "Place order" as the main action.
  - Pay (`/pay/:orderId`) with "Pay" as the main action and "Decline" as a quiet button, and order placed (`/order-placed/:orderId`).
  - Sign-in (`/login`, `/admin/login`) and register (`/register`): one card, the fields and one main action.
  - The main actions of §7.4.1 on these pages: the sign-in form's "Sign in" quiet where "Try the demo" shows beside it (signed out on `/checkout`, `/orders` and `/orders/:id`), each "Pay now" on `/orders` quiet, "Yes, cancel it" danger-quiet.
  - `StatusTimeline` in `shared/ui`. Built from 13a's components and 13b's photo, and no package.
- **Size:** it may pass the 600-line target: it restyles about 1,430 lines of pages and adds the timeline. Its body says by how much and why.
- **Must not change:** the routes and the flows (checkout, the `CART_STALE` confirmation, pay or decline, cancel and its confirmation, live tracking); every `data-testid`, `data-field`, `data-action`, `data-status`, `data-order-id` and `data-state` on these pages, among them `checkout-form`, `checkout-total`, `cart-stale`, `order-error`, `pay`, `pay-amount`, `order-placed`, `orders`, `orders-empty`, `order`, `cancel-notice`, `status`, `total`, `new-total`, `number`, `event-status`, `place-order`, `cancel` and `confirm-cancel` (`e2e/fixtures.ts:202`, `e2e/orders.spec.ts:43` to `:49`, `e2e/ordering.spec.ts:146`); the labels and names the tests query: "Name", "Phone", "Delivery address", "Note for the restaurant (optional)", "Cash on delivery", "Card (simulated)", "Place order", "Confirm and place order", "Pay", "Decline", "Cancel order", "Yes, cancel it", "Keep it" (`OrderPage.test.tsx:127`), "See this order", "Try again" and "Sign out", and "Try the demo" and "Open admin view", which the e2e clicks on `/checkout` and `/order-placed/:orderId` (`e2e/ordering.spec.ts:132`, `e2e/fixtures.ts:217`); the English strings the e2e asserts on these pages: "Placing your order…" and "Something went wrong. Try again." (`e2e/ordering.spec.ts:294`, `:199`), "The card was declined, and the order is cancelled." (`e2e/ordering.spec.ts:147`), "Loading your orders…", "You have no orders yet." and "Loading your order…" (`e2e/orders.spec.ts:125`, `:128`, `:136`), "We cannot find this order." (`e2e/orders.spec.ts:139`, `e2e/tracking.spec.ts:113`), "Cancelling…" (`e2e/orders.spec.ts:61`, `e2e/tracking.spec.ts:160`), "This order can no longer be cancelled." (`e2e/orders.spec.ts:176`), "We could not confirm that the order was cancelled. Try again." (`e2e/tracking.spec.ts:152`), and the status words "Placed", "Preparing" and "Cancelled" (`e2e/tracking.spec.ts:53`, `:67`, `e2e/orders.spec.ts:73`); the `status` and `alert` roles; the markup listed under Verification.
- **Visible result:** ordering, paying and tracking look like the reference.
- **Verification:**
  - Unit: the existing checkout, orders and auth tests pass with no change to their assertions. They read the markup design §7.4.6 protects; on these pages (line numbers at `fb72dab`):
    - text-only buttons, links and headings: `CheckoutPage.test.tsx:90` and `:96`, `OrdersPage.test.tsx:169`, `PayPage.test.tsx:46` and `:48`, `OrderPage.test.tsx:87`, `:188` and `:232`, `OrderPlacedPage.test.tsx:33` and `:56`;
    - first-text readers of `data-field`, `data-testid` and `role`: `CheckoutPage.test.tsx:88`, `PayPage.test.tsx:73` and `:163`, `OrderPage.test.tsx:83`, `:85` and `:91`, `OrderPlacedPage.test.tsx:21` and `:95`, `OrdersPage.test.tsx:120` and `:154`; `<dd>` values: `CheckoutPage.test.tsx:131`;
    - pinned nesting: each `/orders` row lists every `<a>`, `<time>` and `<span>` inside it (`OrdersPage.test.tsx:43`), so a row gains none, and its status badge's icon is CSS; the cart-problem text directly followed by its `/cart` link (`CheckoutPage.test.tsx:204`).
  - The timeline marks the event that just arrived and moves the mark on the next update. The status badge shows its word and icon for each of the six statuses.
  - E2E: no change to `e2e/`; `ordering.spec.ts`, `orders.spec.ts` and `tracking.spec.ts` pass.
  - Live: `npm run db:reset`, then `npm run dev`.
    - "Try the demo", then order Classic Salmon, the bowl of 13c (924 kcal) and two Miso soups, cash on delivery. The order page must show 410,000 ₫ with 15,000 ₫ delivery, and Placed.
    - "Open admin view", and move the order to Preparing with the API call. Within 2 s the customer tab shows Preparing on `highlight`, which holds for 1 s and then fades over 2 s; with reduced motion emulated it stays. "Cancel order" is gone.
    - Place a second order by simulated card, capture the pay page, then decline.
    - Capture `/checkout` (with a cart), `/pay/:orderId`, `/order-placed/:orderId`, `/orders`, `/orders/:id` (before and after the update), `/login` and `/register` at both widths, in both schemes and both languages. Compare `/orders/:id` with `order-390.png` and `order-1440.png` as in 13a; check the others against §7.4.6.
    - Every control on these pages measures at least 44 × 44 at 390, and Tab shows the focus ring on each.
    - Each screen state has the main action design §7.4.1 names for it and no other solid `brand` button or link (the pressed language button is not counted). Signed out, `/checkout`, `/orders` and `/orders/:id` show "Try the demo" solid and the sign-in form's "Sign in" quiet.
    - Pass when all hold.

## PR 14 — `feat(admin): orders board`

- **Depends on:** 13c and 13d (the design track), and so on 13.
- **Design:** it builds its screens from the design system of design §7.4: the tokens and fonts in `theme.css`, the components in `apps/web/src/shared/ui/`, the product photos and ingredient drawings. It adds no package.
- **May touch:** `apps/web/src/features/admin/orders/**`, `apps/web/src/shared/ui/classes.ts` (the status badge's wrap option), admin routes, locale files, `e2e/**`.
- **Change:**
  - `/admin/orders`: status columns, live arrivals, buttons for legal next statuses only, and a reason dialog for cancelling from Out for delivery (§7.3).
  - The board's status badges meet the long words 13d's did. `statusBadgeClass` (`apps/web/src/shared/ui/classes.ts`) keeps `whitespace-nowrap`, so 13d made two badges wrap with the repository's only important modifiers, `whitespace-normal!` (`apps/web/src/features/orders/OrdersPage.tsx:89`, `apps/web/src/features/orders/OrderPage.tsx:128`). 14 gives `statusBadgeClass` a wrap option, uses it on the board and in those two places, and removes both `!` ([#66 N2](https://github.com/KaneNguyen03/poke-life/pull/66#pullrequestreview-6402587512)).
  - **The order page announces its updates.** On `main` no live region on `/orders/:id` announces a status change (WCAG 4.1.3), the update this PR's live scenario makes. 14 adds a polite live region there (`aria-live="polite"`, not another `status` role, which the tests query by role). When an update changes the order's status after the first load, the region holds the new status's word, and it is empty on the first load ([#66 N1](https://github.com/KaneNguyen03/poke-life/pull/66#pullrequestreview-6402587512), measured again in [the re-review](https://github.com/KaneNguyen03/poke-life/pull/66#pullrequestreview-6408030507)).
  - **One h1 in every state of the order pages.** On `main`, `OrderPending` (`apps/web/src/features/orders/OrderPlacedPage.tsx:43-53`) renders no h1, and `/orders/:id` has none during the session check (`apps/web/src/features/orders/OrderPage.tsx:296-301`). 14 gives each of these states one h1, from an existing string where one fits ([#66 N6](https://github.com/KaneNguyen03/poke-life/pull/66#pullrequestreview-6402587512), [re-review N3](https://github.com/KaneNguyen03/poke-life/pull/66#pullrequestreview-6408030507)). `OrderPending` renders the loading and error states of `/orders/:id`, `/order-placed/:orderId` and `/pay/:orderId` (`apps/web/src/features/checkout/PayPage.tsx:146`), so its h1 must suit all three pages. Its error branch shows any error, not only "not found". Where no existing string fits, 14 adds the strings it needs, in English and Vietnamese, and its body names them.
  - **The admin navigation.** `apps/web/src/features/admin/layout/AdminLayout.tsx` has none: an admin reaches a page by its address, and the admin home also by the header's logo. Whichever of 14, 15 and 16 merges first creates it there, with an entry for each admin page that exists then (for 14, the admin home and the orders board); the other two, and 18, add their own entry.
  - These changes are outside 14's paths. Its body names them under `## Scope`: `apps/web/src/features/admin/layout/AdminLayout.tsx`, `apps/web/src/features/orders/OrdersPage.tsx`, `apps/web/src/features/orders/OrderPage.tsx` and `apps/web/src/features/orders/OrderPlacedPage.tsx` (a test beside a named file counts). It also names `apps/web/src/features/orders/SignInFirst.test.tsx`, the one test that renders `OrderPage` with a session mock (`:34-43`), and `apps/web/src/features/checkout/PayPage.test.tsx`, for `/pay`'s h1.
- **Visible result:** the kitchen board.
- **Verification:**
  - Unit: a `PLACED` card shows exactly "Start preparing" and "Cancel". An `OUT_FOR_DELIVERY` cancel needs a reason. `statusBadgeClass` with the wrap option holds `whitespace-normal` and not `whitespace-nowrap`, and without it keeps `whitespace-nowrap` (a new `classes.test.ts` beside it).
  - Unit: the badges of `/orders` and `/orders/:id` use the wrap option, and no class on either ends in `!`. The admin navigation links to `/admin` and `/admin/orders`.
  - Unit: an order rendered again with a later status puts that status's word in the live region, in English and Vietnamese; the first render leaves the region empty. `/orders/:id` while loading, on an error (not found and another) and during the session check, and `/order-placed/:orderId` and `/pay/:orderId` while loading and on an error, each render exactly one h1.
  - Live: `npm run db:reset`.
    - Start a demo, "Open admin view", and put the two tabs side by side.
    - Place an order in the customer tab. It must appear in the admin tab's Placed column without a reload. In the customer tab, open the order's page (`/orders/:id`).
    - Click Preparing → Out for delivery → Delivered. The customer tab must show each step, and its accessibility tree shows the live region holding each new status's word.
    - Place a second order and move it to Out for delivery, then capture the board and that order's `/orders/:id` at 390 px in Vietnamese and in English. Every status badge wraps inside its card, and nothing scrolls sideways.
    - Pass when all hold, and the final card has no buttons.

## PR 15 — `feat(admin): catalog management`

- **Depends on:** 13c and 13d (the design track), and so on 9b.
- **Design:** it builds its screens from the design system of design §7.4: the tokens and fonts in `theme.css`, the components in `apps/web/src/shared/ui/`, the product photos and ingredient drawings. It adds no package.
- **May touch:** `apps/web/src/features/admin/catalog/**`, admin routes, locale files.
- **Change:**
  - The ingredient table (create, edit, availability, archive) and the product list with a recipe editor showing computed kcal. Read-only with a banner for sandbox admins.
  - **The product actions** are one screen action for each product write the API offers (design §7.3, `packages/contracts/src/catalog.ts`), except the photo address: create a product (`POST /admin/products`: kind, slug, both names and descriptions, price, availability, and a side's kcal or a bowl's recipe); edit its slug, names, descriptions, price, availability and, for a side, its kcal (`PATCH /admin/products/:id`; a bowl's kcal comes from its recipe); replace a bowl's recipe (`PATCH /admin/products/:id/recipe`), in the recipe editor; and archive it (`POST /admin/products/:id/archive`).
  - **The menu's hero stays a fixed picture.** It renders before the menu loads, from a constant (`HERO_BOWL`, `apps/web/src/features/menu/MenuPage.tsx:31`): the shipped `classic-salmon` photo and the names "Classic Salmon" and "Cá hồi truyền thống". When an admin renames that product, changes its photo, makes it unavailable or archives it, the hero keeps the shipped photo and does not follow the catalog. So that its alt text stays true, 15 changes the constant's two names to "Salmon" and "cá hồi" (a common noun in Vietnamese, so lower case): the alt then reads "Salmon poke bowl, from above" (vi "Bát cá hồi, nhìn từ trên xuống"), which describes the photo, not a product (design §7.4.7). Its body names `apps/web/src/features/menu/MenuPage.tsx` and `apps/web/src/features/menu/MenuPage.test.tsx` (`heroAlt`, `:162`) under `## Scope`, with `apps/web/src/features/admin/layout/AdminLayout.tsx` for the catalog's entry in the admin navigation (plan PR 14: whichever of 14, 15 and 16 merges first creates it) ([#61 N2](https://github.com/KaneNguyen03/poke-life/pull/61#pullrequestreview-6382257285)).
  - **Photo addresses.** Today a customer's browser requests photos only from the web's own origin: every seeded `imageUrl` is `/images/products/<photo>-1024.webp`, and the menu, `/build` (every signature bowl at once) and `/cart` (one per product line) request those files. The write contract (`packages/contracts/src/catalog.ts:24`) accepts an `http(s)` URL on any host from a real admin's API call. With such a URL, the browser would contact that host, and from `/cart` the request would show which product is in the cart. 15 adds no field that sets `imageUrl`, and an edit never sends it (design §7.4.7), so every photo stays on the web's own origin, which is what 21a's `img-src` allows. A photo from another host waits until Kane names that host (design §13, "Still open"); 21a's `img-src` must then list it ([#61 N4](https://github.com/KaneNguyen03/poke-life/pull/61#pullrequestreview-6382257285), [CodeRabbit on #61](https://github.com/KaneNguyen03/poke-life/pull/61#issuecomment-7643748290)).
- **Visible result:** a real admin edits the menu in the browser.
- **Verification:**
  - Unit: forms match the contracts. The recipe editor's kcal equals `quoteBowl`. Save controls are hidden for sandbox admins. No request a form of 15 sends holds an `imageUrl` key. The admin navigation links to the catalog. The menu's hero alt is "Salmon poke bowl, from above" in English and "Bát cá hồi, nhìn từ trên xuống" in Vietnamese.
  - Live: `npm run db:reset`.
    - As `admin@dev.poke` at `/admin/login`, mark edamame unavailable. After a reload, `/build` must still list edamame, marked "Unavailable" with its "Add" disabled (design §7.4.6), and a curl order containing edamame must return 409 `INGREDIENT_UNAVAILABLE` ([#71 N1](https://github.com/KaneNguyen03/poke-life/pull/71#pullrequestreview-6424012920)).
    - A sandbox admin's tab must show the catalog read-only.
    - Pass when both hold.

## PR 16 — `feat(admin): statistics`

- **Depends on:** 13c and 13d (the design track), and so on 7 and 9b.
- **Design:** it builds its screens from the design system of design §7.4: the tokens and fonts in `theme.css`, the components in `apps/web/src/shared/ui/`, the product photos and ingredient drawings. It adds no package.
- **May touch:** `apps/api/src/modules/stats/**`, `packages/contracts/src/stats.ts`, `apps/web/src/features/admin/stats/**`, `apps/api/test/**`, the seed (60 days of fictional orders in the seed sandbox), `evals/planted/cases/p72-lint-module-edge-stats/{case.json,defect.patch}`.
- **Change:**
  - `GET /admin/stats?from&to` with the §7.3 metrics: one SQL query per metric, `Asia/Ho_Chi_Minh` day buckets, and `scopeFor`.
  - The dashboard page, a child route of `admin` in `apps/web/src/app/routes.tsx`, with its entry in the admin navigation in `apps/web/src/features/admin/layout/AdminLayout.tsx` (plan PR 14: whichever of 14, 15 and 16 merges first creates it), and the strings of both in `apps/web/src/shared/i18n/locales/en.json` and `apps/web/src/shared/i18n/locales/vi.json`. The four files are outside 16's paths: its body names them under `## Scope`.
  - Seed orders dated relative to the time the seed runs.
  - **The planted lint case for `stats`**, a new folder under `apps/api/src/modules/`: 16 adds `p72-lint-module-edge-stats` (an id is `p<PR>-<name>`, `<PR>` being the PR whose review asked for the case, here [#72 S1](https://github.com/KaneNguyen03/poke-life/pull/72#pullrequestreview-6424021515)), of tier `pr` and job `lint`, whose `defect.patch` adds an import under the folder that `poke/module-boundaries` refuses and whose `catches` needs the folder's own line, `Module "stats" may not import module "<m>"` with another folder of `apps/api/src/modules/` as `<m>`, and accepts no other folder's line instead (the check in `evals/planted/run.test.mjs`; `evals/planted/README.md`, "Every module folder has a lint case"), and it is `CAUGHT` in 16's own planted run.
- **Visible result:** a dashboard with 60 days of history.
- **Verification:**
  - Unit:
    - Revenue counts only DELIVERED orders and matches a hand-computed total.
    - An order at 23:30 UTC falls on the next local day.
    - Sandbox 1's admin does not see sandbox 2's revenue.
    - A seed run with the clock 40 days ahead still fills the last 30 days.
    - The admin navigation links to the dashboard.
  - Planted: `node evals/planted/run.test.mjs` passes, its module-folder check included (job `planted-runner-selftest`), and `node evals/planted/run.mjs --only p72-lint-module-edge-stats` reports the case `CAUGHT` (job `planted-defects`, where a case new in the PR runs with its own definition).
  - Live: `npm run db:reset`.
    - Start a demo, open the admin view, and note today's revenue.
    - Deliver one cash order of 150,000 ₫ from the customer tab, then reload the dashboard.
    - Pass when today's revenue rose by exactly 150,000 ₫ and "Delivered" rose by 1.

## PR 17 — `feat(chat): chat API and socket events`

- **Depends on:** 13 (and so on 5).
- **Design:** it adds no screen. PR 18 builds the chat screens from the design system of design §7.4.
- **May touch:** `apps/api/src/modules/chat/**`, `apps/api/src/modules/realtime/**` (chat events), the Prisma schema and a new migration (`ChatThread`, `ChatMessage` with its CHECK; the sender FK is **Cascade**, §5.2), `packages/contracts/src/chat.ts`, `apps/api/test/**`, `evals/planted/cases/p72-lint-module-edge-chat/{case.json,defect.patch}`.
- **Change:**
  - Threads and messages, `GET /chat/thread(/messages)`, the admin thread endpoints through `scopeFor`, `chat.send` with ack, validation and rate limit, and read markers.
  - **The migration's comment lines.** It keeps every header Prisma writes (`-- CreateTable` and the like) and, if Prisma writes one, its `/* Warnings: … */` block, both unedited. The hand-written `CHECK` block after them has no comment line. The init migration's `-- Row rules Prisma cannot express …` (`20261129114534_init/migration.sql:250`) is a hand-written comment, which `AGENTS.md` ("Rules") and CodeRabbit flag, not a header to copy ([#62 N11](https://github.com/KaneNguyen03/poke-life/pull/62#pullrequestreview-6385853248)).
  - **The models** `ChatThread` and `ChatMessage` are copied from `docs/v2-schema.prisma` (design §5.2) without its `//` comments (`:286`, `:305`, `:314`). Copied, they would be new comments in `apps/api/prisma/schema.prisma`. The `CHECK` that `:305` describes goes into the migration's hand-written block.
  - **The planted lint case for `chat`**, a new folder under `apps/api/src/modules/`: 17 adds `p72-lint-module-edge-chat`, of tier `pr` and job `lint`, whose `defect.patch` adds an import under the folder that `poke/module-boundaries` refuses and whose `catches` needs the folder's own line, `Module "chat" may not import module "<m>"` with another folder of `apps/api/src/modules/` as `<m>`, and accepts no other folder's line instead (the check in `evals/planted/run.test.mjs`; the id as in plan PR 16), and it is `CAUGHT` in 17's own planted run.
- **Visible result:** a chat round trip with socket clients.
- **Verification:**
  - Unit:
    - A spoofed `senderId` is ignored.
    - Customer B cannot read A's thread over HTTP (404) or over the socket, and sandbox 2's admin cannot see sandbox 1's threads.
    - The 6th message in 10 s is rejected.
    - **Cleanup of a sandbox whose customer, guest admin and the real admin have all sent messages succeeds and leaves no rows behind.** This is the regression test for the NoAction failure found in PR #11.
  - Planted: `node evals/planted/run.test.mjs` passes, its module-folder check included (job `planted-runner-selftest`), and `node evals/planted/run.mjs --only p72-lint-module-edge-chat` reports the case `CAUGHT` (job `planted-defects`, where a case new in the PR runs with its own definition).
  - Live: `npm run db:reset`.
    - Start a demo and its admin session. With two small Node socket clients, the customer sends "Is the salmon fresh today?".
    - The admin's `GET /admin/chat/threads` must list the thread as unread, and the admin client must receive the message within 2 s.
    - The admin's reply must reach the customer client.
    - Set the sandbox's `expires_at` to 20 minutes ago and run cleanup.
    - Pass when its thread and messages are gone.

## PR 18 — `feat(chat): customer drawer and admin inbox`

- **Depends on:** 17, 13c and 13d (the design track).
- **Design:** it builds its screens from the design system of design §7.4: the tokens and fonts in `theme.css`, the components in `apps/web/src/shared/ui/`, the product photos and ingredient drawings. It adds no package.
- **May touch:** `apps/web/src/features/chat/**`, `apps/web/src/features/admin/chat/**`, locale files, `e2e/**`.
- **Change:**
  - The chat drawer for customers, and the admin inbox with unread markers (§7.2 step 7, §7.3).
  - **Where they mount.** The drawer is on every page for a signed-in customer (§7.2 step 7), so it mounts in `apps/web/src/app/Shell.tsx`, beside the single `main` landmark and not inside it. The drawer does not show on `/admin/login` or on any page under `/admin`, where the inbox is, even though a demo's admin tab holds the customer's session too. The inbox is a child route of `admin` in `apps/web/src/app/routes.tsx`, loaded lazily as the admin pages are, with its entry in the admin navigation in `apps/web/src/features/admin/layout/AdminLayout.tsx` (plan PR 14). The three files are outside 18's paths: its body names them under `## Scope` (a test beside a named file counts).
- **Visible result:** two-way chat in the browser.
- **Verification:**
  - Unit: a sent message shows as pending until acknowledged. The unread badge clears when the thread opens. The admin navigation links to the inbox, and the customer's drawer does not render on `/admin/login` or on any page under `/admin`.
  - Live: `npm run db:reset`.
    - Start a demo, "Open admin view", and put the tabs side by side.
    - The customer sends "Is the salmon fresh today?". It must appear in the admin tab's inbox within 2 s, marked unread.
    - The reply must appear in the drawer within 2 s.
    - Pass when both messages remain after both tabs reload.

## PR 19 — `feat(ai): bowl suggestions API`

- **Depends on:** 6. It merges after 18, because AI is the last phase. Ask open question 1 (key and cap) before it starts. The PR needs no key.
- **May touch:** `apps/api/src/modules/ai/**`, `packages/domain/src/{solver,repair}.ts`, `packages/contracts/src/ai.ts`, the Prisma schema and a new migration (`AiUsage`, `AiSuggestionCache`), `apps/api/test/**`, `.env.example`, `evals/planted/cases/p72-lint-module-edge-ai/{case.json,defect.patch}`.
- **Change:**
  - `POST /ai/bowl-suggestions` with the `AiClient` interface.
  - The Anthropic client: `claude-opus-5-5`, effort low, `max_tokens` 3,000, structured output with enum ids, and `fallbacks: "default"` on the beta endpoint with `server-side-fallback-2026-07-01`.
  - Pricing from the model that served the call.
  - Validation, repair and the solver fallback.
  - Rate limits, counted before the cache.
  - The monthly cap with a $0.16 reservation per call.
  - The cache, and fallback-only mode with no key (§9).
  - **The planted lint case for `ai`**, a new folder under `apps/api/src/modules/`: 19 adds `p72-lint-module-edge-ai`, of tier `pr` and job `lint`, whose `defect.patch` adds an import under the folder that `poke/module-boundaries` refuses and whose `catches` needs the folder's own line, `Module "ai" may not import module "<m>"` with another folder of `apps/api/src/modules/` as `<m>`, and accepts no other folder's line instead (the check in `evals/planted/run.test.mjs`; the id as in plan PR 16), and it is `CAUGHT` in 19's own planted run.
- **Visible result:** suggestions come back even with no key.
- **Verification:**
  - Unit (CI, no network):
    - Fixtures: good, off-target, rule-breaking, refusal, `max_tokens`, timeout, malformed, and fallback-served.
    - Each suggestion's kcal equals `quoteBowl`, and every id is a candidate.
    - A solver property test over 1,000 cases.
    - With the cap reached, the response is `source: "fallback"` and the client is never called.
    - A fallback-served fixture is priced at $5/$25.
    - A snapshot of the prompt and the schema.
  - Planted: `node evals/planted/run.test.mjs` passes, its module-folder check included (job `planted-runner-selftest`), and `node evals/planted/run.mjs --only p72-lint-module-edge-ai` reports the case `CAUGHT` (job `planted-defects`, where a case new in the PR runs with its own definition).
  - Live:
    - `npm run db:reset`, start a demo, and with no key POST `{targetKcal: 600, diet: ["no-seafood"], locale: "en"}`. The response must be `source: "fallback"`, with 1–3 bowls of 560–640 kcal and nothing tagged `seafood`.
    - The 4th request in a minute must return 429.
    - Kane runs `npm run ai:smoke` with his key. The same request must return `source: "model"` under the same conditions, and its `AiUsage` cost must be ≤ $0.16 and equal its tokens × the served model's price. This run also confirms that structured outputs and fallbacks work together.

## PR 20 — `feat(web): AI suggestions in the builder`

- **Depends on:** 10, 19. If the site is live, design §11.3's "Release order" rule applies: PR 19's API must be deployed before this PR merges.
- **Design:** it builds its screens from the design system of design §7.4: the tokens and fonts in `theme.css`, the components in `apps/web/src/shared/ui/`, the product photos and ingredient drawings. It adds no package.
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
- **May touch:** `apps/api/Dockerfile`, `.github/workflows/release.yml`, `infra/compose.prod.yml`, `infra/cloudflared/**`, `infra/deploy.sh`, `infra/test/**`, `wrangler.jsonc`, `package.json` (for `wrangler`).
- **Change:**
  - `release.yml`: on a `v*` tag, build on `ubuntu-24.04-arm` and push to GHCR.
  - `compose.prod.yml`: `db`, `api` and a `cloudflared` container at `10.88.0.10`, with `TRUSTED_PROXY_IPS` and memory limits (§11.3).
  - `deploy.sh <tag>`: pull, migrate, restart, wait for `/readyz`, and on failure restore the previous tag and record it in `infra/.current`.
  - `wrangler.jsonc` at the repository root, with the values design §11.3 ("Web") names, and `wrangler` `4.170.0` as a development dependency of the root `package.json`. Workers Builds' own settings are kept in Cloudflare, not in the repository; Kane makes them when he creates the Worker. `wrangler.jsonc` also sets `send_metrics` to `false`, so the dry run sends Wrangler's telemetry nowhere: a project's setting overrides the user's ([`metrics-config.ts` L80-83](https://github.com/cloudflare/workers-sdk/blob/wrangler%404.170.0/packages/wrangler/src/metrics/metrics-config.ts#L80-L83)).
  - **The Wrangler pin stays `4.170.0`** (published 2026-12-01; the latest on 2026-12-18 is 4.176.0, published 2026-12-17). Design §11.3 quotes its source for the DNS record replacement (`publish-routes.ts`) and the activation order (`deploy.ts`). This section's dry run rests on more places of the same tag: [`merge-config-args.ts` L71-72](https://github.com/cloudflare/workers-sdk/blob/wrangler%404.170.0/packages/wrangler/src/deployment-bundle/merge-config-args.ts#L71-L72) skips `requireAuth` on a dry run; in `deploy.ts`, [L353](https://github.com/cloudflare/workers-sdk/blob/wrangler%404.170.0/packages/deploy-helpers/src/deploy/deploy.ts#L353) skips the assets upload, [L517](https://github.com/cloudflare/workers-sdk/blob/wrangler%404.170.0/packages/deploy-helpers/src/deploy/deploy.ts#L517) with [L540](https://github.com/cloudflare/workers-sdk/blob/wrangler%404.170.0/packages/deploy-helpers/src/deploy/deploy.ts#L540) skips the version upload, and [L887-890](https://github.com/cloudflare/workers-sdk/blob/wrangler%404.170.0/packages/deploy-helpers/src/deploy/deploy.ts#L887-L890) returns before any deployment. A later version comes as a dependency update whose review re-reads all of these places at the new tag; nothing brings that review about yet (`docs/architecture.md`, debt register) ([#58 N3, N4](https://github.com/KaneNguyen03/poke-life/pull/58#pullrequestreview-6296700209), the coordinator's note).
  - **The Node version of Workers Builds.** Workers Builds takes Node from `.nvmrc` (26) and npm from `packageManager` (11.20.0). Re-read on 2026-12-18, Cloudflare's [build image](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/) page still preinstalls only Node 22.23.4 and 24.22.1, names no 26, and says only "All versions are available for override". The body tells Kane what his first build's log must show: Node 26 and npm 11.20.0. A build that cannot install 26 fails before its deploy command, so nothing goes live (design §11.3). If the log shows any other version, the coordinator proposes what to do before the next merge, and Kane sets the `NODE_VERSION` build variable if that is the answer: it is a Workers Builds setting kept in Cloudflare, which no agent can change ([#58 N5](https://github.com/KaneNguyen03/poke-life/pull/58#pullrequestreview-6296700209), the coordinator's note).
  - **The web's response headers**, in `apps/web/public/_headers`, which Vite copies into `apps/web/dist` and Workers applies to static asset responses ([Headers](https://developers.cloudflare.com/workers/static-assets/headers/)). For `/*`: `Content-Security-Policy: img-src 'self' data:` and `Referrer-Policy: no-referrer`. `'self'` covers every photo, because each is a shipped file on the web's own origin and PR 15 sets no other address. `data:` covers the icons, which are `data:` SVG masks in `theme.css`. With this header, a product `imageUrl` on another host is never fetched, and no page address is sent with any request that leaves the site. A host Kane later allows for photos is added to `img-src` (plan PR 15). The body names `apps/web/public/_headers` under `## Scope` ([#61 N4](https://github.com/KaneNguyen03/poke-life/pull/61#pullrequestreview-6382257285), [CodeRabbit on #61](https://github.com/KaneNguyen03/poke-life/pull/61#issuecomment-7643748290)).
  - The PR states that it may exceed the 600-line target, because of the Dockerfile, compose and script, and says why.
- **Visible result:** a production stack that runs on this host against a throwaway `.env`.
- **Verification:**
  - Unit: the release workflow builds the image on a PR without pushing. `scripts/docker.sh compose -f infra/compose.prod.yml config` passes. After `npm run build -w @poke-life/web`, `npx --no-install wrangler deploy --dry-run` exits 0 with no Cloudflare credentials set: Wrangler accepts the local configuration and build output, and nothing is deployed ([dry-run](https://developers.cloudflare.com/workers/wrangler/commands/workers/#deploy)). It does not check the Custom Domain, the zone, `workers_dev` or `preview_urls` against Cloudflare; only Kane's real deploy checks those. The agent guard lets two through, this dry run and 21a's local rehearsal, `infra/deploy.sh local-<tag>`, run on this host with a throwaway `.env`, a dummy tunnel token and `cloudflared` disabled (the live steps below), which reaches no public address; it refuses every other deploy or publish, `wrangler dev` in every form included (`docs/process/agent-pipeline.md`, harness item 2): no agent runs `wrangler dev`. `apps/web/public/_headers` holds the `/*` rule with exactly the two header lines, and after the build `apps/web/dist/_headers` is the same file byte for byte (`cmp`). Whether a response carries both headers, on `/` and on a single-page route such as `/orders` (the single-page fallback, which Cloudflare's page does not cover), is checked on the deployed site after Kane's first deploy, with `curl -sI`; there `/` also shows the hero photo and the cart link's bag icon (a `data:` mask) with no content-security-policy violation in the console. 21b's runbook holds that check and what follows if it fails.
  - Live, on this host, with a throwaway `.env`, a dummy tunnel token and `cloudflared` disabled:
    1. **Good deploy:** `infra/deploy.sh local-good` with an image built from this PR. `curl 127.0.0.1:3000/api/v1/readyz` must return 200, and `infra/.current` must read `local-good`.
    2. **Rollback:** build `local-bad` from `infra/test/Dockerfile.unready`, a two-line image whose server answers 503 on every path, so migrate succeeds and readiness fails *after* the restart. Run `infra/deploy.sh local-bad`. It must exit non-zero. `infra/.current` must still read `local-good`. `docker inspect` must show the API container running the `local-good` image, and `/readyz` must return 200. If rollback is broken, the container would be running `local-bad` and this step fails.
    3. **Client IP:** from a throwaway container attached to the compose network at `10.88.0.10`, send 11 requests to the sign-in route with `CF-Connecting-IP: 198.51.100.1`, then 1 with `198.51.100.2`. The 11th must get 429 and the 12th must not. The same header sent from the host to `127.0.0.1:3000` must be ignored, so those requests share the gateway's bucket.
    4. Tear everything down. Pass when 1–3 hold.

## PR 21b — `chore(ops): backups, housekeeping jobs, monitoring and runbook`

- **Depends on:** 21a.
- **May touch:** `infra/backup.sh`, `infra/restore.sh`, `infra/systemd/**` (timers), `infra/latency.sh`, `.github/workflows/uptime.yml`, `apps/api/src/modules/ops/**` (Sentry wiring behind `SENTRY_DSN`), `packages/config/eslint/module-boundaries.js` (the row for `ops`), `docs/runbook.md`, `evals/planted/cases/p72-lint-module-edge-ops/{case.json,defect.patch}`.
- **Change:**
  - A nightly backup with rotation and an R2 copy, and a restore script.
  - Timers for the hourly sandbox cleanup and for the nightly catalog reset and seed-sandbox rebuild with relative dates.
  - `uptime.yml`, which stays disabled until the first deploy, and `latency.sh`.
  - Sentry.
  - **The planted lint case for `ops`**, a new folder under `apps/api/src/modules/`: 21b adds the row for `ops` to `packages/config/eslint/module-boundaries.js`, without which lint refuses every file of the folder with `Module "ops" has no row …` and never prints the folder's own line (`docs/architecture.md`), and adds `p72-lint-module-edge-ops`, of tier `pr` and job `lint`, whose `defect.patch` adds an import under the folder that `poke/module-boundaries` refuses and whose `catches` needs the folder's own line, `Module "ops" may not import module "<m>"` with another folder of `apps/api/src/modules/` as `<m>`, and accepts no other folder's line instead (the check in `evals/planted/run.test.mjs`; the id as in plan PR 16), and it is `CAUGHT` in 21b's own planted run.
  - `docs/runbook.md`, covering:
    - the DNS move, step by step from design §11.3;
    - first install, including making the GHCR package public, reading the first web build's log for Node 26 and npm 11.20.0, and checking the deployed site's headers: `curl -sI` of `/` and of a single-page route such as `/orders` shows both of 21a's headers, and `/` shows the hero photo and the cart link's bag icon with no content-security-policy violation in the console (plan PR 21a). If either address lacks either header, or the console shows a content-security-policy violation, Kane tells the coordinator before the next merge, and sets no photo address on another host meanwhile;
    - deploy and rollback, including the expand/contract rule for migrations;
    - restore.
- **Visible result:** a runbook Kane can follow.
- **Verification:**
  - Unit: `restore.sh` refuses to run against a database that holds data unless `--force` is passed.
  - Planted: `node evals/planted/run.test.mjs` passes, its module-folder check included (job `planted-runner-selftest`), and `node evals/planted/run.mjs --only p72-lint-module-edge-ops` reports the case `CAUGHT` (job `planted-defects`, where a case new in the PR runs with its own definition).
  - Live, on the 21a stack with a throwaway `.env`:
    - Back up, then restore into a scratch database. The order count must match.
    - Run the nightly job with the clock set 40 days ahead. The seed sandbox must again hold orders in the last 30 days.
    - Pass when both hold. Tear everything down.

## PR 21c — `feat(web): the Poke Life mark in the header, its favicon and the README lockup`

- **Depends on:** 13b, which keeps `BowlMark` as the drawing of a product without a photo. It lands after 21b and before 22, and can be built alongside 21b. Kane chose the mark and its dark form (decisions 24 and 25); design §7.4.11 describes it, and §7.4.3 holds its contrast pairs.
- **May touch:**
  - `apps/web/src/shared/ui/{Icon.tsx,Icon.test.tsx}`;
  - `apps/web/src/app/{Header.tsx,Header.test.tsx,theme.test.ts}`;
  - `apps/web/index.html`, `apps/web/public/{favicon-16.png,favicon-32.png,favicon-48.png,apple-touch-icon.png}`;
  - `e2e/header.spec.ts`;
  - `docs/design/logo/{mark.svg,mark-dark.svg,mark-mono.svg,mark-mono-dark.svg,favicon.svg,favicon-16.svg,lockup.svg,lockup-dark.svg,lockup.png,lockup-dark.png}`;
  - `README.md`.
- **Change:**
  - **The mark.** `LetterMark` in `Icon.tsx`: the letter p of design §7.4.11, drawn on the 40 grid from `docs/design/logo/mark.svg` with the token class of each colour it uses (`fill-brand`; `stroke-brand` for the 0.8 `brand` stroke of the stem, the flag and the foot, which `mark.svg` draws over their fill; `fill-food-salmon`, `stroke-food-salmon-fat`, `fill-food-greens-light`, `stroke-food-outline`), and the food's outline left out under the `dark:` variant, as Kane chose (decision 25). Its `<svg>` opens as `BowlMark`'s does: `viewBox="0 0 40 40" aria-hidden="true" focusable="false"`. `theme.css` does not change: every colour of the mark is a token already.
  - **The header.** `LetterMark` replaces `BowlMark` beside the words, at the same `size-8 lg:size-9`. "Poke Life" stays live text in the link, and the link's accessible name stays "Poke Life".
  - **The empty photo.** `BowlMark` stays in `Icon.tsx` and in `ProductPhoto.tsx`, where a product without a photo shows it (§7.4.7). `ProductPhoto.tsx` and its test do not change.
  - **The favicon** is the letter alone: the food does not hold below about 32 px (§7.4.11). `index.html` gains one link per file, and each choice has its reason:
    - PNG icons at 16, 32 and 48 px (`<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png">`, and the same for 32 and 48): in. Kane saw the favicon at these three sizes. The HTML standard has the browser "select the most appropriate icon according to the type, media, and sizes attributes", and counts `sizes` in device pixels ([links](https://html.spec.whatwg.org/multipage/links.html#rel-icon), read 2026-12-24): 16 px is a 16 px tab icon at a device pixel ratio of 1, and has its own drawing; 32 px is the same icon at a ratio of 2, and 48 px at a ratio of 3. Google Search does not ask for 48 px: it recommends "a favicon that's larger than 48x48px", and it also reads `apple-touch-icon`, so a search result can use the 180 px icon below ([Google Search Central, "Define a favicon to show in search results"](https://developers.google.com/search/docs/appearance/favicon-in-search), last updated 2026-10-27, read 2026-12-24).
    - An icon for a phone's home screen (`<link rel="apple-touch-icon" href="/apple-touch-icon.png">`, 180 × 180): in. iOS and iPadOS Safari take the home-screen icon from this link, and Apple lists `180x180` for an iPhone at retina density ([Safari Web Content Guide, "Configuring Web Applications"](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html), updated 2016-12-12, read 2026-12-24). It is opaque on `canvas`: the guide does not say what iOS draws behind a transparent icon, and an opaque square leaves it nothing to draw. No web app manifest: installing the demo as an app is not asked, and a manifest brings a name, colours and a start page to decide.
    - An SVG icon: out. A browser that takes an SVG icon draws the 40-grid letter at 16 px in place of the 16 px drawing, and the three PNG sizes already cover a tab and a site icon.
    - A `.ico`: out. No browser of the floor (`docs/design/market-table/README.md`, "What the CSS relies on (browser floor)") needs one when the page links PNG icons: the HTML standard fetches `/favicon.ico` only "in the absence of a link with the icon keyword" ([links](https://html.spec.whatwg.org/multipage/links.html#rel-icon), read 2026-12-24). A client that asks for it anyway gets the app's HTML with 200: `wrangler.jsonc` sets `not_found_handling` to `single-page-application`, and for a request that matches no file Workers "serve the contents of the `/index.html` file with a `200 OK` status" ([Single Page Application](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/), read 2026-12-24). That client shows no icon, which is harmless.
  - The 16, 32 and 48 px files are those Kane saw beside the samples, which the coordinator supplies. The home-screen icon is `favicon.svg` on an opaque `canvas` square, rendered once at 180 px with the repository's Playwright Chromium. It is new: Kane saw the letter at 16, 32 and 48 px on a transparent ground, not this icon, so it goes in the captures for Kane. No package and no image tooling are added, and no render script is committed (§7.4.10).
  - **The sources** in `docs/design/logo/`: the SVGs of §7.4.11 as Kane saw them, but `mark-dark.svg` and `lockup-dark.svg` without the food's outline, by Kane's choice of 2026-12-24 (decision 25); and the two lockup PNGs, rendered from `lockup.svg` and `lockup-dark.svg` at three times their size (486 × 120 px).
  - **The README.** `README.md` opens with the lockup in a `<picture>`: a `<source media="(prefers-color-scheme: dark)">` names `lockup-dark.png`, and the `<img alt="Poke Life">` names `lockup.png` at 243 × 60. GitHub says such a `<picture>` shows "an image that changes depending on whether a visitor is using light or dark mode" ([Quickstart for writing on GitHub](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/quickstart-for-writing-on-github), read 2026-12-24). PNG and not the SVG lockup: the SVG's words come from a Fraunces font embedded in the file, and whether GitHub's file server lets an image load that font was not checked, while a PNG shows the same pixels everywhere.
- **Leaves:**
  - a share image for link previews (`og:image`): it is what the public sees of the product in a chat or a feed, so its picture is asked of Kane on its own (he chose it on 2026-12-24, decision 26; plan PR 21d builds it);
  - a trademark search for the mark;
  - the favicon on a high-density screen and against the tab colours of browser themes: the samples were checked only at a device pixel ratio of 1, on the identity's grounds.
- **Visible result:** the header shows the terracotta p with its bowl beside "Poke Life", in light and in dark; the browser tab shows the p; the README opens with the lockup in the reader's theme.
- **Verification:**
  - Unit:
    - `Icon.test.tsx`: `LetterMark` renders `<svg viewBox="0 0 40 40" aria-hidden="true"`, and its shapes are those of `docs/design/logo/mark.svg`, one by one: the element, its geometry, and the token class of its colour (`#c4471f` `fill-brand`, and `stroke-brand` for the 0.8 stroke of the stem, the flag and the foot, `#f07f4f` `fill-food-salmon`, `#ffe1cf` `stroke-food-salmon-fat`, `#93c55e` `fill-food-greens-light`, `#5a3a28` `stroke-food-outline`), with the food's outline dropped under `dark:`. Each of these must fail it: the letter's class changed to `fill-ink`, the stem's `stroke-brand` removed, one food shape removed, the dark rule removed.
    - `Header.test.tsx`: the header renders `LetterMark`, not `BowlMark`, right before the "Poke Life" link, and the case "keeps the wordmark link text only" passes unchanged. Putting `BowlMark` back must fail it.
    - `theme.test.ts`: the rows §7.4.3 gains for the mark, each against its minimum, among them the two that cross schemes (the light `brand` on the dark `canvas` and `surface`) and the food colours, which keep their light value in dark mode. Setting light `--color-brand` to `#a93e1b` must fail the new case (2.89 on dark `canvas` and 2.60 on dark `surface`, while every other pair of the light `brand` still passes), and so must light `--color-food-outline` at `#b39a88` (2.45 on `canvas`).
    - `ProductPhoto.test.tsx` passes unchanged (line 177 reads `BowlMark`'s opening tag).
  - E2E, in `e2e/header.spec.ts`, at 1440 and at 390 px, with the colour scheme light and dark:
    - the mark sits right before the "Poke Life" link, 36 px square at 1440 and 32 px at 390, its letter filled with that scheme's `brand` (`rgb(196, 71, 31)` light, `rgb(242, 128, 92)` dark), and the link's accessible name is still "Poke Life";
    - the page's `<head>` holds `link[rel="icon"]` with the sizes `16x16`, `32x32` and `48x48`, and `link[rel="apple-touch-icon"]`, and a request to each `href` answers 200 with `content-type: image/png`;
    - putting `BowlMark` back in the header, or pointing one icon link at a missing file, turns it red.
  - Planted: none. No rule of the repository asks a planted case of this change: it adds no folder under `apps/api/src/modules/` (`evals/planted/README.md`, "Every module folder has a lint case"), closes no v1 defect (`scripts/guards/README.md`, "Who adds what"), and fixes no bug found after merge (`docs/quality/README.md`, "A fix adds the case for its bug"). A break its review makes becomes a case afterwards, in a harness PR (`evals/planted/README.md`, "Adding a case").
  - Docs: `node scripts/guards/doc-links.mjs` passes. It does not read the files a `<picture>` names, so the builder shows them by hand and 21c's reviewer repeats it: `git ls-files docs/design/logo/lockup.png docs/design/logo/lockup-dark.png` lists both, and GitHub's render, below, resolves both.
  - GitHub's render of the README. Whether GitHub resolves a relative address in a README's `<source srcset>` is not documented, so the build checks it instead of assuming it. After the push, the builder reads the branch's `README.md` as GitHub renders it (`gh api "repos/KaneNguyen03/poke-life/contents/README.md?ref=<branch>" -H "Accept: application/vnd.github.html+json"`) and shows that both image addresses in it, the `<img src>` and the dark `<source srcset>`, answer 200 with `content-type: image/png` (`curl -sIL`). If the dark address does not resolve, the README names both files by their absolute address on `main` (`https://raw.githubusercontent.com/KaneNguyen03/poke-life/main/docs/design/logo/lockup.png` and `lockup-dark.png`), which need no resolving, and the coordinator repeats this check on `main` after the merge.
  - Live: `npm run db:reset`, then `npm run dev`.
    - Open `/` at 1440 and at 390 px, in light and in dark: the header shows the mark beside "Poke Life", as §7.4.11 draws it in each scheme.
    - `curl -sI` each icon address on this checkout's web port: 200, and `content-type: image/png`.
    - Pass when both hold.
  - **Captures for Kane.** The build ends with captures of the real running app, not a mock: the header at 1440 and at 390 px, in light and in dark (four); the favicon in a browser tab; and the 180 px home-screen icon on its `canvas` square, which Kane has not seen. A tab strip needs a headed browser: the repository's Playwright Chromium with `headless: false` on the host's virtual display (`xvfb-run`). The host has no screenshot tool, so the tab is captured from the display itself (for example `Xvfb -fbdir`, which writes the screen to a file) and converted without adding a package; installing a tool waits for the coordinator. The captures are not committed: their paths and sha256 go in the PR comment and the report, and the coordinator shows them to Kane.

## PR 21d — `feat(web): the share image and the page head a link preview reads`

- **Depends on:** 21c (the lockup and `docs/design/logo/`). It lands after 21c, and 22 does not wait for it. Kane chose the picture and where its photo note goes (decision 26); design §7.4.11 describes the picture, and §7.4.7 says where the note goes.
- **May touch:** `apps/web/index.html`, `apps/web/public/share.png`, `docs/design/logo/share.html`, `e2e/header.spec.ts`.
- **Change:**
  - **The picture.** `apps/web/public/share.png` is the share image Kane chose, byte for byte the file he saw: 1200 × 630 px, 285,513 bytes, sha256 `67c71f462b8d2a02b6bdb2e286807df52411134b501c7bf00a066c2aac1038ef`. The coordinator supplies it. It carries no words but the name (§7.4.11).
  - **Its source.** `docs/design/logo/share.html` is the page that draws it, kept beside the mark's sources: the Classic Salmon photo (`apps/web/public/images/products/classic-salmon-1024.webp`) cut as `ProductPhoto` cuts it, the hero's mango shape in `accent`, and `lockup.svg`, with its styles inline and its addresses relative to the repository. It is meant to draw the same picture in the repository's Playwright Chromium at 1200 × 630; the source check under Verification measures how close it comes. The committed PNG is the file Kane saw, not a new render, and no render script is committed (§7.4.10).
  - **The page head.** `apps/web/index.html` gains these tags after the icon links; the `<title>` stays "Poke Life v2":
    - `<meta name="description" content="Build your own poke bowl. Dish photos are AI-generated." />`
    - `<meta property="og:type" content="website" />`
    - `<meta property="og:title" content="Poke Life" />`
    - `<meta property="og:description" content="Build your own poke bowl. Dish photos are AI-generated." />`
    - `<meta property="og:url" content="https://poke.kanenguyen.com/" />`
    - `<meta property="og:image" content="https://poke.kanenguyen.com/share.png" />`
    - `<meta property="og:image:width" content="1200" />`
    - `<meta property="og:image:height" content="630" />`
    - `<meta property="og:image:alt" content="Salmon poke bowl, from above, with the Poke Life mark and name" />`
    - `<meta name="twitter:card" content="summary_large_image" />`
  - **The description**, "Build your own poke bowl. Dish photos are AI-generated.", is 55 characters. It carries the note where Kane chose to put it (decision 26).
    - It is the builders' wording of his choice, made of the app's own sentences: the first sentence of `app.tagline` and the footer's own `footer.photos`. Kane sees the words in this PR's captures before it merges.
    - The tagline's first sentence comes first: it says what the shop is in five words, shorter than `home.body`'s first sentence (52 characters, 82 with the note). A description that opened with the note would say nothing about the shop.
    - Previews that show a description commonly show one to three lines, and the shortest cut the builders know of falls near 100 characters; some apps show no description at all. At 55 characters the note ends before any such cut. These lengths are general knowledge, not measured.
  - **The plain description.** `<meta name="description">` takes the same words, so a search result and a link preview say one sentence. A previewer that skips `og:description` may fall back to it; no service the builders read documents that. That is the builders' reading; Kane chose only that the photo note goes in the description under the picture (decision 26).
  - **The address.** `og:url` and `og:image` are absolute, as a preview needs, on `poke.kanenguyen.com`: the web's hostname in design §11.3 ("Web", decision 6) and in `wrangler.jsonc`'s `routes`. The site does not answer there until Kane's first deploy (design §11.3). Until then, a link pasted into a chat gets no page at all, so it shows no preview of any kind, neither picture nor words.
  - **`og:image:alt`** is the builders' wording.
    - Its first half, "Salmon poke bowl, from above", is the hero photo's own alt text (§7.4.7). Its second half, ", with the Poke Life mark and name", is new.
    - It is what a screen reader says for the picture wherever an app passes the alt text on. Kane reads it in this PR's captures before it merges.
- **Leaves:**
  - a Vietnamese head. `index.html` is one static head, so the tags are English for every reader. A Vietnamese head would take "Tự chọn bát poke của bạn. Ảnh món ăn được tạo bằng AI." (the first sentence of the Vietnamese `app.tagline` and the Vietnamese `footer.photos`, 54 characters), "Bát cá hồi, nhìn từ trên xuống" in its alt text, and a way to serve a head per language, which this static single-page site does not have;
  - a picture per page, such as a product's own photo on its page: one head serves every address, so every link shows this picture;
  - the first real preview in a real app, after the first deploy that holds 21d. 22 does not wait for 21d, so Kane's first deploy may go out without it.
- **Visible result:** once the site is live, a link to it shows the bowl on the mango shape with the name, the title "Poke Life" and the description.
- **Verification:**
  - E2E, in `e2e/header.spec.ts`, against the built page (`vite preview`):
    - the head holds each tag above with exactly its value, as one list;
    - a request to the path of `og:image`, `/share.png`, answers 200 with `content-type: image/png` and a body whose sha256 is `67c71f462b8d2a02b6bdb2e286807df52411134b501c7bf00a066c2aac1038ef`;
    - each of these must turn it red: the note dropped from `og:description`, and another file put in place of `share.png`.
  - Planted: none. No rule of the repository asks one of this change, for the reasons plan PR 21c gives.
  - Docs: `node scripts/guards/doc-links.mjs` passes.
  - Source check: does `share.html` still draw `share.png`?
    - The builder renders `docs/design/logo/share.html` once, with the repository's Playwright Chromium, at 1200 × 630 and a device pixel ratio of 1. The PR comment gives how many pixels differ from `share.png` and the largest difference in any channel. The render is not committed.
    - It passes when every differing pixel lies on an edge (the bowl's rim, the mango shape's outline, the lockup's letters) and they are under 1 % of the picture's 756,000 pixels. A difference inside a flat area, or across the photo, fails.
    - Zero may not be reachable. The sample was drawn from a page outside the repository, with its own copies of the files, and a different Chromium build or a different rasterising of the font embedded in `lockup.svg`, the photo's decode or its scaling moves edge pixels. The committed PNG stays the file Kane saw whatever this check shows.
  - Live: `npm run db:reset`, then `npm run dev`.
    - The source of `/` shows each tag.
    - `curl -sI "localhost:$(npm run -s dev:env -- --get POKE_WEB_PORT)/share.png"` answers 200 with `content-type: image/png`.
    - `curl -s "localhost:$(npm run -s dev:env -- --get POKE_WEB_PORT)/share.png" | sha256sum` prints the sha256 above.
    - Pass when all three hold.
  - Not doable before the first deploy that holds 21d: a real preview in a real app.
    - After that deploy, the coordinator pastes `https://poke.kanenguyen.com/` into one chat app that no one has used for that address in the last half hour, looks at the preview, and says which app.
    - An app may keep a link's preview for a while. The review of this PR read Slack's page ([robots](https://api.slack.com/robots), 2026-12-24) as keeping a link's result for "around 30 minutes"; the builders have not read it.
  - **Captures for Kane.** The build ends with captures that put before Kane every public string the head sets, taken from the built page's head, each labelled by its tag and by where a person meets it:
    - `og:title`: the preview's title;
    - `og:description`: the line under the picture in a preview;
    - `<meta name="description">`: the line a search result shows under the site's name;
    - `og:image:alt`: what a screen reader says for the picture;
    - `<title>`, "Poke Life v2", as it stays: the browser tab's title.

    One capture shows the picture with the title and the description under it, as a preview would use them, in a mock drawn in HTML and labelled so. Kane reads all of these strings before the build merges. The captures are not committed: their paths and sha256 go in the PR comment and the report, and the coordinator shows them to Kane.

## PR 22 — `docs: v2 README with before and after numbers`

- **Depends on:** 21b and 21c, **and Kane's first public deploy**. The "public demo p95" figure can only be measured against the live site.
- **May touch:** `README.md`, `docs/architecture.svg`, `docs/adr/**`, `docs/screenshots/**`.
- **Change:** the portfolio README:
  - the Poke Life lockup at the top, kept as 21c placed it (design §7.4.11);
  - what the project is, with a live demo link, how sandboxes and "Open admin view" work, and a privacy note;
  - an architecture diagram;
  - the design §12 before and after table, with every "after" value measured on `main` and on the live site;
  - how to run it locally;
  - how it was built with coding agents;
  - credits to the v1 team by GitHub handle, with a link to `v1-2024`, and the statement from PR 13b that the dish photos are AI-generated.
- **Visible result:** the case-study page.
- **Verification:**
  - Unit: a link check passes over the README and docs.
  - Live: follow "Run locally" word for word on a fresh clone. Pass when the app runs, a demo order with the admin view side by side works, and every "after" number reproduces with the command named next to it.
