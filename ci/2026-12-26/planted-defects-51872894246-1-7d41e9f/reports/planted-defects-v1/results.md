# planted defects (v1): 19/19 caught, 0 problems, 58 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| v1-c1-kcal-ignores-portions | 21 | `cd packages/domain && npx vitest run --passWithNoTests` | CAUGHT | 1.5 | FAIL  src/bowl.test.ts > quoteBowl properties > a valid selection has no violations, and kcal = Σ kcalPerPortion × portions [v1:C1] |
| v1-c2-custom-bowl-dropped | 47 | `npm test -w @poke-life/web -- src/features/checkout/order-body.test.ts --passWithNoTests` | CAUGHT | 0.9 | FAIL  src/features/checkout/order-body.test.ts > the order body > sends every cart line, the custom bowl included, with the total the page shows plus the delivery fee [v1:C2] |
| v1-c5-custom-bowl-product | 21 | `node scripts/guards/v1-checks.mjs` | CAUGHT | 0.0 | [v1:C5] FAIL: ProductKind is SIGNATURE_BOWL, SIDE, CUSTOM_BOWL, not SIGNATURE_BOWL, SIDE: a custom bowl would be a menu row |
| v1-c6-custom-flag-on-product | 21 | `node scripts/guards/v1-checks.mjs` | CAUGHT | 0.0 | [v1:C6] FAIL: Product has a custom-bowl field: isCustom    Boolean     @default(false) |
| v1-d3-customer-table | 21 | `node scripts/guards/v1-checks.mjs` | CAUGHT | 0.0 | [v1:D3] FAIL: a second account table beside User: Customer |
| v1-d5-any-order-transition | 21 | `cd packages/domain && npx vitest run --passWithNoTests` | CAUGHT | 2.2 | FAIL  src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors [v1:D5] > AWAITING_PAYMENT → PLACED by owner: allowed=false |
| v1-d5-payment-back-to-pending | 21 | `cd packages/domain && npx vitest run --passWithNoTests` | CAUGHT | 2.1 | FAIL  src/payment-status.test.ts > payment status pairs [v1:D5] > SUCCEEDED → PENDING: allowed=true |
| v1-d7-second-prisma-client | 21 | `node scripts/guards/v1-checks.mjs` | CAUGHT | 0.0 | [v1:D7] FAIL: a Prisma client or pool outside apps/api/src/modules/prisma/prisma.service.ts: apps/api/src/database/database.service.ts |
| v1-m1-ci-step-removed | 37 | `node scripts/guards/v1-checks.mjs` | CAUGHT | 0.0 | [v1:M1] FAIL: no step in `guards-selftest` runs exactly `node /tmp/guards/scripts/guards/no-exists-only-tests.mjs` |
| v1-m1-should-be-defined-test |  | `node scripts/guards/no-exists-only-tests.mjs` | CAUGHT | 0.1 | [v1:M1] FAIL apps/api/src/health/health.module.test.ts: only "exists" checks: 1x expect(...).toBeDefined() |
| v1-m3-boot-check-noop | 21 | `npm test -w @poke-life/api -- src/modules/http --passWithNoTests` | CAUGHT | 6.6 | FAIL  \|unit\| src/modules/http/http-foundation.test.ts > policy boot check > fails the boot on a route without a policy, and names it [v1:M3] |
| v1-m3-guard-allows-all | 21 | `npm test -w @poke-life/api -- src/modules/http --passWithNoTests` | CAUGHT | 6.4 | FAIL  \|unit\| src/modules/http/http-foundation.test.ts > validation and errors > answers unknown routes and policy failures with problem+json [v1:M3] |
| v1-m5-lint-fix-chain | 21 | `node scripts/guards/v1-checks.mjs` | CAUGHT | 0.0 | [v1:M5] FAIL: `npm run lint` rewrites files: apps/api/package.json "lint:fix": eslint . --fix |
| v1-m6-second-datastore | 21 | `node scripts/guards/v1-checks.mjs` | CAUGHT | 0.0 | [v1:M6] FAIL: a second data store: apps/api/package.json dependencies.mongoose |
| v1-s4-body-not-validated | 21 | `npm test -w @poke-life/api -- src/modules/http --passWithNoTests` | CAUGHT | 6.5 | FAIL  \|unit\| src/modules/http/http-foundation.test.ts > validation and errors > rejects an unknown body key with 400 VALIDATION_FAILED at its path [v1:S4] |
| v1-s4-no-schema-passes | 21 | `npm test -w @poke-life/api -- src/modules/http --passWithNoTests` | CAUGHT | 6.5 | FAIL  \|unit\| src/modules/http/http-foundation.test.ts > validation and errors > fails closed with 500 on a parameter that has no schema [v1:S4] |
| v1-s5-jwt-secret-fallback | 21 | `npm test -w @poke-life/api -- src/modules/config --passWithNoTests` | CAUGHT | 7.1 | FAIL  \|unit\| src/modules/config/config.test.ts > booting the API > exits non-zero and names JWT_SECRET when it is unset [v1:S5] |
| v1-s8-audit-commented-out | 21 | `node scripts/guards/v1-checks.mjs` | CAUGHT | 0.0 | [v1:S8] FAIL: no step in `audit` runs exactly `npm audit --omit=dev --audit-level=high` |
| v1-s8-audit-or-true | 21 | `node scripts/guards/v1-checks.mjs` | CAUGHT | 0.0 | [v1:S8] FAIL: no step in `audit` runs exactly `npm audit --omit=dev --audit-level=high` |

- p88-current-not-ignored: new in this change
- p88-deploy-cannot-resolve-names-no-command: new in this change
- p88-deploy-migration-status-unmapped: new in this change
- p88-deploy-restore-signals-not-ignored: new in this change
- p88-deploy-tunnel-start-in-terminal-group: new in this change
- p91-backup-impossible-date: new in this change
- p91-backup-no-db-wait: new in this change
- p91-job-failure-not-reported: new in this change
- p91-job-no-db-wait: new in this change
- p91-restore-incoming-without-force: new in this change
- p91-restore-open-session: new in this change
- p91-restore-report-interruptible: new in this change
- p91-sentry-follows-redirect: new in this change
- p99-deploy-db-start-status-unmapped: new in this change
- p99-deploy-pull-status-unmapped: new in this change
