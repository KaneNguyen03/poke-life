## Why

Plan PR 12: a customer sees their orders at `/orders`, opens one at `/orders/:id` with its timeline, and cancels it while cancellation is allowed. PR 13 (live tracking) and PR 14 (admin board) build on these two pages.

## What changed

- `/orders`: newest first, with number, time, status, total and payment status. It pages with the API's `cursor` (the last `number`, 20 per page) and "Load more", which says so when it fails. An empty history links to the menu, and an unpaid card order links to its pay page.
- `/orders/:id`: the committed order (number, status, lines named in the visitor's locale, totals, kcal, payment method and status, contact, phone, address, note) and the fetched timeline, oldest first, with who moved it and why.
- Cancel shows exactly when `canTransition(status, 'CANCELLED', 'owner')` allows it. It asks once in place and is disabled while the request is in flight. A 409 (`ORDER_INVALID_TRANSITION` or `ORDER_CONFLICT`) fetches the order again and says what it is now: cancelled, or no longer cancellable. Any other failure leaves the order as it was and says so.
- A 404 (someone else's order, or none) shows "not found" and no field of any order, even with an earlier order cached. A signed-out visitor gets "Try the demo" or sign-in and stays on the page.
- An "Orders" header link for a signed-in customer, a link from `/order-placed/:id` to its order, `formatDateTime` in `format.ts`, and 35 new keys in each locale.
- e2e: `orders.spec.ts` covers the plan scenario, a real 409 on an order the kitchen started, and a test that the next visitor on the same tab sees nothing of the previous visitor's orders. `ordering.spec.ts` gets the test carried over from #47's review (N1).

## Scope
Every changed path is in section 12. `apps/web/src/app/Header.tsx` falls under routes (`apps/web/src/app/**`), and `apps/web/src/shared/i18n/format.ts` under locale files (`apps/web/src/shared/i18n/**`).

## Tradeoffs

- Size: 1,355 changed lines against the 600 target (product 521, locales 70, tests 764). The coordinator accepted it as one PR.
- Times are formatted by the visitor's locale in `Asia/Ho_Chi_Minh`, the shop's zone, and carry its name (GMT+7). The tests give the same result on any runner.

## Blast Radius
Web only: no API, contract or domain change, and checkout is untouched. `OrderPlacedPage` gains one link and exports `isOrderMissing`. The header shows one more link when signed in.

## Verification

- Unit: all 220 web tests pass at `63b1f0d`. Cancel shows for PLACED and AWAITING_PAYMENT, not for the other four statuses, and follows the domain table. Times are checked in en and vi. The timeline is oldest first. Paging uses the last `number` as cursor. The 409 paths, the 404 (the same screen with or without an order cached), the pay link and the history's retry rule are covered, and the locales have the same keys.
- e2e: 9/9 twice, and the same-tab test 5/5, on a fresh clone of `63b1f0d`. The full sequence there (lint, typecheck, unit, build, lint, `db:reset`, `test:int` 245/245, `test:e2e`) exited 0 at every step.
- Breaks: the brief's 12 breaks, and review 6213490559's mutants M1, M2, M10 and M7, each fail a test. Details are in the comments ([fix-round logs](https://github.com/KaneNguyen03/poke-life/tree/de08f2a7cddf99c12e83a99f25426b2e229f84b7/pr/50/63b1f0d/fix-20261207T001306Z)).
- Live plan scenario at `2739984`, on the built apps after `npm run db:reset`, in en and vi ([logs](https://github.com/KaneNguyen03/poke-life/tree/2288429b11042bcdcc3ee27879beaa24b66352b7/pr/50/2739984/live-20261206T184852Z)):

| Pass condition | Expected | en | vi |
|---|---|---|---|
| First order's timeline ends in | Cancelled | Placed → Cancelled | Đã đặt → Đã hủy |
| History, newest first | 1 placed, 1 cancelled | Placed, Cancelled | Đã đặt, Đã hủy |
| Second sandbox (private window) at the first order's URL | not found | "We cannot find this order.", 0 fields, API 404 | "Không tìm thấy đơn hàng này.", 0 fields, API 404 |
| Customer's orders through the API, before → after | 0 → 2 | 0 → 2 (PLACED, CANCELLED) | 0 → 2 (PLACED, CANCELLED) |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

