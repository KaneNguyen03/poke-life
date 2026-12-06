# PR #50 review evidence at afb7964adbdb15b3038bb3874b7226426b5471c4

Clone: `scripts/qa/scratch.sh new afb7964…` (head merged with main 4df0126: same tree, 3a5f846). This checkout's ports are redacted as `<api-port>`, `<web-port>`, `<db-port>`.

## Verification (files 01-40)
npm ci 0 · lint 0 · typecheck 0 · unit 0 (web 216, api 116, domain 191, contracts 11) · build 0 · lint after build 0 · db:reset 0 · test:int 245/245 · test:e2e 8/8 three times · carried checkout test 10/10 (`--repeat-each 10`).

## Mutants (mutants/, snippets in mutants/src/<id>.from|.to)
| id | change | unit (web, 216) | e2e (8) | my probe |
|---|---|---|---|---|
| B8 (#47 reviewer) | CheckoutPage.tsx:360 bypasses shownState | n/a | killed: ordering.spec.ts:269 "Placing your order…" | |
| M1 | OrdersPage.tsx:28 queryKey ['orders'] (no viewer) | survived | survived | account.qa.ts: B's /orders shows A's row (#81, time, status, total, payment status, link to A's order) while B's own fetch is held |
| M2 | OrderPage.tsx:193 orderQuery(customer, 'customer', id) | survived | survived | account.qa.ts: B on A's URL sees A's whole order (name, phone, address, note, Cancel) while B's fetch is held |
| M3 | nextCursor last number + 1 | killed: OrdersPage.test "asks for the next page…" | | |
| M4 | nextCursor first number | killed: same test | | |
| M5 | timeline ties reversed (toReversed().toSorted) | survived | survived | |
| M6 | Timeline time formatted with 'en' | killed: OrderPage.test "writes each event's time…" | | |
| M6b | format.ts timeZone dropped (runner TZ UTC) | killed: 3 tests | | |
| M7 | OrderPage.tsx:121 pay link when paymentStatus PENDING | survived | survived | |
| M7b | OrdersPage pay link when paymentStatus PENDING | killed: OrdersPage.test "lists each order…" | | |
| M8 | Cancel button calls onConfirm (no confirmation) | survived | killed: orders.spec.ts:9 and :81 | |
| M9 | Header Orders link when status !== 'unknown' | killed: Header.test "shows Orders only to a signed-in customer" | | |
| M10 | not-found screen also renders order.phone | survived | survived | |
| M11 | OrderFlow without its viewer:orderId key | survived | survived | |
| M12 | isOrderMissing without VALIDATION_FAILED | killed: OrderPlacedPage.test "says not found for a 404 or a malformed id" | | |

## Probes at the head (probes/, outputs 51-54)
- account.qa.ts: A signs out on /orders/:id, B starts a demo there, then /orders, then A's URL in-app: leaks [] (MutationObserver over every DOM change, B's fetches held 700 ms). Same after navigating via the menu. Signed-out offer on both pages, URL unchanged.
- account.qa.ts, CodeRabbit point: dev account A's history request answered 401 while A signs out and B signs in; the client retries with B's token and caches B's page under A's key; A signs back in and sees B's order row until the refetch lands. Needs a returning real account: not reachable for sandbox guests.
- cancel.qa.ts: real double click: 1 POST. Two click() in one task (not physical input): 2 POSTs, 200 + 409, page CANCELLED with the "could not confirm" notice. Two tabs one after the other: 409 ORDER_INVALID_TRANSITION, refetch, Cancelled + "can no longer be cancelled". Two tabs at once: 200 + 409 ORDER_CONFLICT; losing tab keeps Placed + Cancel + "could not confirm". 409 path in vi: "Đơn hàng này không thể hủy được nữa.", "Đang chuẩn bị", no Cancel. Lost answer (500, abort) after a committed cancel: "could not confirm", Placed + Cancel; second press 409 → refetch → Cancelled + "can no longer be cancelled". Card AWAITING_PAYMENT: Cancel + Pay now, cancel → CANCELLED/VOIDED. Lost answer on a card order: Pay now still shown, the pay page says "This order was cancelled before it was paid." with no Pay button; API CANCELLED/VOIDED.
- statuses.qa.ts: 8 orders covering all six statuses (and REFUNDED, VOIDED, SUCCEEDED), detail and history, en and vi, field by field against the API: 0 mismatches.
- paging.qa.ts: 45 orders: 20/40/45 rows, 45 unique, same ids and order as the API, strictly descending; requests ?limit=20, ?limit=20&cursor=67, ?limit=20&cursor=47 (last number of each page), all valid under orderPageQuerySchema; an order placed between pages 2 and 3 neither repeated nor hid one; no Load more after the last page. Failing Load more: 4 requests (TanStack default retry), then "Something went wrong. Try again.", 20 rows kept, Load more enabled; retry loads 40.

## Live scenario (separate folder, live-…)
en and vi on the built apps, each after `npm run db:reset`: all conditions pass.
