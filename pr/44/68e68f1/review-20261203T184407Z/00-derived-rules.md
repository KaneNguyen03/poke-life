# Rules derived from docs/v2-design.md §5.3–§5.5 before reading the code

Payment status after every legal transition (§5.4 table × §5.5 table). Any other (from, to, actor) is 409
ORDER_INVALID_TRANSITION and changes nothing.

| method | from | to | actor(s) | trigger | payment before | payment after |
|---|---|---|---|---|---|---|
| card | (new) | AWAITING_PAYMENT | system | create | — | PENDING |
| cash | (new) | PLACED | system | create | — | PENDING |
| card | AWAITING_PAYMENT | PLACED | system | pay ok | PENDING | SUCCEEDED |
| card | AWAITING_PAYMENT | CANCELLED | system | declined | PENDING | FAILED |
| card | AWAITING_PAYMENT | CANCELLED | system | expired (15 min) | PENDING | VOIDED |
| card | AWAITING_PAYMENT | CANCELLED | owner | cancel | PENDING | VOIDED |
| card | AWAITING_PAYMENT | CANCELLED | admin | — | — | 409 (not in §5.4) |
| card | PLACED | PREPARING | admin | | SUCCEEDED | SUCCEEDED |
| card | PLACED | CANCELLED | owner, admin | | SUCCEEDED | REFUNDED |
| card | PREPARING | OUT_FOR_DELIVERY | admin | | SUCCEEDED | SUCCEEDED |
| card | PREPARING | CANCELLED | admin | | SUCCEEDED | REFUNDED |
| card | OUT_FOR_DELIVERY | DELIVERED | admin | | SUCCEEDED | SUCCEEDED |
| card | OUT_FOR_DELIVERY | CANCELLED | admin + reason | | SUCCEEDED | REFUNDED |
| cash | PLACED | PREPARING | admin | | PENDING | PENDING |
| cash | PLACED | CANCELLED | owner, admin | | PENDING | VOIDED |
| cash | PREPARING | OUT_FOR_DELIVERY | admin | | PENDING | PENDING |
| cash | PREPARING | CANCELLED | admin | | PENDING | VOIDED |
| cash | OUT_FOR_DELIVERY | DELIVERED | admin | | PENDING | SUCCEEDED |
| cash | OUT_FOR_DELIVERY | CANCELLED | admin + reason | | PENDING | VOIDED |
| cash | AWAITING_PAYMENT | * | * | unreachable | | |

Terminal payment states FAILED, VOIDED, REFUNDED never change.

simulate (§5.5, §6.4, coordinator decision 2): owner only (404 for anyone else, any state), then payment
must be PENDING (else 409 ORDER_INVALID_TRANSITION), then the order moves as `system`.
- simulate on a cash order (payment PENDING while PLACED/PREPARING/OUT_FOR_DELIVERY): must not pay it;
  system has no legal move from PLACED, so 409 and nothing written.

§5.3 invariant: a card order that reached PLACED (status PLACED, PREPARING, OUT_FOR_DELIVERY, DELIVERED, or
CANCELLED from one of those) has payment SUCCEEDED, or REFUNDED after the cancel. A card order cancelled
from AWAITING_PAYMENT has FAILED (decline) or VOIDED (expiry, owner cancel).

§5.4: one transaction = conditional order UPDATE (id, status=$from, version=$v), OrderEvent insert, payment
change. Zero rows → 409 ORDER_CONFLICT.

Expiry (§5.5 + decisions 4, 5): every minute, cancels card orders AWAITING_PAYMENT with created_at strictly
older than now − 15 min; first tick 1 min after boot; never two runs at once.
