# PR 50 fix round for review 6213490559, head 63b1f0d

Commits on top of afb7964:
- ab43c63 (S1), de134d4 (N1), f67b6d0 (N5), cff34d1 (N2, N7, N3).
- 7b6935d: keeps a newer cancel request when the order fetched after a conflict arrives (from CodeRabbit on cff34d1).
- 63b1f0d: merge of origin/main 6cf541e (#49: scripts/qa, docs, a workflow; no product path).

`refetch-guard-removed.txt`: 7b6935d's new test fails with the guard removed (exit 1).

## Red: on afb7964 (`red-on-afb7964/`, scratch clone of afb7964)

Command per mutant: `npx vitest run --root apps/web && npm run build -w @poke-life/web && npm run db:reset && npx playwright test`.

| Mutant | Change | Result on afb7964 |
|---|---|---|
| M1 | `OrdersPage.tsx` `queryKey: ['orders']` | exit 0: 216 unit, 8 e2e passed |
| M2 | `OrderPage.tsx` `orderQuery(customer, 'customer', orderId)` | exit 0: 216 unit, 8 e2e passed |
| M10 | not-found screen also prints `order?.phone` | exit 0: 216 unit, 8 e2e passed |
| M7 | detail pay link when `paymentStatus === 'PENDING'` | exit 0: 216 unit, 8 e2e passed |

`new-tests-on-old-code.txt`: the new head's unit test files run against afb7964's code, exit 1. Five tests fail: conflict and refetch (N2, N7: the functions do not exist), times in both pages and `format.test.ts` (N1: no zone name), and the history retry (N5: `retry is undefined`).

## Green: on cff34d1 (`green-on-cff34d1/`, scratch clone of cff34d1)

| Mutant or old rule | Command | Exit | Failing line |
|---|---|---|---|
| M1 | build, db:reset, `npx playwright test e2e/orders.spec.ts -g "next visitor on the same tab"` | 1 | `orders.spec.ts:141` "Loading your orders…" not found (A's cached row shown) |
| M2 | same | 1 | `orders.spec.ts:152` "Loading your order…" not found; the failure screenshot showed B A's order #1 with name, phone, address, note and Cancel |
| M10 | `npx vitest run --root apps/web src/features/orders src/shared/i18n` | 1 | `OrderPage.test.tsx:278` not-found HTML with an order cached differs from the HTML with none |
| M7 | same | 1 | `OrderPage.test.tsx:185` "links an unpaid card order to its pay page, and no other order" |
| N5 old: no `retry` in `historyQuery` | same | 1 | `OrdersPage.test.tsx:140` "retries a page only after a server error or a lost answer…" |
| N2 old: no refetch on `ORDER_CONFLICT` | same | 1 | `OrderPage.test.tsx:160` `[false, true, false, false]` vs `[true, true, false, false]` |
| N7 old: "can no longer be cancelled" beside Cancelled | same | 1 | `OrderPage.test.tsx:167` |
| N1 old: no `timeZoneName` | same | 1 | `OrderPage.test.tsx:264`, `OrdersPage.test.tsx`, `format.test.ts` |

## Full local sequence (`clean-clone/`, fresh clone of 63b1f0d; the same run at cff34d1 is in `clean-clone-cff34d1/`)

npm ci, lint, typecheck, unit (contracts 11, domain 191, api 116, web 220), build, lint, db:reset,
test:int 245/245, test:e2e 9/9 twice, then the new S1 e2e test `--repeat-each 5`: 5/5. Every step exited 0.
The second e2e run started at a 1-minute load of 4.37, above the agreed 4. It passed.

## Live (`live/` at 63b1f0d and `live-cff34d1/`, built apps after `npm run db:reset`; same results)

- Two tabs on one order, both cancel requests held and released together. The answers were `[200, CANCELLED]` and `[409, ORDER_CONFLICT]`.
  - Winning tab: Cancelled, no notice.
  - Losing tab: fetched the order again; shows Cancelled, "This order was cancelled.", no buttons, timeline Placed → Cancelled (`conflict-losing-tab-en.png`).
- Times with the zone name: en "Dec 7, 2026, 6:35 AM GMT+7"; vi "06:35 GMT+7 7 thg 12, 2026" on the order (`conflict-losing-tab-vi.png`) and in the history (`history-vi.png`).
