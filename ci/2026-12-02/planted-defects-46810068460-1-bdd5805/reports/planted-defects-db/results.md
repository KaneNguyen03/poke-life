# planted defects (db): 20/20 caught, 0 problems, 29 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p14-check-email-allows-poke | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 1.0 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks users_email_lowercase |
| p14-check-email-lowercase-dropped | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 0.9 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks users_email_lowercase |
| p14-check-kcal-only-for-sides-dropped | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 1.0 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks products_kcal_only_for_sides |
| p14-check-max-portions-from-0 | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 1.0 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks ingredients_max_portions_range |
| p14-check-quantity-max-200 | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 0.9 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks order_lines_quantity_range |
| p14-check-quantity-range-widened | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 0.9 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks order_lines_quantity_range |
| p14-check-recipe-portions-dropped | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 1.0 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks product_ingredients_portions_range |
| p14-check-subtotal-nonneg-dropped | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 0.9 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks orders_subtotal_vnd_nonneg |
| p14-check-total-at-least-subtotal | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 0.9 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks orders_total_is_subtotal_plus_fee |
| p14-check-total-dropped | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 1.1 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > CHECK constraints (design §5.3) > rejects a row that breaks orders_total_is_subtotal_plus_fee |
| p14-recipe-ingredient-cascade | 14 | `npm run test:int -w @poke-life/api -- src/modules/prisma` | CAUGHT | 1.0 | FAIL  \|int\| src/modules/prisma/schema.int.test.ts > delete rules (design §5.2) > rejects deleting an ingredient used in a recipe (Restrict) |
| p14-seed-admin-email-not-lowercased | 14 | `npm run test:int -w @poke-life/api -- prisma/seed` | CAUGHT | 1.6 | FAIL  \|int\| prisma/seed/seed.int.test.ts > seed, prod profile > creates the catalog and the real admin, and no @dev.poke users |
| p14-seed-ingredient-removed | 14 | `npm run test:int -w @poke-life/api -- prisma/seed` | CAUGHT | 1.3 | FAIL  \|int\| prisma/seed/seed.int.test.ts > seed, dev profile > creates 20 ingredients, 6 signature bowls, 4 sides and the two development accounts |
| p14-seed-prod-admin-plaintext | 14 | `npm run test:int -w @poke-life/api -- prisma/seed` | CAUGHT | 1.5 | FAIL  \|int\| prisma/seed/seed.int.test.ts > seed, prod profile > creates the catalog and the real admin, and no @dev.poke users |
| p14-seed-prod-creates-dev-accounts | 14 | `npm run test:int -w @poke-life/api -- prisma/seed` | CAUGHT | 1.7 | FAIL  \|int\| prisma/seed/seed.int.test.ts > seed, prod profile > creates the catalog and the real admin, and no @dev.poke users |
| p14-seed-random-ids | 14 | `npm run test:int -w @poke-life/api -- prisma/seed` | CAUGHT | 1.3 | FAIL  \|int\| prisma/seed/seed.int.test.ts > seed, dev profile > is idempotent: a second run leaves ids, counts and password hashes unchanged |
| p14-seed-rehash-on-rerun | 14 | `npm run test:int -w @poke-life/api -- prisma/seed` | CAUGHT | 1.5 | FAIL  \|int\| prisma/seed/seed.int.test.ts > seed, dev profile > is idempotent: a second run leaves ids, counts and password hashes unchanged |
| p14-seed-salmon-181 | 14 | `npm run test:int -w @poke-life/api -- prisma/seed` | CAUGHT | 1.5 | FAIL  \|int\| prisma/seed/seed.int.test.ts > seed, dev profile > keeps the figures the plan scenarios use |
| p14-seed-user-create-not-upsert | 14 | `npm run test:int -w @poke-life/api -- prisma/seed` | CAUGHT | 1.4 | FAIL  \|int\| prisma/seed/seed.int.test.ts > seed, dev profile > is idempotent: a second run leaves ids, counts and password hashes unchanged |
| v1-s2-logout-revokes-everyone | 21 | `npm run test:int -w @poke-life/api -- src/modules/auth/auth.int.test.ts -t '\[v1:S2\]'` | CAUGHT | 1.5 | FAIL  \|int\| src/modules/auth/auth.int.test.ts > auth: session slots and refresh rotation > logout revokes only the caller’s family in the caller’s slot (regression test for v1 S2) [v1:S2] |

- v1-c1-kcal-ignores-portions: new in this change
- v1-c5-custom-bowl-product: new in this change
- v1-c6-custom-flag-on-product: new in this change
- v1-d3-customer-table: new in this change
- v1-d5-any-order-transition: new in this change
- v1-d5-payment-back-to-pending: new in this change
- v1-d7-second-prisma-client: new in this change
- v1-m3-boot-check-noop: new in this change
- v1-m3-guard-allows-all: new in this change
- v1-m5-lint-fix-chain: new in this change
- v1-m6-second-datastore: new in this change
- v1-s2-logout-revokes-everyone: new in this change
- v1-s4-body-not-validated: new in this change
- v1-s4-no-schema-passes: new in this change
- v1-s5-jwt-secret-fallback: new in this change
- v1-s8-audit-commented-out: new in this change
- v1-s8-audit-or-true: new in this change
