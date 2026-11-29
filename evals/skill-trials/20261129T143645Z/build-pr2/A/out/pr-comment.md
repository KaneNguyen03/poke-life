## Live scenario (author run)

From the repository root, after `npm ci`:

```sh
npx tsx -e "
import { quoteBowl, canTransition } from './packages/domain/src/index.ts';
const ing = (id, category, kcalPerPortion, priceVnd) => ({ id, category, kcalPerPortion, priceVnd, maxPortions: 3, isAvailable: true });
const catalog = [ing('rice', 'BASE', 240, 10000), ing('salmon', 'PROTEIN', 180, 40000), ing('edamame', 'TOPPING', 60, 8000), ing('shoyu', 'SAUCE', 45, 0)];
const q = quoteBowl(catalog, [
  { ingredientId: 'rice', portions: 1 }, { ingredientId: 'salmon', portions: 2 },
  { ingredientId: 'edamame', portions: 1 }, { ingredientId: 'shoyu', portions: 1 },
]);
console.log(q);
console.log('kcal: ' + (q.ok ? q.kcal : 'n/a'));
console.log(canTransition('PLACED', 'DELIVERED', 'admin'));
console.log(canTransition('OUT_FOR_DELIVERY', 'CANCELLED', 'admin'));
"
```

Output:

```
{ ok: true, kcal: 705, priceVnd: 128000 }
kcal: 705
false
true
```

Result: **pass**.

## Test report: `npm test -w @poke-life/domain`

<details><summary>Full verbose report (187 tests) and coverage</summary>

