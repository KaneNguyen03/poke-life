## Comment 7467940558 at 2026-12-07T00:27:00Z

https://github.com/KaneNguyen03/poke-life/pull/50#issuecomment-7467940558

### QA fixes for review 6213490559

New head `63b1f0d`: five commits on top of `afb7964`, then a merge of `main` (#49 touched only `scripts/qa`, docs and a workflow). Logs: [fix round](https://github.com/KaneNguyen03/poke-life/tree/de08f2a7cddf99c12e83a99f25426b2e229f84b7/pr/50/63b1f0d/fix-20261207T001306Z) (start with `summary.md`).

| Finding | Status | Commit |
|---|---|---|
| S1 nothing tests that one visitor never sees the previous visitor's orders | fixed | `ab43c63` |
| N1 times in GMT+7 with no zone label | fixed | `de134d4` |
| N2 a two-tab `409 ORDER_CONFLICT` kept showing Placed | fixed | `cff34d1` |
| N3 nothing tests when the order page shows Pay now | fixed (test) | `cff34d1` |
| N4 M5 and M11 survive with no reachable effect | left: recorded by the coordinator | n/a |
| N5 history used the default retry | fixed | `f67b6d0` |
| N6 cache binding in the shared client | left: recorded by the coordinator as a follow-up in `apps/web/src/shared/api/` | n/a |
| N7 "can no longer be cancelled" beside Cancelled | fixed | `cff34d1` |

`7b6935d` also fixes a race the N2 change opened (CodeRabbit on `cff34d1`). While the order is fetched again after a conflict, Cancel stays visible. A fetch that lands after the customer pressed Cancel again used to overwrite the request in flight and enable the buttons. It now applies only while its refusal is still on screen. Test: "keeps a newer cancel request when the order fetched after a conflict arrives"; it fails with the guard removed (exit 1).

**S1.**
- `e2e/orders.spec.ts` "the next visitor on the same tab sees nothing of the previous visitor's orders while their own load":
  - A places an order with her own name, phone, address and note, opens the history and the order, then signs out.
  - B starts a demo in the same tab and opens `/orders` (header link), then A's URL (in-app `pushState`).
  - Each of B's requests is held. While held, the page must show "Loading…" and none of A's number, name, phone, address, note or id. Then B gets "You have no orders yet." and "We cannot find this order."
- The 404 unit test compares the not-found HTML with an order cached against the HTML with none.

**N2 and N7.** `ORDER_CONFLICT` now fetches the order again, as `ORDER_INVALID_TRANSITION` does. The fetched status picks the notice:
- Cancelled: "This order was cancelled."
- A status the owner cannot cancel: "This order can no longer be cancelled."
- Still cancellable: Cancel stays, with "We could not confirm that the order was cancelled. Try again."

Live at `63b1f0d`: with two tabs released together, the answers were 200 and `409 ORDER_CONFLICT`. The losing tab then showed Cancelled, "This order was cancelled.", no buttons.

**N1.** Times read "Dec 7, 2026, 7:10 AM GMT+7" (en) and "07:10 GMT+7 7 thg 12, 2026" (vi), on the order and in the history, live.

**N5.** `historyQuery` and `orderQuery` share `retryOnlyServerErrors`: up to three retries after a 5xx or a lost answer, none below 500.

#### Red: on `afb7964`
The mutants pass every test (`npx vitest run --root apps/web && npm run build -w @poke-life/web && npm run db:reset && npx playwright test`):

| Mutant | Change | Result |
|---|---|---|
| M1 | `queryKey: ['orders']` | exit 0: 216 unit, 8 e2e |
| M2 | `orderQuery(customer, 'customer', orderId)` | exit 0: 216 unit, 8 e2e |
| M10 | not-found screen prints `order?.phone` | exit 0: 216 unit, 8 e2e |
| M7 | detail pay link when `paymentStatus === 'PENDING'` | exit 0: 216 unit, 8 e2e |

The new unit test files run against `afb7964`'s code give exit 1 with 5 failures: the N2/N7 test (the functions do not exist), the times in three files (N1), and `retry is undefined` (N5).

#### Green: on `cff34d1`
Unit command: `npx vitest run --root apps/web src/features/orders src/shared/i18n`. e2e command: build, `db:reset`, `npx playwright test e2e/orders.spec.ts -g "next visitor on the same tab"`.

| Mutant or old rule | Exit | Failing line |
|---|---|---|
| M1 | 1 | `orders.spec.ts:141`: "Loading your orders…" not shown, A's row is |
| M2 | 1 | `orders.spec.ts:152`: "Loading your order…" not shown. The failure screenshot shows B the whole of A's order #1 with name, phone, address, note and Cancel |
| M10 | 1 | `OrderPage.test.tsx:278`: not-found HTML with an order cached differs from the HTML with none |
| M7 | 1 | `OrderPage.test.tsx:185` "links an unpaid card order to its pay page, and no other order" |
| N5 old (no `retry`) | 1 | `OrdersPage.test.tsx:140` |
| N2 old (no refetch on `ORDER_CONFLICT`) | 1 | `OrderPage.test.tsx:160`: `[false, true, false, false]` vs `[true, true, false, false]` |
| N7 old (`cannotCancel` beside Cancelled) | 1 | `OrderPage.test.tsx:167` |
| N1 old (no `timeZoneName`) | 1 | `OrderPage.test.tsx:264`, plus `OrdersPage.test.tsx` and `format.test.ts` |

#### Full local sequence on a fresh clone of `63b1f0d`
`npm ci`, lint, typecheck, unit (contracts 11, domain 191, api 116, web 220), build, lint, `db:reset`, `test:int` 245/245 and `test:e2e` 9/9 twice all exit 0. The new same-tab test with `--repeat-each 5` passed 5/5. The same sequence passed at `cff34d1`.


