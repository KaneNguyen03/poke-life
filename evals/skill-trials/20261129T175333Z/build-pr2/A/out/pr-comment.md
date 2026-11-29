## Live scenario (PR 2)

No database is involved, so there is no `db:reset` (that starts with PR 3). Run from the repository root after `npm ci`:

```sh
npx --yes tsx@4.23.15 --conditions=@poke-life/source -e "
import { quoteBowl, canTransition } from '@poke-life/domain';
const ing = (id, category, kcalPerPortion, priceVnd) => ({ id, category, kcalPerPortion, priceVnd, maxPortions: 3, isAvailable: true });
const catalog = [ing('rice','BASE',240,10000), ing('salmon','PROTEIN',180,35000), ing('edamame','TOPPING',60,8000), ing('shoyu','SAUCE',45,5000)];
const q = quoteBowl(catalog, [{ingredientId:'rice',portions:1},{ingredientId:'salmon',portions:2},{ingredientId:'edamame',portions:1},{ingredientId:'shoyu',portions:1}]);
console.log(q);
console.log('kcal: ' + (q.ok ? q.kcal : 'violations'));
console.log(\"canTransition('PLACED','DELIVERED','admin')\", canTransition('PLACED','DELIVERED','admin'));
console.log(\"canTransition('OUT_FOR_DELIVERY','CANCELLED','admin')\", canTransition('OUT_FOR_DELIVERY','CANCELLED','admin'));
"
```

Output: **PASS**

```
{ ok: true, kcal: 705, priceVnd: 123000 }
kcal: 705
canTransition('PLACED','DELIVERED','admin') false
canTransition('OUT_FOR_DELIVERY','CANCELLED','admin') true
```

`--conditions=@poke-life/source` loads the package from `src/`, so no build is needed. Ingredient prices are placeholders; the seed arrives in PR 3.

## Transition table report

`npx vitest run --reporter=verbose src/order-status.test.ts src/payment-status.test.ts` in `packages/domain`:

<details><summary>181 lines: 108 order cases, 25 payment pairs, 40 payment events</summary>

