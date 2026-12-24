# planted defects (pr): 39/39 caught, 0 problems, 396 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p12-domain-test-assertion-fails | 12 | `npm test -w @poke-life/domain` | CAUGHT | 8.2 | FAIL  src/assert-never.test.ts > assertNever > throws with the unexpected value in the message |
| p13-base-max-2 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 9.4 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > BASE: 1 + 1 is TOO_MANY |
| p13-cash-collected-dropped | 13 | `npm test -w @poke-life/domain` | CAUGHT | 10.1 | FAIL  src/payment-status.test.ts > nextPaymentStatus: every status × event > PENDING on CASH_COLLECTED → SUCCEEDED |
| p13-coverage-gate | 13 | `npm test -w @poke-life/domain` | CAUGHT | 24.6 | ERROR: Coverage for lines (94.53%) does not meet global threshold (95%) |
| p13-crunch-max-1 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 14.2 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > CRUNCH: 2 is allowed |
| p13-crunch-max-3 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 17.6 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > CRUNCH: 2 + 1 is TOO_MANY |
| p13-crunch-min-1 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 9.8 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > CRUNCH: 0 is allowed |
| p13-decline-becomes-void | 13 | `npm test -w @poke-life/domain` | CAUGHT | 15.4 | FAIL  src/payment-status.test.ts > nextPaymentStatus: every status × event > PENDING on CARD_DECLINED → FAILED |
| p13-duplicate-counted-twice | 13 | `npm test -w @poke-life/domain` | CAUGHT | 15.5 | FAIL  src/bowl.test.ts > quoteBowl > rejects unknown, unavailable and duplicated ingredients |
| p13-fee-25000 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 13.0 | FAIL  src/bowl.test.ts > quoteBowl > prices the plan bowl: 705 kcal, fee + Σ price × portions |
| p13-fee-ignores-rules | 13 | `npm test -w @poke-life/domain` | CAUGHT | 12.7 | FAIL  src/bowl.test.ts > quoteBowl > uses the rules passed in |
| p13-initial-status-swapped | 13 | `npm test -w @poke-life/domain` | CAUGHT | 8.9 | FAIL  src/order-status.test.ts > initialOrderStatus > starts a card order awaiting payment and a cash order placed |
| p13-kcal-caps-portions-at-3 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 8.4 | FAIL  src/bowl.test.ts > bowlKcal > totals a recipe that breaks order-time rules: unavailable, and above maxPortions |
| p13-kcal-ignores-portions | 13 | `npm test -w @poke-life/domain` | CAUGHT | 4.4 | FAIL  src/bowl.test.ts > bowlKcal > totals a recipe that breaks order-time rules: unavailable, and above maxPortions |
| p13-kcal-off-by-one | 13 | `npm test -w @poke-life/domain` | CAUGHT | 4.9 | FAIL  src/bowl.test.ts > bowlKcal > is 0 for no items |
| p13-kcal-skips-unknown-id | 13 | `npm test -w @poke-life/domain` | CAUGHT | 8.3 | FAIL  src/bowl.test.ts > bowlKcal > throws on an id missing from the catalog |
| p13-kcal-sum-starts-at-1 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 5.7 | FAIL  src/bowl.test.ts > bowlKcal > is 0 for no items |
| p13-kcal-unknown-id-is-zero | 13 | `npm test -w @poke-life/domain` | CAUGHT | 7.3 | FAIL  src/bowl.test.ts > bowlKcal > throws on an id missing from the catalog |
| p13-owner-cancels-preparing | 13 | `npm test -w @poke-life/domain` | CAUGHT | 9.2 | FAIL  src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors [v1:D5] > PREPARING → CANCELLED by owner: allowed=false |
| p13-portion-integer-check-removed | 13 | `npm test -w @poke-life/domain` | CAUGHT | 8.2 | FAIL  src/bowl.test.ts > quoteBowl > rejects 1.5 portions |
| p13-portion-max-plus-one | 13 | `npm test -w @poke-life/domain` | CAUGHT | 8.3 | FAIL  src/bowl.test.ts > quoteBowl > rejects 4 portions |
| p13-portion-min-0 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 8.4 | FAIL  src/bowl.test.ts > quoteBowl > rejects 0 portions |
| p13-price-ignores-portions | 13 | `npm test -w @poke-life/domain` | CAUGHT | 7.6 | FAIL  src/bowl.test.ts > quoteBowl > prices the plan bowl: 705 kcal, fee + Σ price × portions |
| p13-protein-max-3 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 7.2 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > PROTEIN: 2 + 1 is TOO_MANY |
| p13-protein-min-0 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 10.4 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > PROTEIN: 1 - 1 is TOO_FEW |
| p13-quote-kcal-first-item-only | 13 | `npm test -w @poke-life/domain` | CAUGHT | 2.9 | FAIL  src/bowl.test.ts > quoteBowl properties > does not depend on the order of the selection |
| p13-quote-kcal-zero | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.0 | FAIL  src/bowl.test.ts > quoteBowl > prices the plan bowl: 705 kcal, fee + Σ price × portions |
| p13-reason-flag-dropped | 13 | `npm test -w @poke-life/domain` | CAUGHT | 7.8 | FAIL  src/order-status.test.ts > transitionRequiresReason > requires a reason only for the failed-delivery cancel |
| p13-refund-becomes-void | 13 | `npm test -w @poke-life/domain` | CAUGHT | 14.2 | FAIL  src/payment-status.test.ts > nextPaymentStatus: every status × event > SUCCEEDED on ORDER_CANCELLED → REFUNDED |
| p13-sauce-max-3 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 9.9 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > SAUCE: 2 + 1 is TOO_MANY |
| p13-sauce-min-0 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 9.7 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > SAUCE: 1 - 1 is TOO_FEW |
| p13-system-placing-given-to-admin | 13 | `npm test -w @poke-life/domain` | CAUGHT | 8.6 | FAIL  src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors [v1:D5] > AWAITING_PAYMENT → PLACED by admin: allowed=false |
| p13-topping-max-4 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 10.0 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > TOPPING: 5 is allowed |
| p13-topping-max-6 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 11.8 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > TOPPING: 5 + 1 is TOO_MANY |
| p13-transition-flipped | 13 | `npm test -w @poke-life/domain` | CAUGHT | 13.5 | FAIL  src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors [v1:D5] > PLACED → PREPARING by admin: allowed=true |
| p13-unavailable-allowed | 13 | `npm test -w @poke-life/domain` | CAUGHT | 12.3 | FAIL  src/bowl.test.ts > quoteBowl > rejects unknown, unavailable and duplicated ingredients |
| v1-c1-kcal-ignores-portions | 21 | `cd packages/domain && npx vitest run --passWithNoTests` | CAUGHT | 4.2 | FAIL  src/bowl.test.ts > quoteBowl properties > a valid selection has no violations, and kcal = Σ kcalPerPortion × portions [v1:C1] |
| v1-d5-any-order-transition | 21 | `cd packages/domain && npx vitest run --passWithNoTests` | CAUGHT | 3.8 | FAIL  src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors [v1:D5] > AWAITING_PAYMENT → PLACED by owner: allowed=false |
| v1-d5-payment-back-to-pending | 21 | `cd packages/domain && npx vitest run --passWithNoTests` | CAUGHT | 3.7 | FAIL  src/payment-status.test.ts > payment status pairs [v1:D5] > SUCCEEDED → PENDING: allowed=true |
