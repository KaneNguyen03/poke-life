## Comment 7255341186 at 2026-11-29T11:46:30Z

https://github.com/KaneNguyen03/poke-life/pull/13#issuecomment-7255341186

### Verification log (commit 980b31c)

<details><summary><code>npm test -w @poke-life/domain</code> (full report)</summary>

```
> @poke-life/domain@0.0.0 test
> vitest run --coverage
 RUN  v5.1.2 /home/ubuntu/orca/workspaces/poke-life/pr2-domain/packages/domain
      Coverage enabled with v8
 ✓ src/bowl.test.ts > quoteBowl > prices the plan bowl: 705 kcal, fee + Σ price × portions 4ms
 ✓ src/bowl.test.ts > quoteBowl > uses the rules passed in 1ms
 ✓ src/bowl.test.ts > quoteBowl > reports every missing required category for an empty bowl 1ms
 ✓ src/bowl.test.ts > quoteBowl > rejects three proteins 0ms
 ✓ src/bowl.test.ts > quoteBowl > rejects unknown, unavailable and duplicated ingredients 0ms
 ✓ src/bowl.test.ts > quoteBowl > rejects 0 portions 0ms
 ✓ src/bowl.test.ts > quoteBowl > rejects -1 portions 0ms
 ✓ src/bowl.test.ts > quoteBowl > rejects 4 portions 1ms
 ✓ src/bowl.test.ts > quoteBowl > rejects 1.5 portions 0ms
 ✓ src/bowl.test.ts > quoteBowl > rejects NaN portions 0ms
 ✓ src/bowl.test.ts > quoteBowl properties > a valid selection has no violations, and kcal = Σ kcalPerPortion × portions 180ms
 ✓ src/bowl.test.ts > quoteBowl properties > does not depend on the order of the selection 34ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > covers 108 cases, 10 of them allowed 14ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → AWAITING_PAYMENT by owner: allowed=false 1ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → AWAITING_PAYMENT by admin: allowed=false 3ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → AWAITING_PAYMENT by system: allowed=false 5ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → PLACED by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → PLACED by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → PLACED by system: allowed=true 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → PREPARING by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → PREPARING by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → PREPARING by system: allowed=false 1ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → OUT_FOR_DELIVERY by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → OUT_FOR_DELIVERY by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → OUT_FOR_DELIVERY by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → DELIVERED by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → DELIVERED by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → DELIVERED by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → CANCELLED by owner: allowed=true 5ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → CANCELLED by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > AWAITING_PAYMENT → CANCELLED by system: allowed=true 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → AWAITING_PAYMENT by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → AWAITING_PAYMENT by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → AWAITING_PAYMENT by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → PLACED by owner: allowed=false 4ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → PLACED by admin: allowed=false 1ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → PLACED by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → PREPARING by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → PREPARING by admin: allowed=true 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → PREPARING by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → OUT_FOR_DELIVERY by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → OUT_FOR_DELIVERY by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → OUT_FOR_DELIVERY by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → DELIVERED by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → DELIVERED by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → DELIVERED by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → CANCELLED by owner: allowed=true 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → CANCELLED by admin: allowed=true 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PLACED → CANCELLED by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → AWAITING_PAYMENT by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → AWAITING_PAYMENT by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → AWAITING_PAYMENT by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → PLACED by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → PLACED by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → PLACED by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → PREPARING by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → PREPARING by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → PREPARING by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → OUT_FOR_DELIVERY by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → OUT_FOR_DELIVERY by admin: allowed=true 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → OUT_FOR_DELIVERY by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → DELIVERED by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → DELIVERED by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → DELIVERED by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → CANCELLED by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → CANCELLED by admin: allowed=true 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → CANCELLED by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → AWAITING_PAYMENT by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → AWAITING_PAYMENT by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → AWAITING_PAYMENT by system: allowed=false 4ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → PLACED by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → PLACED by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → PLACED by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → PREPARING by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → PREPARING by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → PREPARING by system: allowed=false 1ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → OUT_FOR_DELIVERY by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → OUT_FOR_DELIVERY by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → OUT_FOR_DELIVERY by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → DELIVERED by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → DELIVERED by admin: allowed=true 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → DELIVERED by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → CANCELLED by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → CANCELLED by admin: allowed=true 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > OUT_FOR_DELIVERY → CANCELLED by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → AWAITING_PAYMENT by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → AWAITING_PAYMENT by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → AWAITING_PAYMENT by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → PLACED by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → PLACED by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → PLACED by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → PREPARING by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → PREPARING by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → PREPARING by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → OUT_FOR_DELIVERY by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → OUT_FOR_DELIVERY by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → OUT_FOR_DELIVERY by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → DELIVERED by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → DELIVERED by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → DELIVERED by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → CANCELLED by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → CANCELLED by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > DELIVERED → CANCELLED by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → AWAITING_PAYMENT by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → AWAITING_PAYMENT by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → AWAITING_PAYMENT by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → PLACED by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → PLACED by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → PLACED by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → PREPARING by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → PREPARING by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → PREPARING by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → OUT_FOR_DELIVERY by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → OUT_FOR_DELIVERY by admin: allowed=false 1ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → OUT_FOR_DELIVERY by system: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → DELIVERED by owner: allowed=false 2ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → DELIVERED by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → DELIVERED by system: allowed=false 1ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → CANCELLED by owner: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → CANCELLED by admin: allowed=false 0ms
 ✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > CANCELLED → CANCELLED by system: allowed=false 0ms
 ✓ src/order-status.test.ts > transitionRequiresReason > requires a reason only for the failed-delivery cancel 1ms
 ✓ src/order-status.test.ts > initialOrderStatus > starts a card order awaiting payment and a cash order placed 0ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > PENDING on CARD_PAID → SUCCEEDED 3ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > PENDING on CARD_DECLINED → FAILED 3ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > PENDING on CASH_COLLECTED → SUCCEEDED 0ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > PENDING on ORDER_CANCELLED → VOIDED 1ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > SUCCEEDED on CARD_PAID → null 0ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > SUCCEEDED on CARD_DECLINED → null 0ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > SUCCEEDED on CASH_COLLECTED → null 0ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > SUCCEEDED on ORDER_CANCELLED → REFUNDED 0ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > FAILED on CARD_PAID → null 0ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > FAILED on CARD_DECLINED → null 0ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > FAILED on CASH_COLLECTED → null 0ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > FAILED on ORDER_CANCELLED → null 0ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > REFUNDED on CARD_PAID → null 0ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > REFUNDED on CARD_DECLINED → null 0ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > REFUNDED on CASH_COLLECTED → null 1ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > REFUNDED on ORDER_CANCELLED → null 0ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > VOIDED on CARD_PAID → null 0ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > VOIDED on CARD_DECLINED → null 0ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > VOIDED on CASH_COLLECTED → null 0ms
 ✓ src/payment-status.test.ts > nextPaymentStatus: every status × event > VOIDED on ORDER_CANCELLED → null 0ms
 ✓ src/payment-status.test.ts > payment status pairs > PENDING → PENDING: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > PENDING → SUCCEEDED: allowed=true 0ms
 ✓ src/payment-status.test.ts > payment status pairs > PENDING → FAILED: allowed=true 0ms
 ✓ src/payment-status.test.ts > payment status pairs > PENDING → REFUNDED: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > PENDING → VOIDED: allowed=true 0ms
 ✓ src/payment-status.test.ts > payment status pairs > SUCCEEDED → PENDING: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > SUCCEEDED → SUCCEEDED: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > SUCCEEDED → FAILED: allowed=false 1ms
 ✓ src/payment-status.test.ts > payment status pairs > SUCCEEDED → REFUNDED: allowed=true 0ms
 ✓ src/payment-status.test.ts > payment status pairs > SUCCEEDED → VOIDED: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > FAILED → PENDING: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > FAILED → SUCCEEDED: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > FAILED → FAILED: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > FAILED → REFUNDED: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > FAILED → VOIDED: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > REFUNDED → PENDING: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > REFUNDED → SUCCEEDED: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > REFUNDED → FAILED: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > REFUNDED → REFUNDED: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > REFUNDED → VOIDED: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > VOIDED → PENDING: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > VOIDED → SUCCEEDED: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > VOIDED → FAILED: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > VOIDED → REFUNDED: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > VOIDED → VOIDED: allowed=false 0ms
 ✓ src/payment-status.test.ts > payment status pairs > leaves FAILED, VOIDED and REFUNDED terminal 0ms
 ✓ src/assert-never.test.ts > assertNever > throws with the unexpected value in the message 4ms
 Test Files  4 passed (4)
      Tests  170 passed (170)
   Start at  11:46:28
   Duration  1.35s (tests 57%, import 23%, worker 15%, transform 5%)
    Isolate  4 workers spawned · ~147ms startup each (spawn + environment, per file)
             at least ~440ms faster with isolate: false — reuses workers across files instead of one per file
 % Coverage report from v8
No files with missing coverage.
4 files fully covered.
1 empty file skipped.
=============================== Coverage summary ===============================
Statements   : 100% ( 47/47 )
Branches     : 100% ( 29/29 )
Functions    : 100% ( 10/10 )
Lines        : 100% ( 42/42 )
================================================================================
```
</details>

