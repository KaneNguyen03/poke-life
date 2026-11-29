## Comment 7255437219 at 2026-11-29T11:55:02Z

https://github.com/KaneNguyen03/poke-life/pull/14#issuecomment-7255437219

## Verification logs (local, Orca codebox, author run)

### Unit and database tests
```
 ✓ |unit| src/modules/config/config.test.ts > parseEnv > parses a valid environment and applies the non-secret defaults 5ms
 ✓ |unit| src/modules/config/config.test.ts > parseEnv > names every missing variable 2ms
 ✓ |unit| src/modules/config/config.test.ts > parseEnv > names an invalid variable 1ms
 ✓ |unit| src/modules/config/config.test.ts > booting the API > exits non-zero and names JWT_SECRET when it is unset 1957ms
 ✓ |unit| src/health/health.controller.test.ts > health without a database > GET /healthz returns 200 with status ok 46ms
 ✓ |unit| src/health/health.controller.test.ts > health without a database > GET /readyz returns 503 when the database does not answer 162ms
 Test Files  2 passed (2)
      Tests  6 passed (6)
 ✓ |int| prisma/seed/seed.int.test.ts > seed, dev profile > creates 20 ingredients, 6 signature bowls, 4 sides and the two development accounts 1566ms
 ✓ |int| prisma/seed/seed.int.test.ts > seed, dev profile > keeps the figures the plan scenarios use 12ms
 ✓ |int| prisma/seed/seed.int.test.ts > seed, dev profile > is idempotent: a second run leaves ids, counts and password hashes unchanged 1071ms
 ✓ |int| prisma/seed/seed.int.test.ts > seed, prod profile > creates the catalog and the real admin, and no @dev.poke users 482ms
 ✓ |int| src/health/readyz.int.test.ts > GET /readyz with a database > returns 200 with status ok 246ms
 ✓ |int| src/modules/prisma/schema.int.test.ts > database constraints > accepts an order whose total is subtotal plus fee 24ms
 ✓ |int| src/modules/prisma/schema.int.test.ts > database constraints > rejects an order whose total is not subtotal plus fee 30ms
 ✓ |int| src/modules/prisma/schema.int.test.ts > database constraints > rejects a PRODUCT line without product_id, and a custom bowl line with one 79ms
 ✓ |int| src/modules/prisma/schema.int.test.ts > database constraints > rejects deleting an ingredient used in a recipe (Restrict) 206ms
 Test Files  3 passed (3)
      Tests  9 passed (9)
```

