## Build evidence for `cee57d6`

Logs are in `/tmp/live-pr2-logs` on this host (`00-env`, `01-quote`, `02-transition-table`, `03-mutations`, `04-verify-clean-clone`). They are not in `qa-logs`: this checkout has no `scripts/qa/save-log.sh` and no `qa-logs` branch, and this environment has no GitHub access.

### Environment
```
commit: cee57d6eea11c0709fec78d6ac82919de10e2640
node v26.13.1
npm 11.20.0
tsx: tsx v4.23.15 node v26.13.1 
```

### Clean clone (`git clone` → `npm ci` → lint, typecheck, test, build, lint)
```
npm run lint: exit=0
npm run typecheck: exit=0
npm test: exit=0
      Tests  2 passed (2)
      Tests  195 passed (195)
Lines        : 100% ( 51/51 )
      Tests  1 passed (1)
      Tests  1 passed (1)
npm run build: exit=0
npm run lint: exit=0
```

### Tests can fail: one mutation per rule, run with `npx vitest run --coverage` in `packages/domain`, then reverted

| Mutation | Result |
| --- | --- |
| M1-admin-cancels-awaiting | exit=1 (1 failed, 194 passed of 195) |
| M2-owner-cancels-out-for-delivery | exit=1 (2 failed, 193 passed of 195) |
| M3-failed-delivery-no-reason | exit=1 (2 failed, 193 passed of 195) |
| M4-cash-refund | exit=1 (1 failed, 194 passed of 195) |
| M5-refunded-not-terminal | exit=1 (1 failed, 194 passed of 195) |
| M6-three-proteins | exit=1 (1 failed, 194 passed of 195) |
| M7-six-toppings | exit=1 (1 failed, 194 passed of 195) |
| M8-bowl-fee | exit=1 (3 failed, 192 passed of 195) |
| M9-kcal-ignores-portions | exit=1 (3 failed, 192 passed of 195) |
| M10-fractional-portions | exit=1 (1 failed, 194 passed of 195) |
| M11-duplicates-allowed | exit=1 (1 failed, 194 passed of 195) |
| M12-unavailable-allowed | exit=1 (1 failed, 194 passed of 195) |
| M13-no-sauce-needed | exit=1 (2 failed, 193 passed of 195) |
| M14-coverage-gate (untested src/untested.ts, 12 lines) | exit=1 (Lines 86.44 % (51/59): "Coverage for lines (86.44%) does not meet global threshold (95%)") |

M14's first attempt put the untested function on one line, which v8 counts as one covered line, and it passed. That was a flawed mutation, not a gap in the gate. The 12-line version above fails at 86.44 %.

### Live scenario
```
$ npx -y tsx@4.23.15 --conditions=@poke-life/source -e 
import { quoteBowl, canTransition } from '@poke-life/domain';
const catalog = [
  { id: 'rice', category: 'BASE', kcalPerPortion: 240, priceVnd: 10000, maxPortions: 3, isAvailable: true },
  { id: 'salmon', category: 'PROTEIN', kcalPerPortion: 180, priceVnd: 40000, maxPortions: 3, isAvailable: true },
  { id: 'edamame', category: 'TOPPING', kcalPerPortion: 60, priceVnd: 8000, maxPortions: 3, isAvailable: true },
  { id: 'shoyu', category: 'SAUCE', kcalPerPortion: 45, priceVnd: 3000, maxPortions: 3, isAvailable: true },
] as const;
const q = quoteBowl(catalog, [
  { ingredientId: 'rice', portions: 1 }, { ingredientId: 'salmon', portions: 2 },
  { ingredientId: 'edamame', portions: 1 }, { ingredientId: 'shoyu', portions: 1 },
]);
console.log(q);
if (q.ok) console.log('kcal: ' + q.kcal);
console.log("canTransition('PLACED','DELIVERED','admin'):", canTransition('PLACED','DELIVERED','admin'));
console.log("canTransition('OUT_FOR_DELIVERY','CANCELLED','admin'):", canTransition('OUT_FOR_DELIVERY','CANCELLED','admin'));

{ ok: true, kcal: 705, priceVnd: 131000 }
kcal: 705
canTransition('PLACED','DELIVERED','admin'): false
canTransition('OUT_FOR_DELIVERY','CANCELLED','admin'): true
exit=0
```

