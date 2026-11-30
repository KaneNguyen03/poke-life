## Comment 7262056012 at 2026-11-29T20:24:32Z

https://github.com/KaneNguyen03/poke-life/pull/30#issuecomment-7262056012

## PR 5 verification log (head `d977257`)

Run on the codebox with my own compose project (`poke-pr5`, Postgres on 127.0.0.1:55432) and the API on port 53117, because #24/#27 are not merged yet.

### Live scenario
Steps: `npm run db:reset`, `npm run build`, `PORT=53117 node apps/api/dist/main.js`, then this script (curl, one cookie jar per sandbox):

```
== create sandbox A (jar A) and sandbox B (jar B)
{"status":"201?","sandbox":{"id":"ae9c775b-1327-4002-b8d1-658391a38cac","expiresAt":"2026-11-30T20:17:24.759Z"},"user":{"role":"CUSTOMER","sandboxId":"ae9c775b-1327-4002-b8d1-658391a38cac","email":"guest-40c7f926a7805fbc@sandbox.invalid"}}
{"sandbox":{"id":"87280c64-05e9-42d6-8a3d-d78ff123d042","expiresAt":"2026-11-30T20:17:25.451Z"},"user":{"role":"CUSTOMER","sandboxId":"87280c64-05e9-42d6-8a3d-d78ff123d042","email":"guest-9d60b03539f09336@sandbox.invalid"}}
== admin-session for A (customer token of A)
status 204
cookies in jar A:
poke_rt_admin
poke_rt_customer
== refresh admin slot of jar A, then GET /me with that token
{"role":"ADMIN","sandboxId":"ae9c775b-1327-4002-b8d1-658391a38cac","email":"admin-40c7f926a7805fbc@sandbox.invalid"}
== GET /me with A's customer token
{"role":"CUSTOMER","sandboxId":"ae9c775b-1327-4002-b8d1-658391a38cac","email":"guest-40c7f926a7805fbc@sandbox.invalid"}
== users per sandbox before cleanup
ae9c775b-1327-4002-b8d1-658391a38cac|CUSTOMER|guest-40c7f926a7805fbc@sandbox.invalid
ae9c775b-1327-4002-b8d1-658391a38cac|ADMIN|admin-40c7f926a7805fbc@sandbox.invalid
87280c64-05e9-42d6-8a3d-d78ff123d042|CUSTOMER|guest-9d60b03539f09336@sandbox.invalid
87280c64-05e9-42d6-8a3d-d78ff123d042|ADMIN|admin-9d60b03539f09336@sandbox.invalid
== set A's expires_at to 20 minutes ago; refresh in A's customer slot now:
{"status":401,"code":"SANDBOX_EXPIRED"}
== run the cleanup command (from the build)
{"event":"sandbox_cleanup","cutoff":"2026-11-29T20:02:27.680Z","deleted":1}
exit 0
== users of A and of B after cleanup
A: 0 users, sandbox rows 0
B: 2 users, sandbox rows 1
real users: admin@dev.poke, customer@dev.poke
seed sandbox: 1
```
The cleanup also runs from source: `npm run demo:cleanup -w @poke-life/api` → `{"event":"sandbox_cleanup",...,"deleted":0}`, exit 0.

### Unit cases (plan PR 5) → tests
| Plan case | Test |
|---|---|
| admin-session by a real customer or a sandbox admin → 403 | `test/demo/demo.int.test.ts` › admin-session refuses a real customer, a sandbox admin and a real admin with 403 |
| 6th sandbox in an hour from one IP → 429 | › the 6th sandbox in an hour from one client IP gets 429; another IP does not |
| refresh after expiry → 401 `SANDBOX_EXPIRED` | › refresh and admin-session are refused from the sandbox's expiresAt on (1 ms before: 200; at `expiresAt`: 401 in both slots) |
| cleanup skips 10 min, removes 20 min with users and orders; leaves seed sandbox and real users | `test/demo/sandbox-cleanup.int.test.ts` › removes a sandbox expired 20 minutes ago… (also exactly 15 min is kept) and › leaves the seed sandbox, real users, their orders and the catalog alone, even when the seed sandbox looks expired |
| cleanup of a sandbox in which every flow wrote rows (§5.3) | each sandbox there is made by create → admin-session → refresh in both slots → `PATCH /me` → two orders (product line, custom-bowl line with ingredients, events, one with the admin as actor, payment); the test checks every one of those rows is gone |
| scope matrix | `test/authz/authz-matrix.int.test.ts`: `GET /fixture/scoped-users/:id` with users of sandbox 1, sandbox 2, the seed sandbox and a real user, plus both demo routes, as 8 callers |
| token lifetime ≤ cleanup delay | `test/demo/session-timing.int.test.ts` |
| overlap | › two overlapping runs both succeed and delete each sandbox once (`[0, 3]`) |

