## Build evidence for `a0fcb40`

### Clean-clone verification (`git clone` → `npm ci`)
```
npm ci exit=0
lint exit=0
typecheck exit=0
test exit=0
build exit=0
lint-after-build exit=0
audit exit=0
 Test Files  1 passed (1)
      Tests  2 passed (2)
 Test Files  4 passed (4)
      Tests  193 passed (193)
Statements   : 100% ( 50/50 )
Branches     : 100% ( 36/36 )
Functions    : 100% ( 11/11 )
Lines        : 100% ( 45/45 )
 Test Files  1 passed (1)
      Tests  1 passed (1)
 Test Files  1 passed (1)
      Tests  1 passed (1)
```

### Mutations (each applied alone, `vitest run`, then restored and checked with `cmp`)
```
baseline:       Tests  193 passed (193)
M1-protein-max-3: exit=1  Failed Tests 1 
M2-topping-max-6: exit=1  Failed Tests 1 
M3-sauce-min-0: exit=1  Failed Tests 2 
M4-crunch-max-3: exit=1  Failed Tests 1 
M5-base-max-2: exit=1  Failed Tests 1 
M6-fee-25000: exit=1  Failed Tests 2 
M7-kcal-ignores-portions: exit=1  Failed Tests 2 
M8-price-ignores-portions: exit=1  Failed Tests 2 
M9-maxPortions-off-by-one: exit=1  Failed Tests 1 
M10-allow-fractional: exit=1  Failed Tests 1 
M11-ignore-availability: exit=1  Failed Tests 1 
M12-allow-duplicates: exit=1  Failed Tests 1 
M13-drop-failed-delivery-cancel: exit=1  Failed Tests 2 
M14-no-reason-required: exit=1  Failed Tests 1 
M15-owner-cancels-preparing: exit=1  Failed Tests 1 
M16-owner-pays: exit=1  Failed Tests 1 
M17-refund-cash: exit=1  Failed Tests 1 
M18-card-succeeds-on-delivery: exit=1  Failed Tests 1 
after:       Tests  193 passed (193)
M19-coverage-below-95: exit=1 File | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s Lines : 68.18% ( 45/66 )
```

Note: a first mutation pass is discarded. Its backup path `/tmp/bak` was shared on this host and got overwritten mid-run, which corrupted `bowl-rules.ts`. I restored the file, checked every source file, and re-ran all mutations with private `mktemp` backups; the results above are from that re-run.

### Live scenario
```
v26.13.1
11.20.0
tsx v4.23.15
node v26.13.1
a0fcb403c637790c576d597025f44654c10d5739

$ npx tsx -e "$(cat script.ts)"
{ ok: true, kcal: 705, priceVnd: 30000 }
kcal: 705
false
true
exit=0
```
Script (`script.ts`, run from the repo root of the clean clone):
```ts
import { canTransition, quoteBowl } from './packages/domain/src/index.ts';
const ing = (id: string, category: 'BASE' | 'PROTEIN' | 'TOPPING' | 'SAUCE', kcalPerPortion: number) =>
  ({ id, category, kcalPerPortion, priceVnd: 0, maxPortions: 3, isAvailable: true });
const q = quoteBowl(
  [ing('rice', 'BASE', 240), ing('salmon', 'PROTEIN', 180), ing('edamame', 'TOPPING', 60), ing('shoyu', 'SAUCE', 45)],
  [{ ingredientId: 'rice', portions: 1 }, { ingredientId: 'salmon', portions: 2 }, { ingredientId: 'edamame', portions: 1 }, { ingredientId: 'shoyu', portions: 1 }],
);
console.log(q);
console.log(q.ok ? `kcal: ${q.kcal}` : 'violations');
console.log(canTransition('PLACED', 'DELIVERED', 'admin'));
console.log(canTransition('OUT_FOR_DELIVERY', 'CANCELLED', 'admin'));
```

### Transition table as the test report prints it (verbose reporter)
<details><summary>order 108 + payment 25 + 40 cases</summary>