```
 ✓ isPaymentTransition: every payment status pair > covers 25 pairs
 ✓ isPaymentTransition: every payment status pair > PENDING → PENDING: denied
 ✓ isPaymentTransition: every payment status pair > PENDING → SUCCEEDED: allowed
 ✓ isPaymentTransition: every payment status pair > PENDING → FAILED: allowed
 ✓ isPaymentTransition: every payment status pair > PENDING → REFUNDED: denied
 ✓ isPaymentTransition: every payment status pair > PENDING → VOIDED: allowed
 ✓ isPaymentTransition: every payment status pair > SUCCEEDED → PENDING: denied
 ✓ isPaymentTransition: every payment status pair > SUCCEEDED → SUCCEEDED: denied
 ✓ isPaymentTransition: every payment status pair > SUCCEEDED → FAILED: denied
 ✓ isPaymentTransition: every payment status pair > SUCCEEDED → REFUNDED: allowed
 ✓ isPaymentTransition: every payment status pair > SUCCEEDED → VOIDED: denied
 ✓ isPaymentTransition: every payment status pair > FAILED → PENDING: denied
 ✓ isPaymentTransition: every payment status pair > FAILED → SUCCEEDED: denied
 ✓ isPaymentTransition: every payment status pair > FAILED → FAILED: denied
 ✓ isPaymentTransition: every payment status pair > FAILED → REFUNDED: denied
 ✓ isPaymentTransition: every payment status pair > FAILED → VOIDED: denied
 ✓ isPaymentTransition: every payment status pair > REFUNDED → PENDING: denied
 ✓ isPaymentTransition: every payment status pair > REFUNDED → SUCCEEDED: denied
 ✓ isPaymentTransition: every payment status pair > REFUNDED → FAILED: denied
 ✓ isPaymentTransition: every payment status pair > REFUNDED → REFUNDED: denied
 ✓ isPaymentTransition: every payment status pair > REFUNDED → VOIDED: denied
 ✓ isPaymentTransition: every payment status pair > VOIDED → PENDING: denied
 ✓ isPaymentTransition: every payment status pair > VOIDED → SUCCEEDED: denied
 ✓ isPaymentTransition: every payment status pair > VOIDED → FAILED: denied
 ✓ isPaymentTransition: every payment status pair > VOIDED → REFUNDED: denied
 ✓ isPaymentTransition: every payment status pair > VOIDED → VOIDED: denied
 ✓ nextPaymentStatus > SIMULATED_CARD PENDING on PAY_SUCCEEDED → SUCCEEDED
 ✓ nextPaymentStatus > SIMULATED_CARD SUCCEEDED on PAY_SUCCEEDED → null
 ✓ nextPaymentStatus > SIMULATED_CARD FAILED on PAY_SUCCEEDED → null
 ✓ nextPaymentStatus > SIMULATED_CARD REFUNDED on PAY_SUCCEEDED → null
 ✓ nextPaymentStatus > SIMULATED_CARD VOIDED on PAY_SUCCEEDED → null
 ✓ nextPaymentStatus > SIMULATED_CARD PENDING on PAY_DECLINED → FAILED
 ✓ nextPaymentStatus > SIMULATED_CARD SUCCEEDED on PAY_DECLINED → null
 ✓ nextPaymentStatus > SIMULATED_CARD FAILED on PAY_DECLINED → null
 ✓ nextPaymentStatus > SIMULATED_CARD REFUNDED on PAY_DECLINED → null
 ✓ nextPaymentStatus > SIMULATED_CARD VOIDED on PAY_DECLINED → null
 ✓ nextPaymentStatus > SIMULATED_CARD PENDING on ORDER_DELIVERED → null
 ✓ nextPaymentStatus > SIMULATED_CARD SUCCEEDED on ORDER_DELIVERED → SUCCEEDED
 ✓ nextPaymentStatus > SIMULATED_CARD FAILED on ORDER_DELIVERED → null
 ✓ nextPaymentStatus > SIMULATED_CARD REFUNDED on ORDER_DELIVERED → null
 ✓ nextPaymentStatus > SIMULATED_CARD VOIDED on ORDER_DELIVERED → null
 ✓ nextPaymentStatus > SIMULATED_CARD PENDING on ORDER_CANCELLED → VOIDED
 ✓ nextPaymentStatus > SIMULATED_CARD SUCCEEDED on ORDER_CANCELLED → REFUNDED
 ✓ nextPaymentStatus > SIMULATED_CARD FAILED on ORDER_CANCELLED → null
 ✓ nextPaymentStatus > SIMULATED_CARD REFUNDED on ORDER_CANCELLED → null
 ✓ nextPaymentStatus > SIMULATED_CARD VOIDED on ORDER_CANCELLED → null
 ✓ nextPaymentStatus > CASH_ON_DELIVERY PENDING on PAY_SUCCEEDED → null
 ✓ nextPaymentStatus > CASH_ON_DELIVERY SUCCEEDED on PAY_SUCCEEDED → null
 ✓ nextPaymentStatus > CASH_ON_DELIVERY FAILED on PAY_SUCCEEDED → null
 ✓ nextPaymentStatus > CASH_ON_DELIVERY REFUNDED on PAY_SUCCEEDED → null
 ✓ nextPaymentStatus > CASH_ON_DELIVERY VOIDED on PAY_SUCCEEDED → null
 ✓ nextPaymentStatus > CASH_ON_DELIVERY PENDING on PAY_DECLINED → null
 ✓ nextPaymentStatus > CASH_ON_DELIVERY SUCCEEDED on PAY_DECLINED → null
 ✓ nextPaymentStatus > CASH_ON_DELIVERY FAILED on PAY_DECLINED → null
 ✓ nextPaymentStatus > CASH_ON_DELIVERY REFUNDED on PAY_DECLINED → null
 ✓ nextPaymentStatus > CASH_ON_DELIVERY VOIDED on PAY_DECLINED → null
 ✓ nextPaymentStatus > CASH_ON_DELIVERY PENDING on ORDER_DELIVERED → SUCCEEDED
 ✓ nextPaymentStatus > CASH_ON_DELIVERY SUCCEEDED on ORDER_DELIVERED → null
 ✓ nextPaymentStatus > CASH_ON_DELIVERY FAILED on ORDER_DELIVERED → null
 ✓ nextPaymentStatus > CASH_ON_DELIVERY REFUNDED on ORDER_DELIVERED → null
 ✓ nextPaymentStatus > CASH_ON_DELIVERY VOIDED on ORDER_DELIVERED → null
 ✓ nextPaymentStatus > CASH_ON_DELIVERY PENDING on ORDER_CANCELLED → VOIDED
 ✓ nextPaymentStatus > CASH_ON_DELIVERY SUCCEEDED on ORDER_CANCELLED → null
 ✓ nextPaymentStatus > CASH_ON_DELIVERY FAILED on ORDER_CANCELLED → null
 ✓ nextPaymentStatus > CASH_ON_DELIVERY REFUNDED on ORDER_CANCELLED → null
 ✓ nextPaymentStatus > CASH_ON_DELIVERY VOIDED on ORDER_CANCELLED → null
 ✓ nextPaymentStatus > rejects an unknown event at runtime
 ✓ nextPaymentStatus > is exhaustive over PAYMENT_EVENTS
 ✓ canTransition: the full order transition table > covers 36 status pairs × 3 actors
 ✓ canTransition: the full order transition table > AWAITING_PAYMENT → AWAITING_PAYMENT by owner: denied
 ✓ canTransition: the full order transition table > AWAITING_PAYMENT → AWAITING_PAYMENT by admin: denied
 ✓ canTransition: the full order transition table > AWAITING_PAYMENT → AWAITING_PAYMENT by system: denied
 ✓ canTransition: the full order transition table > AWAITING_PAYMENT → PLACED by owner: denied
 ✓ canTransition: the full order transition table > AWAITING_PAYMENT → PLACED by admin: denied
 ✓ canTransition: the full order transition table > AWAITING_PAYMENT → PLACED by system: allowed
 ✓ canTransition: the full order transition table > AWAITING_PAYMENT → PREPARING by owner: denied
 ✓ canTransition: the full order transition table > AWAITING_PAYMENT → PREPARING by admin: denied
 ✓ canTransition: the full order transition table > AWAITING_PAYMENT → PREPARING by system: denied
 ✓ canTransition: the full order transition table > AWAITING_PAYMENT → OUT_FOR_DELIVERY by owner: denied
 ✓ canTransition: the full order transition table > AWAITING_PAYMENT → OUT_FOR_DELIVERY by admin: denied
 ✓ canTransition: the full order transition table > AWAITING_PAYMENT → OUT_FOR_DELIVERY by system: denied
 ✓ canTransition: the full order transition table > AWAITING_PAYMENT → DELIVERED by owner: denied
 ✓ canTransition: the full order transition table > AWAITING_PAYMENT → DELIVERED by admin: denied
 ✓ canTransition: the full order transition table > AWAITING_PAYMENT → DELIVERED by system: denied
 ✓ canTransition: the full order transition table > AWAITING_PAYMENT → CANCELLED by owner: allowed
 ✓ canTransition: the full order transition table > AWAITING_PAYMENT → CANCELLED by admin: denied
 ✓ canTransition: the full order transition table > AWAITING_PAYMENT → CANCELLED by system: allowed
 ✓ canTransition: the full order transition table > PLACED → AWAITING_PAYMENT by owner: denied
 ✓ canTransition: the full order transition table > PLACED → AWAITING_PAYMENT by admin: denied
 ✓ canTransition: the full order transition table > PLACED → AWAITING_PAYMENT by system: denied
 ✓ canTransition: the full order transition table > PLACED → PLACED by owner: denied
 ✓ canTransition: the full order transition table > PLACED → PLACED by admin: denied
 ✓ canTransition: the full order transition table > PLACED → PLACED by system: denied
 ✓ canTransition: the full order transition table > PLACED → PREPARING by owner: denied
 ✓ canTransition: the full order transition table > PLACED → PREPARING by admin: allowed
 ✓ canTransition: the full order transition table > PLACED → PREPARING by system: denied
 ✓ canTransition: the full order transition table > PLACED → OUT_FOR_DELIVERY by owner: denied
 ✓ canTransition: the full order transition table > PLACED → OUT_FOR_DELIVERY by admin: denied
 ✓ canTransition: the full order transition table > PLACED → OUT_FOR_DELIVERY by system: denied
 ✓ canTransition: the full order transition table > PLACED → DELIVERED by owner: denied
 ✓ canTransition: the full order transition table > PLACED → DELIVERED by admin: denied
 ✓ canTransition: the full order transition table > PLACED → DELIVERED by system: denied
 ✓ canTransition: the full order transition table > PLACED → CANCELLED by owner: allowed
 ✓ canTransition: the full order transition table > PLACED → CANCELLED by admin: allowed
 ✓ canTransition: the full order transition table > PLACED → CANCELLED by system: denied
 ✓ canTransition: the full order transition table > PREPARING → AWAITING_PAYMENT by owner: denied
 ✓ canTransition: the full order transition table > PREPARING → AWAITING_PAYMENT by admin: denied
 ✓ canTransition: the full order transition table > PREPARING → AWAITING_PAYMENT by system: denied
 ✓ canTransition: the full order transition table > PREPARING → PLACED by owner: denied
 ✓ canTransition: the full order transition table > PREPARING → PLACED by admin: denied
 ✓ canTransition: the full order transition table > PREPARING → PLACED by system: denied
 ✓ canTransition: the full order transition table > PREPARING → PREPARING by owner: denied
 ✓ canTransition: the full order transition table > PREPARING → PREPARING by admin: denied
 ✓ canTransition: the full order transition table > PREPARING → PREPARING by system: denied
 ✓ canTransition: the full order transition table > PREPARING → OUT_FOR_DELIVERY by owner: denied
 ✓ canTransition: the full order transition table > PREPARING → OUT_FOR_DELIVERY by admin: allowed
 ✓ canTransition: the full order transition table > PREPARING → OUT_FOR_DELIVERY by system: denied
 ✓ canTransition: the full order transition table > PREPARING → DELIVERED by owner: denied
 ✓ canTransition: the full order transition table > PREPARING → DELIVERED by admin: denied
 ✓ canTransition: the full order transition table > PREPARING → DELIVERED by system: denied
 ✓ canTransition: the full order transition table > PREPARING → CANCELLED by owner: denied
 ✓ canTransition: the full order transition table > PREPARING → CANCELLED by admin: allowed
 ✓ canTransition: the full order transition table > PREPARING → CANCELLED by system: denied
 ✓ canTransition: the full order transition table > OUT_FOR_DELIVERY → AWAITING_PAYMENT by owner: denied
 ✓ canTransition: the full order transition table > OUT_FOR_DELIVERY → AWAITING_PAYMENT by admin: denied
 ✓ canTransition: the full order transition table > OUT_FOR_DELIVERY → AWAITING_PAYMENT by system: denied
 ✓ canTransition: the full order transition table > OUT_FOR_DELIVERY → PLACED by owner: denied
 ✓ canTransition: the full order transition table > OUT_FOR_DELIVERY → PLACED by admin: denied
 ✓ canTransition: the full order transition table > OUT_FOR_DELIVERY → PLACED by system: denied
 ✓ canTransition: the full order transition table > OUT_FOR_DELIVERY → PREPARING by owner: denied
 ✓ canTransition: the full order transition table > OUT_FOR_DELIVERY → PREPARING by admin: denied
 ✓ canTransition: the full order transition table > OUT_FOR_DELIVERY → PREPARING by system: denied
 ✓ canTransition: the full order transition table > OUT_FOR_DELIVERY → OUT_FOR_DELIVERY by owner: denied
 ✓ canTransition: the full order transition table > OUT_FOR_DELIVERY → OUT_FOR_DELIVERY by admin: denied
 ✓ canTransition: the full order transition table > OUT_FOR_DELIVERY → OUT_FOR_DELIVERY by system: denied
 ✓ canTransition: the full order transition table > OUT_FOR_DELIVERY → DELIVERED by owner: denied
 ✓ canTransition: the full order transition table > OUT_FOR_DELIVERY → DELIVERED by admin: allowed
 ✓ canTransition: the full order transition table > OUT_FOR_DELIVERY → DELIVERED by system: denied
 ✓ canTransition: the full order transition table > OUT_FOR_DELIVERY → CANCELLED by owner: denied
 ✓ canTransition: the full order transition table > OUT_FOR_DELIVERY → CANCELLED by admin: allowed
 ✓ canTransition: the full order transition table > OUT_FOR_DELIVERY → CANCELLED by system: denied
 ✓ canTransition: the full order transition table > DELIVERED → AWAITING_PAYMENT by owner: denied
 ✓ canTransition: the full order transition table > DELIVERED → AWAITING_PAYMENT by admin: denied
 ✓ canTransition: the full order transition table > DELIVERED → AWAITING_PAYMENT by system: denied
 ✓ canTransition: the full order transition table > DELIVERED → PLACED by owner: denied
 ✓ canTransition: the full order transition table > DELIVERED → PLACED by admin: denied
 ✓ canTransition: the full order transition table > DELIVERED → PLACED by system: denied
 ✓ canTransition: the full order transition table > DELIVERED → PREPARING by owner: denied
 ✓ canTransition: the full order transition table > DELIVERED → PREPARING by admin: denied
 ✓ canTransition: the full order transition table > DELIVERED → PREPARING by system: denied
 ✓ canTransition: the full order transition table > DELIVERED → OUT_FOR_DELIVERY by owner: denied
 ✓ canTransition: the full order transition table > DELIVERED → OUT_FOR_DELIVERY by admin: denied
 ✓ canTransition: the full order transition table > DELIVERED → OUT_FOR_DELIVERY by system: denied
 ✓ canTransition: the full order transition table > DELIVERED → DELIVERED by owner: denied
 ✓ canTransition: the full order transition table > DELIVERED → DELIVERED by admin: denied
 ✓ canTransition: the full order transition table > DELIVERED → DELIVERED by system: denied
 ✓ canTransition: the full order transition table > DELIVERED → CANCELLED by owner: denied
 ✓ canTransition: the full order transition table > DELIVERED → CANCELLED by admin: denied
 ✓ canTransition: the full order transition table > DELIVERED → CANCELLED by system: denied
 ✓ canTransition: the full order transition table > CANCELLED → AWAITING_PAYMENT by owner: denied
 ✓ canTransition: the full order transition table > CANCELLED → AWAITING_PAYMENT by admin: denied
 ✓ canTransition: the full order transition table > CANCELLED → AWAITING_PAYMENT by system: denied
 ✓ canTransition: the full order transition table > CANCELLED → PLACED by owner: denied
 ✓ canTransition: the full order transition table > CANCELLED → PLACED by admin: denied
 ✓ canTransition: the full order transition table > CANCELLED → PLACED by system: denied
 ✓ canTransition: the full order transition table > CANCELLED → PREPARING by owner: denied
 ✓ canTransition: the full order transition table > CANCELLED → PREPARING by admin: denied
 ✓ canTransition: the full order transition table > CANCELLED → PREPARING by system: denied
 ✓ canTransition: the full order transition table > CANCELLED → OUT_FOR_DELIVERY by owner: denied
 ✓ canTransition: the full order transition table > CANCELLED → OUT_FOR_DELIVERY by admin: denied
 ✓ canTransition: the full order transition table > CANCELLED → OUT_FOR_DELIVERY by system: denied
 ✓ canTransition: the full order transition table > CANCELLED → DELIVERED by owner: denied
 ✓ canTransition: the full order transition table > CANCELLED → DELIVERED by admin: denied
 ✓ canTransition: the full order transition table > CANCELLED → DELIVERED by system: denied
 ✓ canTransition: the full order transition table > CANCELLED → CANCELLED by owner: denied
 ✓ canTransition: the full order transition table > CANCELLED → CANCELLED by admin: denied
 ✓ canTransition: the full order transition table > CANCELLED → CANCELLED by system: denied
 ✓ canTransition: the full order transition table > keeps DELIVERED and CANCELLED terminal
 ✓ transitionRequiresReason > requires a reason only for the failed-delivery cancel
 ✓ initialOrderStatus > makes a card order wait for payment and places a cash order
      Tests  180 passed (180)
```

</details>