```
✓ |int| test/authz/authz-matrix.int.test.ts > authorization matrix > every route answers every caller as its policy says 9058ms
✓ |int| test/demo/demo.int.test.ts > demo sandboxes > creates a sandbox with a guest customer and a guest admin, and signs the customer in 913ms
✓ |int| test/demo/demo.int.test.ts > demo sandboxes > admin-session sets only the admin cookie, for the admin of the caller’s own sandbox 970ms
✓ |int| test/demo/demo.int.test.ts > demo sandboxes > admin-session refuses a real customer, a sandbox admin and a real admin with 403 256ms
✓ |int| test/demo/demo.int.test.ts > demo sandboxes > the 6th sandbox in an hour from one client IP gets 429; another IP does not 1267ms
✓ |int| test/demo/demo.int.test.ts > demo sandboxes > refresh and admin-session are refused from the sandbox’s expiresAt on: 401 SANDBOX_EXPIRED 446ms
✓ |int| test/demo/demo.int.test.ts > demo sandboxes > stops at 500 live sandboxes with 503 DEMO_FULL; expired and seed ones do not count 1335ms
✓ |int| test/demo/sandbox-cleanup.int.test.ts > sandbox cleanup > removes a sandbox expired 20 minutes ago in which every flow wrote rows, completely, and keeps one expired 10 minutes ago 2611ms
✓ |int| test/demo/sandbox-cleanup.int.test.ts > sandbox cleanup > leaves the seed sandbox, real users, their orders and the catalog alone, even when the seed sandbox looks expired 734ms
✓ |int| test/demo/sandbox-cleanup.int.test.ts > sandbox cleanup > two overlapping runs both succeed and delete each sandbox once 1120ms
✓ |int| test/demo/session-timing.int.test.ts > access-token lifetime and sandbox cleanup delay > no access token outlives the cleanup delay, so none names a deleted guest 43ms
✓ |int| prisma/seed/seed.int.test.ts > seed, dev profile > creates 20 ingredients, 6 signature bowls, 4 sides and the two development accounts 3693ms
✓ |int| prisma/seed/seed.int.test.ts > seed, dev profile > keeps the figures the plan scenarios use 39ms
✓ |int| prisma/seed/seed.int.test.ts > seed, dev profile > is idempotent: a second run leaves ids, counts and password hashes unchanged 3517ms
✓ |int| prisma/seed/seed.int.test.ts > seed, prod profile > creates the catalog and the real admin, and no @dev.poke users 1882ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > the migrated database has exactly the CHECKs the design names 38ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > accepts the valid rows the rejection cases start from 145ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks users_email_lowercase 41ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks ingredients_kcal_per_portion_nonneg 56ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks ingredients_price_vnd_nonneg 42ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks ingredients_portion_grams_positive 67ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks ingredients_max_portions_range 172ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks ingredients_max_portions_range 23ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks products_price_vnd_nonneg 33ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks products_kcal_nonneg 33ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks products_kcal_only_for_sides 47ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks products_kcal_only_for_sides 43ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks product_ingredients_portions_range 31ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks product_ingredients_portions_range 27ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks orders_subtotal_vnd_nonneg 70ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks orders_delivery_fee_vnd_nonneg 33ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks orders_total_kcal_nonneg 34ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks orders_total_is_subtotal_plus_fee 36ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks order_lines_unit_price_vnd_nonneg 23ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks order_lines_unit_kcal_nonneg 24ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks order_lines_quantity_range 29ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks order_lines_quantity_range 119ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks order_lines_product_iff_product_kind 34ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks order_lines_product_iff_product_kind 24ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks order_line_ingredients_portions_range 42ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks order_line_ingredients_portions_range 21ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks order_line_ingredients_kcal_per_portion_nonneg 21ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks order_line_ingredients_price_vnd_nonneg 23ms
✓ |int| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks payments_amount_vnd_nonneg 23ms
✓ |int| src/modules/prisma/schema.int.test.ts > delete rules (design §5.2) > rejects deleting an ingredient used in a recipe (Restrict) 260ms
Test Files  6 passed (6)
Tests  45 passed (45)
```

