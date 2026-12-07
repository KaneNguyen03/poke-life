# PR #50 re-review evidence at 63b1f0d4f1a1e4106835acf2994b9c2680ed6f09

Clone: `scripts/qa/scratch.sh new 63b1f0d…` (head merged with main 6cf541e: the head already contains it). Ports are redacted as `<api-port>`, `<web-port>`, `<db-port>`. Commands that could fetch packages ran as `npx --no-install`.

## Verification (01-40)
npm ci 0 · lint 0 · typecheck 0 · unit 0 (web 220, api 116, domain 191, contracts 11) · build 0 · lint after build 0 · db:reset 0 · test:int 245/245 · test:e2e 9/9 three times · new same-tab test 10/10 (`--repeat-each 10`).

## Mutants (mutants/, snippets in mutants/src/<id>.from|.to)
| id | change | unit (web, 220) | e2e (9) | my probe |
|---|---|---|---|---|
| M1 (last round) | OrdersPage.tsx history key ['orders'] | survived | killed: orders.spec.ts:112 "Loading your orders…" | |
| M2 (last round) | OrderPage.tsx orderQuery(customer, 'customer', orderId) | survived | killed: orders.spec.ts:112 "Loading your order…" | |
| M10 (last round) | not-found screen prints order.phone | killed: OrderPage.test.tsx:284 | | |
| M7 (last round) | detail pay link when paymentStatus PENDING | killed: OrderPage.test.tsx:186 | | |
| W1 | OrderPage.tsx:219 refetch only when refusal.refused (only on ORDER_INVALID_TRANSITION) | survived | survived | conflict.qa.ts C2: no GET after ORDER_CONFLICT (expected 1, received 0) |
| W2 | OrderPage.tsx:222 setCancel(afterRefetch(refusal, refusal, …)) | survived | survived | conflict.qa.ts C2b: "Cancel order" enabled again while the second cancel is in flight |
| W3 | afterRefetch: CANCELLED notice only when refused | killed: OrderPage.test.tsx:147 | | |
| W4 | afterRefetch: the two ifs swapped | killed: OrderPage.test.tsx:147 | | |
| W5 | retryOnlyServerErrors: status <= 500 | killed: OrdersPage.test.tsx:127 | | |
| W6 | formatDateTime hour '2-digit' | killed: 3 tests | | |
| W7 | no setCancel(refusal) before the refetch | survived | killed: orders.spec.ts:159 | |
| W8 | historyQuery retries every error | killed: OrdersPage.test.tsx:127 | | |
| W9 | OrderPage viewer = 'customer' | survived | killed: orders.spec.ts:112 | |
| W10 | History viewer = "customer", no key | survived | killed: orders.spec.ts:112 | |

## Probes at the head (probes/, outputs 5x-*)
- account.qa.ts: leaks [] on the same page and after navigating; the dev-account misattribution (N6 of last round) still reproduces.
- conflict.qa.ts: C1 real two-tab race: 200 + 409 ORDER_CONFLICT; the losing tab shows Cancelled, "This order was cancelled." (vi "Đơn hàng này đã bị hủy."), no buttons. C2: refetch held after a conflict, Cancel pressed again: no enabled button after the refetch lands, final "This order was cancelled.". C2b (card order paid meanwhile, refetch returns PLACED): "Cancelling… (disabled)" kept while the second cancel is in flight; it then cancels (API CANCELLED/REFUNDED). C3: a late stale PLACED answer to the first refetch is ignored; the page stays CANCELLED.
- retry.qa.ts: Load more failing with 500: 4 requests, alert after 7.5 s; 429: 1 request, 0.14 s; 404: 1 request, 0.26 s; connection reset: 4 requests, 7.4 s. Rows kept, Load more enabled.
- statuses.qa.ts: 8 orders, six statuses, detail and history, en and vi, field by field against the API, times with "GMT+7": 0 mismatches.
- cancel.qa.ts: double click 1 POST; two tabs in sequence: 409 ORDER_INVALID_TRANSITION → "This order was cancelled."; at once: 200 + ORDER_CONFLICT → the losing tab Cancelled, "This order was cancelled."; 409 in vi; lost answer then second press: "This order was cancelled."; card cancel VOIDED; Pay now after a lost answer leads to "cancelled before it was paid", no Pay button.

## Live scenario (separate folder, live-…)
en on the built apps after `npm run db:reset`: all conditions pass.