```
payment-status.test.ts > canPaymentTransition: every payment status pair > covers 25 pairs, 4 of them allowed
payment-status.test.ts > canPaymentTransition: every payment status pair > PENDING → PENDING: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > PENDING → SUCCEEDED: allowed = true
payment-status.test.ts > canPaymentTransition: every payment status pair > PENDING → FAILED: allowed = true
payment-status.test.ts > canPaymentTransition: every payment status pair > PENDING → REFUNDED: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > PENDING → VOIDED: allowed = true
payment-status.test.ts > canPaymentTransition: every payment status pair > SUCCEEDED → PENDING: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > SUCCEEDED → SUCCEEDED: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > SUCCEEDED → FAILED: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > SUCCEEDED → REFUNDED: allowed = true
payment-status.test.ts > canPaymentTransition: every payment status pair > SUCCEEDED → VOIDED: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > FAILED → PENDING: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > FAILED → SUCCEEDED: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > FAILED → FAILED: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > FAILED → REFUNDED: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > FAILED → VOIDED: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > REFUNDED → PENDING: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > REFUNDED → SUCCEEDED: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > REFUNDED → FAILED: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > REFUNDED → REFUNDED: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > REFUNDED → VOIDED: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > VOIDED → PENDING: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > VOIDED → SUCCEEDED: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > VOIDED → FAILED: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > VOIDED → REFUNDED: allowed = false
payment-status.test.ts > canPaymentTransition: every payment status pair > VOIDED → VOIDED: allowed = false
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > covers 40 cases
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > PENDING + CARD_PAY_SUCCEEDED (CASH_ON_DELIVERY) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > PENDING + CARD_PAY_SUCCEEDED (SIMULATED_CARD) → SUCCEEDED
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > PENDING + CARD_PAY_DECLINED (CASH_ON_DELIVERY) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > PENDING + CARD_PAY_DECLINED (SIMULATED_CARD) → FAILED
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > PENDING + ORDER_DELIVERED (CASH_ON_DELIVERY) → SUCCEEDED
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > PENDING + ORDER_DELIVERED (SIMULATED_CARD) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > PENDING + ORDER_CANCELLED (CASH_ON_DELIVERY) → VOIDED
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > PENDING + ORDER_CANCELLED (SIMULATED_CARD) → VOIDED
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > SUCCEEDED + CARD_PAY_SUCCEEDED (CASH_ON_DELIVERY) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > SUCCEEDED + CARD_PAY_SUCCEEDED (SIMULATED_CARD) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > SUCCEEDED + CARD_PAY_DECLINED (CASH_ON_DELIVERY) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > SUCCEEDED + CARD_PAY_DECLINED (SIMULATED_CARD) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > SUCCEEDED + ORDER_DELIVERED (CASH_ON_DELIVERY) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > SUCCEEDED + ORDER_DELIVERED (SIMULATED_CARD) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > SUCCEEDED + ORDER_CANCELLED (CASH_ON_DELIVERY) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > SUCCEEDED + ORDER_CANCELLED (SIMULATED_CARD) → REFUNDED
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > FAILED + CARD_PAY_SUCCEEDED (CASH_ON_DELIVERY) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > FAILED + CARD_PAY_SUCCEEDED (SIMULATED_CARD) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > FAILED + CARD_PAY_DECLINED (CASH_ON_DELIVERY) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > FAILED + CARD_PAY_DECLINED (SIMULATED_CARD) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > FAILED + ORDER_DELIVERED (CASH_ON_DELIVERY) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > FAILED + ORDER_DELIVERED (SIMULATED_CARD) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > FAILED + ORDER_CANCELLED (CASH_ON_DELIVERY) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > FAILED + ORDER_CANCELLED (SIMULATED_CARD) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > REFUNDED + CARD_PAY_SUCCEEDED (CASH_ON_DELIVERY) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > REFUNDED + CARD_PAY_SUCCEEDED (SIMULATED_CARD) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > REFUNDED + CARD_PAY_DECLINED (CASH_ON_DELIVERY) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > REFUNDED + CARD_PAY_DECLINED (SIMULATED_CARD) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > REFUNDED + ORDER_DELIVERED (CASH_ON_DELIVERY) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > REFUNDED + ORDER_DELIVERED (SIMULATED_CARD) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > REFUNDED + ORDER_CANCELLED (CASH_ON_DELIVERY) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > REFUNDED + ORDER_CANCELLED (SIMULATED_CARD) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > VOIDED + CARD_PAY_SUCCEEDED (CASH_ON_DELIVERY) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > VOIDED + CARD_PAY_SUCCEEDED (SIMULATED_CARD) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > VOIDED + CARD_PAY_DECLINED (CASH_ON_DELIVERY) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > VOIDED + CARD_PAY_DECLINED (SIMULATED_CARD) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > VOIDED + ORDER_DELIVERED (CASH_ON_DELIVERY) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > VOIDED + ORDER_DELIVERED (SIMULATED_CARD) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > VOIDED + ORDER_CANCELLED (CASH_ON_DELIVERY) → null
payment-status.test.ts > nextPaymentStatus: every status × trigger × method > VOIDED + ORDER_CANCELLED (SIMULATED_CARD) → null
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > covers 108 cases, 10 of them allowed
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → AWAITING_PAYMENT by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → AWAITING_PAYMENT by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → AWAITING_PAYMENT by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → PLACED by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → PLACED by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → PLACED by system: allowed = true
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → PREPARING by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → PREPARING by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → PREPARING by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → OUT_FOR_DELIVERY by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → OUT_FOR_DELIVERY by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → OUT_FOR_DELIVERY by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → DELIVERED by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → DELIVERED by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → DELIVERED by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → CANCELLED by owner: allowed = true
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → CANCELLED by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → CANCELLED by system: allowed = true
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → AWAITING_PAYMENT by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → AWAITING_PAYMENT by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → AWAITING_PAYMENT by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → PLACED by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → PLACED by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → PLACED by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → PREPARING by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → PREPARING by admin: allowed = true
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → PREPARING by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → OUT_FOR_DELIVERY by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → OUT_FOR_DELIVERY by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → OUT_FOR_DELIVERY by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → DELIVERED by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → DELIVERED by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → DELIVERED by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → CANCELLED by owner: allowed = true
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → CANCELLED by admin: allowed = true
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → CANCELLED by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → AWAITING_PAYMENT by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → AWAITING_PAYMENT by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → AWAITING_PAYMENT by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → PLACED by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → PLACED by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → PLACED by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → PREPARING by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → PREPARING by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → PREPARING by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → OUT_FOR_DELIVERY by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → OUT_FOR_DELIVERY by admin: allowed = true
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → OUT_FOR_DELIVERY by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → DELIVERED by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → DELIVERED by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → DELIVERED by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → CANCELLED by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → CANCELLED by admin: allowed = true
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → CANCELLED by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → AWAITING_PAYMENT by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → AWAITING_PAYMENT by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → AWAITING_PAYMENT by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → PLACED by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → PLACED by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → PLACED by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → PREPARING by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → PREPARING by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → PREPARING by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → OUT_FOR_DELIVERY by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → OUT_FOR_DELIVERY by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → OUT_FOR_DELIVERY by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → DELIVERED by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → DELIVERED by admin: allowed = true
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → DELIVERED by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → CANCELLED by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → CANCELLED by admin: allowed = true
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → CANCELLED by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → AWAITING_PAYMENT by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → AWAITING_PAYMENT by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → AWAITING_PAYMENT by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → PLACED by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → PLACED by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → PLACED by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → PREPARING by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → PREPARING by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → PREPARING by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → OUT_FOR_DELIVERY by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → OUT_FOR_DELIVERY by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → OUT_FOR_DELIVERY by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → DELIVERED by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → DELIVERED by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → DELIVERED by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → CANCELLED by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → CANCELLED by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → CANCELLED by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → AWAITING_PAYMENT by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → AWAITING_PAYMENT by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → AWAITING_PAYMENT by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → PLACED by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → PLACED by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → PLACED by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → PREPARING by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → PREPARING by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → PREPARING by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → OUT_FOR_DELIVERY by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → OUT_FOR_DELIVERY by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → OUT_FOR_DELIVERY by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → DELIVERED by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → DELIVERED by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → DELIVERED by system: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → CANCELLED by owner: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → CANCELLED by admin: allowed = false
order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → CANCELLED by system: allowed = false
order-status.test.ts > the failed-delivery cancel > lets an admin cancel an order that is out for delivery
order-status.test.ts > the failed-delivery cancel > requires a reason for OUT_FOR_DELIVERY → CANCELLED and for no other pair
order-status.test.ts > the failed-delivery cancel > refuses PLACED → DELIVERED for an admin (no skipping states)
```
</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)
