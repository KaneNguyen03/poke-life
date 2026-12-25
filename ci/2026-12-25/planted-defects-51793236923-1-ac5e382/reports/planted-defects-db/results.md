# planted defects (db): 21/21 caught, 0 problems, 67 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p14-check-email-allows-poke | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 1.6 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks users_email_lowercase |
| p14-check-email-lowercase-dropped | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 1.2 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks users_email_lowercase |
| p14-check-kcal-only-for-sides-dropped | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 1.2 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks products_kcal_only_for_sides |
| p14-check-max-portions-from-0 | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 1.1 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks ingredients_max_portions_range |
| p14-check-quantity-max-200 | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 1.1 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks order_lines_quantity_range |
| p14-check-quantity-range-widened | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 1.1 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks order_lines_quantity_range |
| p14-check-recipe-portions-dropped | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 1.1 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks product_ingredients_portions_range |
| p14-check-subtotal-nonneg-dropped | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 1.2 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks orders_subtotal_vnd_nonneg |
| p14-check-total-at-least-subtotal | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 1.1 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks orders_total_is_subtotal_plus_fee |
| p14-check-total-dropped | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 1.1 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks orders_total_is_subtotal_plus_fee |
| p14-recipe-ingredient-cascade | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 1.1 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > delete rules (design §5.2) > rejects deleting an ingredient used in a recipe (Restrict) |
| p14-seed-admin-email-not-lowercased | 14 | `npm run test:int -w @poke-life/api -- prisma/seed` | CAUGHT | 4.9 | FAIL  \|int\| prisma/seed/seed.int.test.ts > seed, prod profile > creates the catalog and the real admin, and no @dev.poke users |
| p14-seed-ingredient-removed | 14 | `npm run test:int -w @poke-life/api -- prisma/seed` | CAUGHT | 2.4 | FAIL  \|int\| prisma/seed/seed.int.test.ts > seed, dev profile > creates 20 ingredients, 6 signature bowls, 4 sides and the two development accounts |
| p14-seed-prod-admin-plaintext | 14 | `npm run test:int -w @poke-life/api -- prisma/seed` | CAUGHT | 4.9 | FAIL  \|int\| prisma/seed/seed.int.test.ts > seed, prod profile > creates the catalog and the real admin, and no @dev.poke users |
| p14-seed-prod-creates-dev-accounts | 14 | `npm run test:int -w @poke-life/api -- prisma/seed` | CAUGHT | 5.0 | FAIL  \|int\| prisma/seed/seed.int.test.ts > seed, prod profile > creates the catalog and the real admin, and no @dev.poke users |
| p14-seed-random-ids | 14 | `npm run test:int -w @poke-life/api -- prisma/seed` | CAUGHT | 3.0 | FAIL  \|int\| prisma/seed/seed.int.test.ts > seed, dev profile > is idempotent: a second run leaves ids, counts and password hashes unchanged |
| p14-seed-rehash-on-rerun | 14 | `npm run test:int -w @poke-life/api -- prisma/seed` | CAUGHT | 4.9 | FAIL  \|int\| prisma/seed/seed.int.test.ts > seed, dev profile > is idempotent: a second run leaves ids, counts and password hashes unchanged |
| p14-seed-salmon-181 | 14 | `npm run test:int -w @poke-life/api -- prisma/seed` | CAUGHT | 4.9 | FAIL  \|int\| prisma/seed/seed.int.test.ts > seed, dev profile > keeps the figures the plan scenarios use |
| p14-seed-user-create-not-upsert | 14 | `npm run test:int -w @poke-life/api -- prisma/seed` | CAUGHT | 4.8 | FAIL  \|int\| prisma/seed/seed.int.test.ts > seed, dev profile > is idempotent: a second run leaves ids, counts and password hashes unchanged |
| v1-s2-logout-revokes-everyone | 21 | `npm run test:int -w @poke-life/api -- src/modules/auth/auth.int.test.ts --passWithNoTests` | CAUGHT | 3.4 | FAIL  \|int\| src/modules/auth/auth.int.test.ts > auth: session slots and refresh rotation > logout revokes only the caller’s family in the caller’s slot (regression test for v1 S2) [v1:S2] |
| v1-s3-simulate-anyones-order | 44 | `npm run test:int -w @poke-life/api -- test/payments/payments.simulate.int.test.ts --passWithNoTests` | CAUGHT | 2.0 | FAIL  \|int\| test/payments/payments.simulate.int.test.ts > POST /payments/:orderId/simulate > simulating someone else’s order returns 404 and leaves its order, events and payment as they were [v1:S3] |

- p88-compose-no-ip-range: new in this change
- p88-deploy-no-lock: new in this change
- p88-deploy-padded-key: new in this change
- p88-deploy-restore-second-signal: new in this change
- p88-deploy-signal-after-ready: new in this change
- p88-deploy-signal-status: new in this change
- p88-deploy-traps-after-migration: new in this change