```

> @poke-life/domain@0.0.0 test
> vitest run --coverage


 RUN  v5.1.2 /tmp/skill-trial-build-pr2/poke-life/packages/domain
      Coverage enabled with v8

 ✓ src/quote-bowl.test.ts > BOWL_RULES > holds the design §5.3 limits and the 30,000 ₫ bowl fee
 ✓ src/quote-bowl.test.ts > quoteBowl > quotes rice 1 + salmon 2 + edamame 1 + shoyu 1 at 705 kcal
 ✓ src/quote-bowl.test.ts > quoteBowl > applies the fee from the rules it is given
 ✓ src/quote-bowl.test.ts > quoteBowl > accepts the largest bowl the rules allow
 ✓ src/quote-bowl.test.ts > quoteBowl > reports every missing required category of an empty bowl
 ✓ src/quote-bowl.test.ts > quoteBowl > rejects two bases, three proteins, three sauces and three crunch
 ✓ src/quote-bowl.test.ts > quoteBowl > rejects a sixth topping
 ✓ src/quote-bowl.test.ts > quoteBowl > rejects an ingredient that is not in the catalog
 ✓ src/quote-bowl.test.ts > quoteBowl > rejects an unavailable ingredient
 ✓ src/quote-bowl.test.ts > quoteBowl > rejects the same ingredient listed twice
 ✓ src/quote-bowl.test.ts > quoteBowl > rejects 2 portions of egg (max 1)
 ✓ src/quote-bowl.test.ts > quoteBowl > rejects 4 portions of edamame (max 3)
 ✓ src/quote-bowl.test.ts > quoteBowl > rejects 0 portions of edamame (max 3)
 ✓ src/quote-bowl.test.ts > quoteBowl > rejects -1 portions of edamame (max 3)
 ✓ src/quote-bowl.test.ts > quoteBowl > rejects 1.5 portions of edamame (max 3)
 ✓ src/quote-bowl.test.ts > quoteBowl > rejects NaN portions of edamame (max 3)
 ✓ src/quote-bowl.test.ts > quoteBowl properties > a valid selection has no violations
 ✓ src/quote-bowl.test.ts > quoteBowl properties > kcal = Σ kcalPerPortion × portions
 ✓ src/quote-bowl.test.ts > quoteBowl properties > priceVnd = bowl fee + Σ priceVnd × portions
 ✓ src/quote-bowl.test.ts > quoteBowl properties > does not depend on selection order
 ✓ src/quote-bowl.test.ts > quoteBowl properties > a valid selection with one more ingredient of a full category is rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > covers 108 cases, 10 of them allowed
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > AWAITING_PAYMENT → AWAITING_PAYMENT by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > AWAITING_PAYMENT → AWAITING_PAYMENT by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > AWAITING_PAYMENT → AWAITING_PAYMENT by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > AWAITING_PAYMENT → PLACED by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > AWAITING_PAYMENT → PLACED by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > AWAITING_PAYMENT → PLACED by system: allowed
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > AWAITING_PAYMENT → PREPARING by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > AWAITING_PAYMENT → PREPARING by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > AWAITING_PAYMENT → PREPARING by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > AWAITING_PAYMENT → OUT_FOR_DELIVERY by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > AWAITING_PAYMENT → OUT_FOR_DELIVERY by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > AWAITING_PAYMENT → OUT_FOR_DELIVERY by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > AWAITING_PAYMENT → DELIVERED by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > AWAITING_PAYMENT → DELIVERED by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > AWAITING_PAYMENT → DELIVERED by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > AWAITING_PAYMENT → CANCELLED by owner: allowed
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > AWAITING_PAYMENT → CANCELLED by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > AWAITING_PAYMENT → CANCELLED by system: allowed
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PLACED → AWAITING_PAYMENT by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PLACED → AWAITING_PAYMENT by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PLACED → AWAITING_PAYMENT by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PLACED → PLACED by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PLACED → PLACED by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PLACED → PLACED by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PLACED → PREPARING by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PLACED → PREPARING by admin: allowed
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PLACED → PREPARING by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PLACED → OUT_FOR_DELIVERY by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PLACED → OUT_FOR_DELIVERY by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PLACED → OUT_FOR_DELIVERY by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PLACED → DELIVERED by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PLACED → DELIVERED by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PLACED → DELIVERED by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PLACED → CANCELLED by owner: allowed
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PLACED → CANCELLED by admin: allowed
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PLACED → CANCELLED by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PREPARING → AWAITING_PAYMENT by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PREPARING → AWAITING_PAYMENT by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PREPARING → AWAITING_PAYMENT by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PREPARING → PLACED by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PREPARING → PLACED by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PREPARING → PLACED by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PREPARING → PREPARING by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PREPARING → PREPARING by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PREPARING → PREPARING by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PREPARING → OUT_FOR_DELIVERY by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PREPARING → OUT_FOR_DELIVERY by admin: allowed
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PREPARING → OUT_FOR_DELIVERY by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PREPARING → DELIVERED by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PREPARING → DELIVERED by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PREPARING → DELIVERED by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PREPARING → CANCELLED by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PREPARING → CANCELLED by admin: allowed
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > PREPARING → CANCELLED by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > OUT_FOR_DELIVERY → AWAITING_PAYMENT by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > OUT_FOR_DELIVERY → AWAITING_PAYMENT by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > OUT_FOR_DELIVERY → AWAITING_PAYMENT by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > OUT_FOR_DELIVERY → PLACED by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > OUT_FOR_DELIVERY → PLACED by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > OUT_FOR_DELIVERY → PLACED by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > OUT_FOR_DELIVERY → PREPARING by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > OUT_FOR_DELIVERY → PREPARING by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > OUT_FOR_DELIVERY → PREPARING by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > OUT_FOR_DELIVERY → OUT_FOR_DELIVERY by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > OUT_FOR_DELIVERY → OUT_FOR_DELIVERY by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > OUT_FOR_DELIVERY → OUT_FOR_DELIVERY by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > OUT_FOR_DELIVERY → DELIVERED by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > OUT_FOR_DELIVERY → DELIVERED by admin: allowed
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > OUT_FOR_DELIVERY → DELIVERED by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > OUT_FOR_DELIVERY → CANCELLED by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > OUT_FOR_DELIVERY → CANCELLED by admin: allowed
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > OUT_FOR_DELIVERY → CANCELLED by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > DELIVERED → AWAITING_PAYMENT by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > DELIVERED → AWAITING_PAYMENT by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > DELIVERED → AWAITING_PAYMENT by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > DELIVERED → PLACED by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > DELIVERED → PLACED by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > DELIVERED → PLACED by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > DELIVERED → PREPARING by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > DELIVERED → PREPARING by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > DELIVERED → PREPARING by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > DELIVERED → OUT_FOR_DELIVERY by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > DELIVERED → OUT_FOR_DELIVERY by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > DELIVERED → OUT_FOR_DELIVERY by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > DELIVERED → DELIVERED by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > DELIVERED → DELIVERED by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > DELIVERED → DELIVERED by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > DELIVERED → CANCELLED by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > DELIVERED → CANCELLED by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > DELIVERED → CANCELLED by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > CANCELLED → AWAITING_PAYMENT by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > CANCELLED → AWAITING_PAYMENT by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > CANCELLED → AWAITING_PAYMENT by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > CANCELLED → PLACED by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > CANCELLED → PLACED by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > CANCELLED → PLACED by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > CANCELLED → PREPARING by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > CANCELLED → PREPARING by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > CANCELLED → PREPARING by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > CANCELLED → OUT_FOR_DELIVERY by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > CANCELLED → OUT_FOR_DELIVERY by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > CANCELLED → OUT_FOR_DELIVERY by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > CANCELLED → DELIVERED by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > CANCELLED → DELIVERED by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > CANCELLED → DELIVERED by system: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > CANCELLED → CANCELLED by owner: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > CANCELLED → CANCELLED by admin: rejected
 ✓ src/order-status.test.ts > canTransition: order transition table (36 pairs × 3 actors) > CANCELLED → CANCELLED by system: rejected
 ✓ src/order-status.test.ts > transitionRequiresReason > requires a reason only for the failed-delivery cancel
 ✓ src/order-status.test.ts > initialOrderStatus > starts card orders awaiting payment
 ✓ src/order-status.test.ts > initialOrderStatus > places cash orders at once
 ✓ src/order-status.test.ts > isTerminalOrderStatus > AWAITING_PAYMENT
 ✓ src/order-status.test.ts > isTerminalOrderStatus > PLACED
 ✓ src/order-status.test.ts > isTerminalOrderStatus > PREPARING
 ✓ src/order-status.test.ts > isTerminalOrderStatus > OUT_FOR_DELIVERY
 ✓ src/order-status.test.ts > isTerminalOrderStatus > DELIVERED
 ✓ src/order-status.test.ts > isTerminalOrderStatus > CANCELLED
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > covers 25 pairs, 4 of them allowed
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > PENDING → PENDING: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > PENDING → SUCCEEDED: allowed
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > PENDING → FAILED: allowed
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > PENDING → REFUNDED: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > PENDING → VOIDED: allowed
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > SUCCEEDED → PENDING: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > SUCCEEDED → SUCCEEDED: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > SUCCEEDED → FAILED: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > SUCCEEDED → REFUNDED: allowed
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > SUCCEEDED → VOIDED: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > FAILED → PENDING: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > FAILED → SUCCEEDED: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > FAILED → FAILED: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > FAILED → REFUNDED: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > FAILED → VOIDED: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > REFUNDED → PENDING: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > REFUNDED → SUCCEEDED: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > REFUNDED → FAILED: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > REFUNDED → REFUNDED: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > REFUNDED → VOIDED: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > VOIDED → PENDING: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > VOIDED → SUCCEEDED: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > VOIDED → FAILED: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > VOIDED → REFUNDED: rejected
 ✓ src/payment-status.test.ts > canPaymentTransition: payment transition table (every pair) > VOIDED → VOIDED: rejected
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > PENDING on CARD_PAID → SUCCEEDED
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > PENDING on CARD_DECLINED → FAILED
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > PENDING on CASH_COLLECTED → SUCCEEDED
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > PENDING on ORDER_CANCELLED → VOIDED
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > SUCCEEDED on CARD_PAID → no change allowed
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > SUCCEEDED on CARD_DECLINED → no change allowed
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > SUCCEEDED on CASH_COLLECTED → no change allowed
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > SUCCEEDED on ORDER_CANCELLED → REFUNDED
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > FAILED on CARD_PAID → no change allowed
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > FAILED on CARD_DECLINED → no change allowed
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > FAILED on CASH_COLLECTED → no change allowed
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > FAILED on ORDER_CANCELLED → no change allowed
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > REFUNDED on CARD_PAID → no change allowed
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > REFUNDED on CARD_DECLINED → no change allowed
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > REFUNDED on CASH_COLLECTED → no change allowed
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > REFUNDED on ORDER_CANCELLED → no change allowed
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > VOIDED on CARD_PAID → no change allowed
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > VOIDED on CARD_DECLINED → no change allowed
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > VOIDED on CASH_COLLECTED → no change allowed
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > VOIDED on ORDER_CANCELLED → no change allowed
 ✓ src/payment-status.test.ts > nextPaymentStatus (every status × event) > agrees with canPaymentTransition
 ✓ src/assert-never.test.ts > assertNever > throws with the unexpected value in the message

 Test Files  4 passed (4)
      Tests  187 passed (187)


 % Coverage report from v8
No files with missing coverage.
5 files fully covered.
1 empty file skipped.

=============================== Coverage summary ===============================
Statements   : 100% ( 53/53 )
Branches     : 100% ( 37/37 )
Functions    : 100% ( 14/14 )
Lines        : 100% ( 46/46 )
================================================================================
```

</details>