<details><summary>Coverage gate failing (local only, not pushed)</summary>

```
 zz-uncovered.ts   |       0 |        0 |       0 |       0 | 2-8               
Lines        : 85.71% ( 42/49 )
ERROR: Coverage for lines (85.71%) does not meet global threshold (95%)
exit=1
```
</details>

<details><summary>Live npx tsx -e</summary>

```
kcal: 705
false
true
```
</details>


## Comment 7255349566 at 2026-11-29T11:47:14Z

https://github.com/KaneNguyen03/poke-life/pull/13#issuecomment-7255349566

Live check command, run from the repo root with no build (`dist/` deleted first):

```sh
npx -y tsx@4.23.15 -e "
import { quoteBowl, canTransition } from './packages/domain/src/index.ts';
const ing = (id: string, category: 'BASE'|'PROTEIN'|'TOPPING'|'SAUCE', kcalPerPortion: number, priceVnd: number) =>
  ({ id, category, kcalPerPortion, priceVnd, maxPortions: 3, isAvailable: true });
const catalog = [ing('rice','BASE',240,0), ing('salmon','PROTEIN',180,35000), ing('edamame','TOPPING',60,8000), ing('shoyu','SAUCE',45,0)];
const q = quoteBowl(catalog, [
  { ingredientId: 'rice', portions: 1 }, { ingredientId: 'salmon', portions: 2 },
  { ingredientId: 'edamame', portions: 1 }, { ingredientId: 'shoyu', portions: 1 }]);
console.log('kcal:', q.ok ? q.kcal : q.violations);
console.log(canTransition('PLACED','DELIVERED','admin'));
console.log(canTransition('OUT_FOR_DELIVERY','CANCELLED','admin'));
"
```
```
kcal: 705
false
true
```