### Live scenario: db:reset, count, second seed (agent without the docker group, sg fallback)
```
$ id -nG
ubuntu adm cdrom sudo dip lxd
$ id -nG | grep -qw docker; echo $?
1
$ npm run db:reset
> poke-life@2.0.0 db:reset
> npm run db:up && scripts/docker.sh compose -f infra/compose.dev.yml exec -T db psql -U poke -d poke -v ON_ERROR_STOP=1 -q -c "SET client_min_messages = warning; DROP SCHEMA public CASCADE; CREATE SCHEMA public;" && npm run db:migrate -w @poke-life/api && npm run db:seed -w @poke-life/api
> poke-life@2.0.0 db:up
> scripts/docker.sh compose -f infra/compose.dev.yml up -d --wait db
 Network poke-life-dev_default Creating 
 Volume poke-life-dev_pgdata Creating 
 Volume poke-life-dev_pgdata Created 
 Network poke-life-dev_default Created 
 Container poke-life-dev-db-1 Creating 
 Container poke-life-dev-db-1 Created 
 Container poke-life-dev-db-1 Starting 
 Container poke-life-dev-db-1 Started 
 Container poke-life-dev-db-1 Waiting 
 Container poke-life-dev-db-1 Healthy 
> @poke-life/api@0.0.0 db:migrate
> prisma migrate deploy
Loaded Prisma config from prisma.config.ts.
Prisma schema loaded from prisma/schema.prisma.
Datasource "db": PostgreSQL database "poke", schema "public" at "127.0.0.1:5432"
1 migration found in prisma/migrations
Applying migration `20261129114534_init`
The following migration(s) have been applied:
migrations/
  └─ 20261129114534_init/
    └─ migration.sql
All migrations have been successfully applied.
> @poke-life/api@0.0.0 db:seed
> node --env-file-if-exists=../../.env --conditions=@poke-life/source --disable-warning=DEP0205 --import @swc-node/register/esm-register prisma/seed.ts
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }
exit=0
$ scripts/docker.sh compose -f infra/compose.dev.yml exec db psql -U poke -c "select count(*) from ingredients"
 count 
-------
    20
(1 row)

$ psql -c "select (select count(*) from ingredients) ingredients, (select count(*) from products) products, (select count(*) from product_ingredients) recipe_rows, (select count(*) from users) users"
 ingredients | products | recipe_rows | users 
-------------+----------+-------------+-------
          20 |       10 |          41 |     2
(1 row)

$ npm run db:seed   # second run
> poke-life@2.0.0 db:seed
> npm run db:up && npm run db:seed -w @poke-life/api
> poke-life@2.0.0 db:up
> scripts/docker.sh compose -f infra/compose.dev.yml up -d --wait db
 Container poke-life-dev-db-1 Running 
 Container poke-life-dev-db-1 Waiting 
 Container poke-life-dev-db-1 Healthy 
> @poke-life/api@0.0.0 db:seed
> node --env-file-if-exists=../../.env --conditions=@poke-life/source --disable-warning=DEP0205 --import @swc-node/register/esm-register prisma/seed.ts
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }
exit=0
$ psql -c "select (select count(*) from ingredients) ingredients, (select count(*) from products) products, (select count(*) from product_ingredients) recipe_rows, (select count(*) from users) users"
 ingredients | products | recipe_rows | users 
-------------+----------+-------------+-------
          20 |       10 |          41 |     2
(1 row)

```

### /readyz with the database up, then stopped, then up again
```
$ curl -i localhost:3000/api/v1/readyz
HTTP/1.1 200 OK
{"status":"ok"}
$ scripts/docker.sh compose -f infra/compose.dev.yml stop db
 Container poke-life-dev-db-1 Stopping 
 Container poke-life-dev-db-1 Stopped 
$ time curl -i localhost:3000/api/v1/readyz
HTTP/1.1 503 Service Unavailable
{"status":"unavailable"}
took 45 ms
$ npm run db:up && curl -i localhost:3000/api/v1/readyz
HTTP/1.1 200 OK
{"status":"ok"}
```

### Boot without JWT_SECRET; prod seed without ADMIN_* set
```
$ SEED_PROFILE=prod npm run db:seed   # ADMIN_EMAIL/ADMIN_PASSWORD empty in .env
file:///home/ubuntu/orca/workspaces/poke-life/pr3-schema-seed/apps/api/prisma/seed.ts:25
        throw new Error(`Invalid seed environment: ${[
              ^
exit=1
$ env -u JWT_SECRET node --import @swc-node/register/esm-register src/main.ts
InvalidEnvironmentError: Invalid environment: JWT_SECRET is not set
exit=1
```

### migrate-diff fails on schema drift (local only, not pushed)
```
$ git diff
diff --git a/apps/api/prisma/schema.prisma b/apps/api/prisma/schema.prisma
index fe023c6..40f1434 100644
--- a/apps/api/prisma/schema.prisma
+++ b/apps/api/prisma/schema.prisma
@@ -65,6 +65,7 @@ model User {
   passwordHash String   @map("password_hash")
   name         String
   phone        String?
+  nickname     String?
   role         Role     @default(CUSTOMER)
   locale       String   @default("vi")
   createdAt    DateTime @default(now()) @map("created_at")
$ npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code
Loaded Prisma config from prisma.config.ts.


[*] Changed the `users` table
  [+] Added column `nickname`
exit=2
$ git checkout prisma/schema.prisma && npx prisma migrate diff ... --exit-code
Loaded Prisma config from prisma.config.ts.

No difference detected.

exit=0
```