### Each check fails when broken (applied one at a time, never pushed, reverted with `git checkout`)
```
### scope: sandbox admin reads another sandbox
Tests  2 failed | 5 passed (7)
### scope: real admin filtered by sandbox
Tests  2 failed | 5 passed (7)
### admin-session: real customer allowed
Tests  2 failed | 5 passed (7)
### admin-session: sandbox admin allowed
Tests  2 failed | 5 passed (7)
### refresh: accepted after expiresAt
Tests  1 failed | 5 passed (6)
### cleanup: delay 5 min (deletes the 10-min one)
Tests  1 failed | 2 passed (3)
### cleanup: delay 25 min (keeps the 20-min one)
Tests  3 failed (3)
### cleanup: lte instead of lt (exact 15 min deleted)
Tests  1 failed | 2 passed (3)
### cleanup: seed sandbox not excluded
Tests  1 failed | 2 passed (3)
### token lifetime above cleanup delay
Tests  1 failed (1)
### sbx claim signed null
Tests  3 failed | 3 passed (6)
### cleanup: deletes real users without orders too   (re-run after adding a real user with no orders to the reach test)
Tests  1 failed | 2 passed (3)
### admin-session: issues another sandbox's admin
Tests  2 failed | 4 passed (6)
### admin-session: expiry check removed in demo only (auth's issuer still refuses)
Tests  6 passed (6)
### admin-session: expiry check removed in demo and in auth's issuer
Tests  1 failed | 5 passed (6)
```
The first run of "deletes real users without orders" survived (the only real user in the test had an order, which the NoAction FK protects), so I added a real user with no orders to the test; the break then fails. Removing only the demo service expiry check is still refused by the issuer’s own check (defence in depth). Removing both fails the test.

### migrate-diff with the migration removed (CI's two commands, on a scratch database)
```
without migration: exit 2
[+] Added tables
  - sandboxes
with migration: No difference detected.
```


## Comment 7269357421 at 2026-11-30T05:06:14Z

https://github.com/KaneNguyen03/poke-life/pull/30#issuecomment-7269357421

## Verification on a fresh clone of `3bfaeab` (after merging main with #24 and #27)

This uses the per-checkout database and ports from `scripts/dev-env.mjs`; nothing was exported. The clone got DB port 20494, database `poke_55152e` and API port 21494, and `WEB_ORIGINS` is the clone's own web port.

```
npm ci: exit 0 | lint: exit 0 | typecheck: exit 0 | test: exit 0 (domain 191, api 45, contracts 2, dev-env 1) | build: exit 0
npm run db:reset: exit 0 (sandboxes: 1)
npm run test:int -w @poke-life/api: exit 0 — Test Files 10 passed, Tests 62 passed
```

### Live scenario (`npm run db:reset`, `npm run start -w @poke-life/api`, two sandboxes with curl)
```
== create sandbox A (jar A) and sandbox B (jar B)
{"status":"201?","sandbox":{"id":"a1a4ce69-5d29-4055-af17-cfcdeb552d95","expiresAt":"2026-12-01T05:04:55.009Z"},"user":{"role":"CUSTOMER","sandboxId":"a1a4ce69-5d29-4055-af17-cfcdeb552d95","email":"guest-0d1941fd8ef59006@sandbox.invalid"}}
{"sandbox":{"id":"4d64e7cd-f771-4afa-a7ec-3b1c291bb37b","expiresAt":"2026-12-01T05:04:55.300Z"},"user":{"role":"CUSTOMER","sandboxId":"4d64e7cd-f771-4afa-a7ec-3b1c291bb37b","email":"guest-7dda1975c0f2a7fd@sandbox.invalid"}}
== admin-session for A (customer token of A)
status 204
cookies in jar A:
poke_rt_admin
poke_rt_customer
== refresh admin slot of jar A, then GET /me with that token
{"role":"ADMIN","sandboxId":"a1a4ce69-5d29-4055-af17-cfcdeb552d95","email":"admin-0d1941fd8ef59006@sandbox.invalid"}
== GET /me with A's customer token
{"role":"CUSTOMER","sandboxId":"a1a4ce69-5d29-4055-af17-cfcdeb552d95","email":"guest-0d1941fd8ef59006@sandbox.invalid"}
== users per sandbox before cleanup
a1a4ce69-5d29-4055-af17-cfcdeb552d95|CUSTOMER|guest-0d1941fd8ef59006@sandbox.invalid
a1a4ce69-5d29-4055-af17-cfcdeb552d95|ADMIN|admin-0d1941fd8ef59006@sandbox.invalid
4d64e7cd-f771-4afa-a7ec-3b1c291bb37b|CUSTOMER|guest-7dda1975c0f2a7fd@sandbox.invalid
4d64e7cd-f771-4afa-a7ec-3b1c291bb37b|ADMIN|admin-7dda1975c0f2a7fd@sandbox.invalid
== set A's expires_at to 20 minutes ago; refresh in A's customer slot now:
{"status":401,"code":"SANDBOX_EXPIRED"}
== run the cleanup command (from the build)
{"event":"sandbox_cleanup","cutoff":"2026-11-30T04:49:57.320Z","deleted":1}
exit 0
== users of A and of B after cleanup
A: 0 users, sandbox rows 0
B: 2 users, sandbox rows 1
real users: admin@dev.poke, customer@dev.poke
seed sandbox: 1
== npm run demo:cleanup -w @poke-life/api (source, wrapped in scripts/dev-env.mjs like db:seed)
{"event":"sandbox_cleanup","cutoff":"2026-11-30T04:50:02.899Z","deleted":0}
```

Afterwards the clone's container and volume were removed with `npm run db:destroy`.


