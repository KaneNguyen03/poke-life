## Comment 7255960159 at 2026-11-29T12:38:37Z

https://github.com/KaneNguyen03/poke-life/pull/14#issuecomment-7255960159

## QA Should-fix items: SF1 and SF2 (head `8575a12`)

Replies to the [QA review](https://github.com/KaneNguyen03/poke-life/pull/14#pullrequestreview-6102838136). Both items are fixed. `main` (#13) is merged in. The only conflict was `package-lock.json`, regenerated with npm: start from `main`'s lockfile, then `npm install`. CI is 7/7 green: https://github.com/KaneNguyen03/poke-life/actions/runs/46263101543 (`api`: 36/36).

### SF1: fixed in 5e0cb91 and 8575a12
Each case neutralises one constraint to `CHECK (true)` in the init migration and runs `test:int`.

On `32ff4b5`, all five stay green:
```
== order_lines_quantity_range -> "order_lines_quantity_range" CHECK (true)
      Tests  9 passed (9)
== users_email_lowercase -> "users_email_lowercase" CHECK (true)
      Tests  9 passed (9)
== products_kcal_only_for_sides -> "products_kcal_only_for_sides" CHECK (true)
      Tests  9 passed (9)
== product_ingredients_portions_range -> "product_ingredients_portions_range" CHECK (true)
      Tests  9 passed (9)
== orders_subtotal_vnd_nonneg -> "orders_subtotal_vnd_nonneg" CHECK (true)
      Tests  9 passed (9)
```
On `8575a12`, all 21 CHECKs fail on exactly their own case:
```
== users_email_lowercase -> CHECK (true): Tests 1 failed | 35 passed (36) | failing: users_email_lowercase
== ingredients_kcal_per_portion_nonneg -> CHECK (true): Tests 1 failed | 35 passed (36) | failing: ingredients_kcal_per_portion_nonneg
== ingredients_price_vnd_nonneg -> CHECK (true): Tests 1 failed | 35 passed (36) | failing: ingredients_price_vnd_nonneg
== ingredients_portion_grams_positive -> CHECK (true): Tests 1 failed | 35 passed (36) | failing: ingredients_portion_grams_positive
== ingredients_max_portions_range -> CHECK (true): Tests 2 failed | 34 passed (36) | failing: ingredients_max_portions_range
== products_price_vnd_nonneg -> CHECK (true): Tests 1 failed | 35 passed (36) | failing: products_price_vnd_nonneg
== products_kcal_nonneg -> CHECK (true): Tests 1 failed | 35 passed (36) | failing: products_kcal_nonneg
== products_kcal_only_for_sides -> CHECK (true): Tests 2 failed | 34 passed (36) | failing: products_kcal_only_for_sides
== product_ingredients_portions_range -> CHECK (true): Tests 2 failed | 34 passed (36) | failing: product_ingredients_portions_range
== orders_subtotal_vnd_nonneg -> CHECK (true): Tests 1 failed | 35 passed (36) | failing: orders_subtotal_vnd_nonneg
== orders_delivery_fee_vnd_nonneg -> CHECK (true): Tests 1 failed | 35 passed (36) | failing: orders_delivery_fee_vnd_nonneg
== orders_total_kcal_nonneg -> CHECK (true): Tests 1 failed | 35 passed (36) | failing: orders_total_kcal_nonneg
== orders_total_is_subtotal_plus_fee -> CHECK (true): Tests 1 failed | 35 passed (36) | failing: orders_total_is_subtotal_plus_fee
== order_lines_unit_price_vnd_nonneg -> CHECK (true): Tests 1 failed | 35 passed (36) | failing: order_lines_unit_price_vnd_nonneg
== order_lines_unit_kcal_nonneg -> CHECK (true): Tests 1 failed | 35 passed (36) | failing: order_lines_unit_kcal_nonneg
== order_lines_quantity_range -> CHECK (true): Tests 2 failed | 34 passed (36) | failing: order_lines_quantity_range
== order_lines_product_iff_product_kind -> CHECK (true): Tests 2 failed | 34 passed (36) | failing: order_lines_product_iff_product_kind
== order_line_ingredients_portions_range -> CHECK (true): Tests 2 failed | 34 passed (36) | failing: order_line_ingredients_portions_range
== order_line_ingredients_kcal_per_portion_nonneg -> CHECK (true): Tests 1 failed | 35 passed (36) | failing: order_line_ingredients_kcal_per_portion_nonneg
== order_line_ingredients_price_vnd_nonneg -> CHECK (true): Tests 1 failed | 35 passed (36) | failing: order_line_ingredients_price_vnd_nonneg
== payments_amount_vnd_nonneg -> CHECK (true): Tests 1 failed | 35 passed (36) | failing: payments_amount_vnd_nonneg
```
A later migration drops a CHECK. `migrate-diff` stays green, and the guard plus the rejection case fail:
```
$ cat prisma/migrations/20261201000000_drop_check/migration.sql
ALTER TABLE "users" DROP CONSTRAINT "users_email_lowercase";
$ npx prisma migrate deploy && npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code
Applying migration `20261129114534_init`
Applying migration `20261201000000_drop_check`
The following migration(s) have been applied:
All migrations have been successfully applied.
No difference detected.
exit=0
$ npm run test:int
     × the migrated database has exactly the CHECKs the design names 47ms
     × rejects a row that breaks users_email_lowercase 47ms
AssertionError: expected { Object (missing) } to deeply equal { missing: [] }
-   "missing": [],
+   "missing": [
    209|     expect({ missing: DESIGN_CHECKS.filter((name) => !present.includes…
    210|       missing: [],
      Tests  2 failed | 34 passed (36)
```
Note: while writing the cases I found that Prisma's default error text embeds the calling test's source, so a loose regex on the constraint name matched the test's own literal. The cases now match Postgres' `violates check constraint "<name>"`, and test clients use `errorFormat: 'minimal'`.

### SF2: fixed in 5e0cb91
The same bad line (`ALTER TABLE "no_such_table" …`) is appended to the init migration.

On `32ff4b5`: the error comes with 3 TypeErrors and 3 leaked schemas (the "before: 3" were left by an earlier failed run, which is the same bug):
```
test_ schemas before: 3
      1       Tests  1 passed | 8 skipped (9)
      2  FAIL  |int| prisma/seed/seed.int.test.ts > seed, dev profile
      2  FAIL  |int| prisma/seed/seed.int.test.ts > seed, prod profile
      2  FAIL  |int| src/modules/prisma/schema.int.test.ts > database constraints
      3 TypeError: Cannot read properties of undefined (reading 'drop')
      3 error: relation "no_such_table" does not exist
test_ schemas after: 6
```
On `8575a12`: the migration's own error, no TypeError, nothing left behind:
```
test_ schemas before: 0
      1       Tests  2 passed | 34 skipped (36)
      3      79|         const error = new TestMigrationError(migration, name, cause);
      1  FAIL  |int| prisma/seed/seed.int.test.ts > seed, dev profile
      1  FAIL  |int| prisma/seed/seed.int.test.ts > seed, prod profile
      1  FAIL  |int| src/modules/prisma/schema.int.test.ts [ src/modules/prisma/schema.int.test.ts ]
      3 TestMigrationError: Migration 20261129114534_init failed in test schema test_<id>: relation "no_such_table" does not exist
test_ schemas after: 0
```
The new `test/setup/test-schema.int.test.ts` fails against the old helper:
```
     × throws the migration's own error and drops the schema it created 98ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
      Tests  1 failed (1)
```

### Fresh clone of `8575a12`, as an agent without the docker group (sg fallback)
```
$ npm ci
found 0 vulnerabilities
$ npm run lint
exit=0
$ npm run typecheck
exit=0
$ npm test
      Tests  2 passed (2)
      Tests  191 passed (191)
      Tests  6 passed (6)
      Tests  1 passed (1)
$ npm run build
exit=0
$ id -nG
ubuntu adm cdrom sudo dip lxd
$ npm run db:reset
Applying migration `20261129114534_init`
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }
exit=0
$ scripts/docker.sh compose -f infra/compose.dev.yml exec db psql -U poke -c "select count(*) from ingredients"
 count 
-------
    20
(1 row)

$ npm run db:seed   # second run
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }
exit=0
$ npm run test:int -w @poke-life/api
 Test Files  4 passed (4)
      Tests  36 passed (36)
$ curl /api/v1/readyz
200 {"status":"ok"}
$ compose stop db; curl /api/v1/readyz
 Container poke-life-dev-db-1 Stopped 
503 {"status":"unavailable"}
$ npm run db:up; curl /api/v1/readyz
200 {"status":"ok"}
```


