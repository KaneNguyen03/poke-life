# Rules derived from the design and the brief, written before reading the PR's code

## §5.4: may the owner cancel? (to = CANCELLED, actor = owner)

| Status            | Owner may cancel | Source row in §5.4                                    | Payment after an owner cancel (§5.5) |
|-------------------|------------------|-------------------------------------------------------|--------------------------------------|
| AWAITING_PAYMENT  | yes              | AWAITING_PAYMENT → CANCELLED: system, owner           | PENDING → VOIDED (card)              |
| PLACED            | yes              | PLACED → CANCELLED: owner, admin                      | cash PENDING → VOIDED; card SUCCEEDED → REFUNDED |
| PREPARING         | no               | PREPARING → CANCELLED: admin only                     | -                                    |
| OUT_FOR_DELIVERY  | no               | OUT_FOR_DELIVERY → CANCELLED: admin, reason required  | -                                    |
| DELIVERED         | no               | terminal                                              | -                                    |
| CANCELLED         | no               | terminal                                              | -                                    |

Any other pair: 409 ORDER_INVALID_TRANSITION. Lost version race: 409 ORDER_CONFLICT.

## Decision 3: /orders/:id must show (API only)
number; status; timeline; lines with names in the visitor's locale; totals (subtotal, delivery fee, total) and kcal;
payment method; payment status; contact name; phone; address; note.

## Decision 4: timeline
order.events, oldest first; per event: status in words, who moved it (actor), reason when present, time in visitor's locale. Fetched, not live.

## Decision 5: /orders
newest first; per row: number, time, status, total, payment status. Cursor = last `number` of the page; "load more".
Empty → says so, links to menu. AWAITING_PAYMENT order → link to its pay page.

## Decision 2: cancel
Ask once; button disabled in flight; success → render the order from the answer; 409 ORDER_INVALID_TRANSITION → refetch, hide Cancel,
say "can no longer be cancelled" (en + vi); other failure → order left as it was, say so.

## Decision 6: someone else's / missing order → "not found", nothing of the order, nothing of an earlier order on screen.
## Decision 7: signed out → "Try the demo" or sign in, staying on the page.
## Decision 8: header "Orders" for signed-in customer only; link from /order-placed/:id.
## Decision 9: sauce bowl rice1 salmon1 edamame1 shoyu1 = 240+180+60+45 = 525 kcal; 100,000 ₫; 115,000 ₫ with delivery.
## Decision 10: e2e test in e2e/: Place order stays disabled while in flight after a side is added in another tab; exactly one order.
## §6.1 pagination: cursor-based, at most 50 items; empty list 200 [].
## §7.3: statistics bucketed in Asia/Ho_Chi_Minh (admin stats); plan PR 12: "Times show in the visitor's locale".