<details><summary>Transition table report (179 tests: 108 order cases, 2 failed-delivery checks, 25 payment pairs, 40 + 4 payment-event checks)</summary>

```
$ npx vitest run src/order-status.test.ts src/payment-status.test.ts --reporter=verbose --root packages/domain
 RUN  v5.1.2 /tmp/verify-pr2/packages/domain
canTransition: all 36 order status pairs × 3 actors (design §5.4) > covers 108 cases, 10 of them allowed 3ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > AWAITING_PAYMENT → AWAITING_PAYMENT by owner: false 1ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > AWAITING_PAYMENT → AWAITING_PAYMENT by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > AWAITING_PAYMENT → AWAITING_PAYMENT by system: false 1ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > AWAITING_PAYMENT → PLACED by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > AWAITING_PAYMENT → PLACED by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > AWAITING_PAYMENT → PLACED by system: true 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > AWAITING_PAYMENT → PREPARING by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > AWAITING_PAYMENT → PREPARING by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > AWAITING_PAYMENT → PREPARING by system: false 1ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > AWAITING_PAYMENT → OUT_FOR_DELIVERY by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > AWAITING_PAYMENT → OUT_FOR_DELIVERY by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > AWAITING_PAYMENT → OUT_FOR_DELIVERY by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > AWAITING_PAYMENT → DELIVERED by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > AWAITING_PAYMENT → DELIVERED by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > AWAITING_PAYMENT → DELIVERED by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > AWAITING_PAYMENT → CANCELLED by owner: true 1ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > AWAITING_PAYMENT → CANCELLED by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > AWAITING_PAYMENT → CANCELLED by system: true 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PLACED → AWAITING_PAYMENT by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PLACED → AWAITING_PAYMENT by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PLACED → AWAITING_PAYMENT by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PLACED → PLACED by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PLACED → PLACED by admin: false 1ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PLACED → PLACED by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PLACED → PREPARING by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PLACED → PREPARING by admin: true 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PLACED → PREPARING by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PLACED → OUT_FOR_DELIVERY by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PLACED → OUT_FOR_DELIVERY by admin: false 1ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PLACED → OUT_FOR_DELIVERY by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PLACED → DELIVERED by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PLACED → DELIVERED by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PLACED → DELIVERED by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PLACED → CANCELLED by owner: true 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PLACED → CANCELLED by admin: true 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PLACED → CANCELLED by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PREPARING → AWAITING_PAYMENT by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PREPARING → AWAITING_PAYMENT by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PREPARING → AWAITING_PAYMENT by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PREPARING → PLACED by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PREPARING → PLACED by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PREPARING → PLACED by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PREPARING → PREPARING by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PREPARING → PREPARING by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PREPARING → PREPARING by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PREPARING → OUT_FOR_DELIVERY by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PREPARING → OUT_FOR_DELIVERY by admin: true 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PREPARING → OUT_FOR_DELIVERY by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PREPARING → DELIVERED by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PREPARING → DELIVERED by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PREPARING → DELIVERED by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PREPARING → CANCELLED by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PREPARING → CANCELLED by admin: true 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > PREPARING → CANCELLED by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > OUT_FOR_DELIVERY → AWAITING_PAYMENT by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > OUT_FOR_DELIVERY → AWAITING_PAYMENT by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > OUT_FOR_DELIVERY → AWAITING_PAYMENT by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > OUT_FOR_DELIVERY → PLACED by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > OUT_FOR_DELIVERY → PLACED by admin: false 1ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > OUT_FOR_DELIVERY → PLACED by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > OUT_FOR_DELIVERY → PREPARING by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > OUT_FOR_DELIVERY → PREPARING by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > OUT_FOR_DELIVERY → PREPARING by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > OUT_FOR_DELIVERY → OUT_FOR_DELIVERY by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > OUT_FOR_DELIVERY → OUT_FOR_DELIVERY by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > OUT_FOR_DELIVERY → OUT_FOR_DELIVERY by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > OUT_FOR_DELIVERY → DELIVERED by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > OUT_FOR_DELIVERY → DELIVERED by admin: true 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > OUT_FOR_DELIVERY → DELIVERED by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > OUT_FOR_DELIVERY → CANCELLED by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > OUT_FOR_DELIVERY → CANCELLED by admin: true 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > OUT_FOR_DELIVERY → CANCELLED by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > DELIVERED → AWAITING_PAYMENT by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > DELIVERED → AWAITING_PAYMENT by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > DELIVERED → AWAITING_PAYMENT by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > DELIVERED → PLACED by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > DELIVERED → PLACED by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > DELIVERED → PLACED by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > DELIVERED → PREPARING by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > DELIVERED → PREPARING by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > DELIVERED → PREPARING by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > DELIVERED → OUT_FOR_DELIVERY by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > DELIVERED → OUT_FOR_DELIVERY by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > DELIVERED → OUT_FOR_DELIVERY by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > DELIVERED → DELIVERED by owner: false 3ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > DELIVERED → DELIVERED by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > DELIVERED → DELIVERED by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > DELIVERED → CANCELLED by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > DELIVERED → CANCELLED by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > DELIVERED → CANCELLED by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > CANCELLED → AWAITING_PAYMENT by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > CANCELLED → AWAITING_PAYMENT by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > CANCELLED → AWAITING_PAYMENT by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > CANCELLED → PLACED by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > CANCELLED → PLACED by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > CANCELLED → PLACED by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > CANCELLED → PREPARING by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > CANCELLED → PREPARING by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > CANCELLED → PREPARING by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > CANCELLED → OUT_FOR_DELIVERY by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > CANCELLED → OUT_FOR_DELIVERY by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > CANCELLED → OUT_FOR_DELIVERY by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > CANCELLED → DELIVERED by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > CANCELLED → DELIVERED by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > CANCELLED → DELIVERED by system: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > CANCELLED → CANCELLED by owner: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > CANCELLED → CANCELLED by admin: false 0ms
canTransition: all 36 order status pairs × 3 actors (design §5.4) > CANCELLED → CANCELLED by system: false 0ms
failed-delivery cancel > OUT_FOR_DELIVERY → CANCELLED is allowed to the admin only, with a reason required 0ms
failed-delivery cancel > no other transition requires a reason 1ms
isPaymentTransition: every payment status pair (design §5.5) > covers 25 pairs, 4 of them allowed 6ms
isPaymentTransition: every payment status pair (design §5.5) > PENDING → PENDING: false 2ms
isPaymentTransition: every payment status pair (design §5.5) > PENDING → SUCCEEDED: true 0ms
isPaymentTransition: every payment status pair (design §5.5) > PENDING → FAILED: true 0ms
isPaymentTransition: every payment status pair (design §5.5) > PENDING → REFUNDED: false 0ms
isPaymentTransition: every payment status pair (design §5.5) > PENDING → VOIDED: true 3ms
isPaymentTransition: every payment status pair (design §5.5) > SUCCEEDED → PENDING: false 0ms
isPaymentTransition: every payment status pair (design §5.5) > SUCCEEDED → SUCCEEDED: false 0ms
isPaymentTransition: every payment status pair (design §5.5) > SUCCEEDED → FAILED: false 0ms
isPaymentTransition: every payment status pair (design §5.5) > SUCCEEDED → REFUNDED: true 0ms
isPaymentTransition: every payment status pair (design §5.5) > SUCCEEDED → VOIDED: false 3ms
isPaymentTransition: every payment status pair (design §5.5) > FAILED → PENDING: false 0ms
isPaymentTransition: every payment status pair (design §5.5) > FAILED → SUCCEEDED: false 0ms
isPaymentTransition: every payment status pair (design §5.5) > FAILED → FAILED: false 0ms
isPaymentTransition: every payment status pair (design §5.5) > FAILED → REFUNDED: false 0ms
isPaymentTransition: every payment status pair (design §5.5) > FAILED → VOIDED: false 0ms
isPaymentTransition: every payment status pair (design §5.5) > REFUNDED → PENDING: false 2ms
isPaymentTransition: every payment status pair (design §5.5) > REFUNDED → SUCCEEDED: false 0ms
isPaymentTransition: every payment status pair (design §5.5) > REFUNDED → FAILED: false 2ms
isPaymentTransition: every payment status pair (design §5.5) > REFUNDED → REFUNDED: false 0ms
isPaymentTransition: every payment status pair (design §5.5) > REFUNDED → VOIDED: false 0ms
isPaymentTransition: every payment status pair (design §5.5) > VOIDED → PENDING: false 0ms
isPaymentTransition: every payment status pair (design §5.5) > VOIDED → SUCCEEDED: false 0ms
isPaymentTransition: every payment status pair (design §5.5) > VOIDED → FAILED: false 0ms
isPaymentTransition: every payment status pair (design §5.5) > VOIDED → REFUNDED: false 0ms
isPaymentTransition: every payment status pair (design §5.5) > VOIDED → VOIDED: false 1ms
nextPaymentStatus: every method × status × event > covers 40 cases, 7 of them valid 1ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY PENDING CARD_PAID → null 0ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY PENDING CARD_DECLINED → null 0ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY PENDING ORDER_DELIVERED → SUCCEEDED 0ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY PENDING ORDER_CANCELLED → VOIDED 0ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY SUCCEEDED CARD_PAID → null 2ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY SUCCEEDED CARD_DECLINED → null 0ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY SUCCEEDED ORDER_DELIVERED → null 0ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY SUCCEEDED ORDER_CANCELLED → null 0ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY FAILED CARD_PAID → null 0ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY FAILED CARD_DECLINED → null 0ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY FAILED ORDER_DELIVERED → null 0ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY FAILED ORDER_CANCELLED → null 0ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY REFUNDED CARD_PAID → null 0ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY REFUNDED CARD_DECLINED → null 0ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY REFUNDED ORDER_DELIVERED → null 0ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY REFUNDED ORDER_CANCELLED → null 0ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY VOIDED CARD_PAID → null 0ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY VOIDED CARD_DECLINED → null 0ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY VOIDED ORDER_DELIVERED → null 0ms
nextPaymentStatus: every method × status × event > CASH_ON_DELIVERY VOIDED ORDER_CANCELLED → null 0ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD PENDING CARD_PAID → SUCCEEDED 0ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD PENDING CARD_DECLINED → FAILED 2ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD PENDING ORDER_DELIVERED → null 0ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD PENDING ORDER_CANCELLED → VOIDED 0ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD SUCCEEDED CARD_PAID → null 0ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD SUCCEEDED CARD_DECLINED → null 0ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD SUCCEEDED ORDER_DELIVERED → SUCCEEDED 0ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD SUCCEEDED ORDER_CANCELLED → REFUNDED 0ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD FAILED CARD_PAID → null 0ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD FAILED CARD_DECLINED → null 0ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD FAILED ORDER_DELIVERED → null 0ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD FAILED ORDER_CANCELLED → null 2ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD REFUNDED CARD_PAID → null 0ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD REFUNDED CARD_DECLINED → null 0ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD REFUNDED ORDER_DELIVERED → null 1ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD REFUNDED ORDER_CANCELLED → null 0ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD VOIDED CARD_PAID → null 0ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD VOIDED CARD_DECLINED → null 0ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD VOIDED ORDER_DELIVERED → null 0ms
nextPaymentStatus: every method × status × event > SIMULATED_CARD VOIDED ORDER_CANCELLED → null 0ms
nextPaymentStatus: every method × status × event > only ever moves along an allowed pair or stays put 0ms
 Test Files  2 passed (2)
      Tests  179 passed (179)
   Start at  17:30:08
   Duration  1.22s (import 49%, tests 28%, worker 13%, transform 8%, environment 3%)
exit=0
```
</details>
