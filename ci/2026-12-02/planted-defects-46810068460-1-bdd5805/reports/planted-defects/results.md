# planted defects (pr): 52/52 caught, 0 problems, 135 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p12-api-test-assertion-fails | 12 | `npm test -w @poke-life/api` | CAUGHT | 8.3 | FAIL  \|unit\| src/health/health.controller.test.ts > health without a database > GET /healthz returns 200 with status ok |
| p12-b1-prettier-checks-dist | 12 | `npm run build -w @poke-life/domain && npx prettier --check packages/domain` | CAUGHT | 1.6 | [warn] packages/domain/dist/assert-never.js |
| p12-b2-packages-resolve-dist-only | 12 | `npm run typecheck -w @poke-life/api` | CAUGHT | 3.6 | src/app.setup.int.test.ts(3,39): error TS2307: Cannot find module '@poke-life/contracts' or its corresponding type declarations. |
| p12-build-missing-css | 12 | `npm run build -w @poke-life/web` | CAUGHT | 0.4 | [UNRESOLVED_IMPORT] Could not resolve './missing.css' in src/main.tsx |
| p12-build-type-error-api-main | 12 | `npm run build -w @poke-life/contracts -w @poke-life/domain && npm run build -w @poke-life/api` | CAUGHT | 4.3 | src/main.ts(8,9): error TS2322: Type 'string' is not assignable to type 'number'. |
| p12-domain-test-assertion-fails | 12 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/assert-never.test.ts > assertNever > throws with the unexpected value in the message |
| p12-lint-any-web | 12 | `npm run lint -w @poke-life/web` | CAUGHT | 4.6 | 7:18  error  Unexpected any. Specify a different type                                     @typescript-eslint/no-explicit-any |
| p12-lint-unused-var | 12 | `npm run lint -w @poke-life/domain` | CAUGHT | 2.6 | 5:7  error  'unusedPlanted' is assigned a value but never used  @typescript-eslint/no-unused-vars |
| p12-prettier-ci-workflow | 12 | `npx prettier --check .github/workflows/ci.yml` | CAUGHT | 0.4 | [warn] .github/workflows/ci.yml |
| p12-prettier-format | 12 | `npx prettier --check packages/domain/src` | CAUGHT | 0.7 | [warn] packages/domain/src/index.ts |
| p12-sf1-web-tests-resolve-dist | 12 | `npm test -w @poke-life/web` | CAUGHT | 1.0 | Error: Failed to resolve entry for package "@poke-life/contracts". The package may have incorrect main/module/exports specified in its package.json. |
| p12-type-error-api | 12 | `npm run typecheck -w @poke-life/api` | CAUGHT | 3.8 | src/app.setup.ts(6,7): error TS2322: Type 'string' is not assignable to type 'number'. |
| p12-type-error-web | 12 | `npm run typecheck -w @poke-life/web` | CAUGHT | 2.1 | src/main.tsx(5,7): error TS2322: Type 'string' is not assignable to type 'number'. |
| p13-base-max-2 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.1 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > BASE: 1 + 1 is TOO_MANY |
| p13-cash-collected-dropped | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/payment-status.test.ts > nextPaymentStatus: every status × event > PENDING on CASH_COLLECTED → SUCCEEDED |
| p13-coverage-gate | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.1 | ERROR: Coverage for lines (87.03%) does not meet global threshold (95%) |
| p13-crunch-max-1 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > CRUNCH: 2 is allowed |
| p13-crunch-max-3 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.1 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > CRUNCH: 2 + 1 is TOO_MANY |
| p13-crunch-min-1 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.1 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > CRUNCH: 0 is allowed |
| p13-decline-becomes-void | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/payment-status.test.ts > nextPaymentStatus: every status × event > PENDING on CARD_DECLINED → FAILED |
| p13-duplicate-counted-twice | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > quoteBowl > rejects unknown, unavailable and duplicated ingredients |
| p13-fee-25000 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > quoteBowl > prices the plan bowl: 705 kcal, fee + Σ price × portions |
| p13-fee-ignores-rules | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > quoteBowl > uses the rules passed in |
| p13-initial-status-swapped | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/order-status.test.ts > initialOrderStatus > starts a card order awaiting payment and a cash order placed |
| p13-kcal-caps-portions-at-3 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > bowlKcal > totals a recipe that breaks order-time rules: unavailable, and above maxPortions |
| p13-kcal-ignores-portions | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > bowlKcal > totals a recipe that breaks order-time rules: unavailable, and above maxPortions |
| p13-kcal-off-by-one | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > bowlKcal > is 0 for no items |
| p13-kcal-skips-unknown-id | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > bowlKcal > throws on an id missing from the catalog |
| p13-kcal-sum-starts-at-1 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > bowlKcal > is 0 for no items |
| p13-kcal-unknown-id-is-zero | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > bowlKcal > throws on an id missing from the catalog |
| p13-owner-cancels-preparing | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.1 | FAIL  src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors [v1:D5] > PREPARING → CANCELLED by owner: allowed=false |
| p13-portion-integer-check-removed | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > quoteBowl > rejects 1.5 portions |
| p13-portion-max-plus-one | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > quoteBowl > rejects 4 portions |
| p13-portion-min-0 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > quoteBowl > rejects 0 portions |
| p13-price-ignores-portions | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > quoteBowl > prices the plan bowl: 705 kcal, fee + Σ price × portions |
| p13-protein-max-3 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > PROTEIN: 2 + 1 is TOO_MANY |
| p13-protein-min-0 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > PROTEIN: 1 - 1 is TOO_FEW |
| p13-quote-kcal-first-item-only | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > quoteBowl properties > does not depend on the order of the selection |
| p13-quote-kcal-zero | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > quoteBowl > prices the plan bowl: 705 kcal, fee + Σ price × portions |
| p13-reason-flag-dropped | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/order-status.test.ts > transitionRequiresReason > requires a reason only for the failed-delivery cancel |
| p13-refund-becomes-void | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/payment-status.test.ts > nextPaymentStatus: every status × event > SUCCEEDED on ORDER_CANCELLED → REFUNDED |
| p13-sauce-max-3 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > SAUCE: 2 + 1 is TOO_MANY |
| p13-sauce-min-0 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.1 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > SAUCE: 1 - 1 is TOO_FEW |
| p13-system-placing-given-to-admin | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors [v1:D5] > AWAITING_PAYMENT → PLACED by admin: allowed=false |
| p13-topping-max-4 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > TOPPING: 5 is allowed |
| p13-topping-max-6 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > TOPPING: 5 + 1 is TOO_MANY |
| p13-transition-flipped | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors [v1:D5] > PLACED → PREPARING by admin: allowed=true |
| p13-unavailable-allowed | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.0 | FAIL  src/bowl.test.ts > quoteBowl > rejects unknown, unavailable and duplicated ingredients |
| p14-database-url-default | 14 | `npm test -w @poke-life/api -- src/modules/config -t parseEnv` | CAUGHT | 5.6 | FAIL  \|unit\| src/modules/config/config.test.ts > parseEnv > names every missing variable |
| p14-jwt-secret-default | 14 | `npm test -w @poke-life/api -- src/modules/config -t parseEnv` | CAUGHT | 5.6 | FAIL  \|unit\| src/modules/config/config.test.ts > parseEnv > names every missing variable |
| p14-jwt-secret-optional | 14 | `npm test -w @poke-life/api -- src/modules/config -t parseEnv` | CAUGHT | 5.7 | FAIL  \|unit\| src/modules/config/config.test.ts > parseEnv > names every missing variable |
| p14-readyz-always-ok | 14 | `npm test -w @poke-life/api` | CAUGHT | 8.3 | FAIL  \|unit\| src/health/health.controller.test.ts > health without a database > GET /readyz returns 503 when the database does not answer |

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
