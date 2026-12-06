# Review 6213490559 on #50

- Reviewed commit: `afb7964adbdb15b3038bb3874b7226426b5471c4`
- Submitted: 2026-12-06T22:05:08Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/50#pullrequestreview-6213490559

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit afb7964adbdb15b3038bb3874b7226426b5471c4, run in a scratch clone on codebox (the head merged with `main` 4df0126 gives the same tree, 3a5f846).

**Pass with conditions.** Every check is green at this head, the plan's live scenario passes in en and vi, and none of my probes found a leak between visitors, a double cancel, a wrong order cancelled or a lost or repeated history row. One condition: no test protects visitors from seeing each other's orders on the two new pages. Changing one argument in either query key makes the next visitor see the previous visitor's whole order, and all 216 unit and 8 e2e tests still pass (S1). PR 13 rewrites how `/orders/:id` fetches its data, so this protection needs a test before then.

Logs: [review](https://github.com/KaneNguyen03/poke-life/tree/6cef991327b606a1a31f4e3a8a1f5dfd9072bf38/pr/50/afb7964/review-20261206T214422Z) (start with `summary.md`; probes in `probes/`, mutants in `mutants/`), [live scenario](https://github.com/KaneNguyen03/poke-life/tree/e0fe87f4baaf8176a2242dcc1c4f073bcf1fa0b5/pr/50/afb7964/live-20261206T214415Z).

## What I ran

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0: web 216, api 116, domain 191, contracts 11 |
| Build, then lint again | `npm run build && npm run lint` | exit 0, exit 0 |
| Database | `npm run db:reset` | exit 0 |
| Integration | `npm run test:int -w @poke-life/api` | 245/245 |
| e2e, three runs | `npm run test:e2e` ×3 | 8 passed, 8 passed, 8 passed (24.0 s, 25.0 s, 28.4 s); no flake |
| Carried checkout test (decision 10) | `npx playwright test e2e/ordering.spec.ts -g 'stays disabled…' --repeat-each 10` | 10/10 |
| Checkout untouched | `git diff origin/main...HEAD -- apps/web/src/features/checkout` | empty |
| Scope | `node scripts/guards/plan-scope.mjs --pr 50` | `19 changed, 0 outside the section`, exit 0 |
| CI at the head | `gh pr checks 50`, e2e job log | all green; e2e job ran 8 tests, 8 passed |
| Secrets | `gitleaks git . --log-opts=origin/main..HEAD`, plus a scan of each commit's diff and message for addresses, ports and tokens | no leaks; no match in either commit |
| Comments | added-line scan for `//`, `/*`, `#` | none (the three hits are `#{order.number}` and two URL globs) |
| Merge result | `git merge-tree --write-tree origin/main afb7964` | 3a5f846, the head's tree |
| Locales | key and placeholder parity of `en.json` and `vi.json` | 191 keys each, no difference; the Vietnamese reads naturally |
| Body figures | `git diff --numstat` by kind | product 483, locales 70, tests 605, total 1,158; 35 new keys per locale; 216 web tests. All match the body |

### Live scenario (plan PR 12), on the built apps, each locale after `npm run db:reset`

| Pass condition | Expected | en | vi |
|---|---|---|---|
| Sauce bowl in the builder | 525 kcal, 100,000 ₫ | 525 kcal, 100,000 ₫ | 525 kcal, 100.000 ₫ |
| Each cash order placed | PLACED, 115,000 ₫ | PLACED, 115,000 ₫ ×2 | PLACED, 115.000 ₫ ×2 |
| Customer's orders through the API, before → after | 0 → 2 | 0 → 2 (second PLACED/PENDING, first CANCELLED/VOIDED) | 0 → 2 (same) |
| First order's timeline ends in | Cancelled | Placed → Cancelled, no Cancel button | Đã đặt → Đã hủy, no Cancel button |
| History | 1 cancelled, 1 placed | Placed, Cancelled (newest first) | Đã đặt, Đã hủy |
| Second sandbox (new browser context) at the first order's URL | "not found" | "We cannot find this order.", page and API 404, URL unchanged, 0 fields | "Không tìm thấy đơn hàng này.", 404, URL unchanged, 0 fields |

I looked at the screenshots: the cancelled order, the history and the signed-out offer read correctly in both languages.

### My probes at the head (Playwright, through the repo's harness: `probes/*.qa.ts`)

| Probe | Result |
|---|---|
| A signs out on `/orders/<A's id>`; B starts a demo on the same page, then opens `/orders`, then A's URL in-app (A's entries still cached). A MutationObserver checks every DOM change for A's id, number, name, phone, address and note, and B's own requests are held 700 ms | `leaks: []`. While held, B sees only "Loading your order…" / "Loading your orders…", then "not found" / "You have no orders yet." |
| Same, A signs out on `/orders`, B starts on the menu and navigates there | `leaks: []` |
| Signed-out visitor on both pages | "Try the demo" and the sign-in form, URL unchanged, no header "Orders" link, nothing of A |
| Six statuses (8 orders, with the demo admin moving them; also VOIDED, REFUNDED, SUCCEEDED), detail and history, en and vi, field by field against `GET /orders/:id`: number, status, Cancel, pay link, lines (localised names), subtotal, delivery, total, kcal, method, payment status, name, phone, address, note, timeline (status, who, reason, time) | 0 mismatches. Cancel shows for AWAITING_PAYMENT and PLACED only, as §5.4 gives the owner; Pay now only for AWAITING_PAYMENT |
| Cancel: real double click on "Yes, cancel it" | 1 POST, CANCELLED |
| Cancel in two tabs, one after the other | second tab: 409 `ORDER_INVALID_TRANSITION`, refetch, Cancelled, "This order can no longer be cancelled." |
| Cancel in two tabs at the same moment | 200 and 409 `ORDER_CONFLICT`; see N2. Other orders untouched (API: z CANCELLED, y PLACED, x CANCELLED) |
| 409 path live in vi (admin moves the order to PREPARING while the page is open) | "Đơn hàng này không thể hủy được nữa.", status "Đang chuẩn bị", no Cancel |
| Lost answer after a committed cancel (API 200, browser given a 500 or a reset) | "We could not confirm that the order was cancelled. Try again.", order still shown Placed with Cancel; API says CANCELLED. A second press gets 409, refetches, shows Cancelled |
| Card order awaiting payment | Cancel and Pay now shown; cancelling gives CANCELLED, "Not charged", API `paymentStatus` VOIDED |
| "Pay now" after a lost cancel answer on a card order | the pay page says "This order was cancelled before it was paid.", has no Pay button; API CANCELLED/VOIDED |
| History paging with 45 orders | 20 → 40 → 45 rows, 45 unique, same ids and order as the API, numbers strictly descending; requests `?limit=20`, `?limit=20&cursor=67`, `?limit=20&cursor=47` (the last `number` of each page), all valid under `orderPageQuerySchema`; no Load more after the last page |
| A new order placed between pages 2 and 3 | no row repeated or hidden; the new order appears on top after a reload |
| Load more fails (500) | after 4 requests (N5): "Something went wrong. Try again.", the 20 rows kept, Load more enabled; the retry loads 40 |

### Mutants (one at a time; web unit = `npx vitest run --root apps/web`, e2e = `npm run build -w @poke-life/web && npx playwright test`)

None repeats the author's twelve.

| Id | Change | Result |
|---|---|---|
| #47's mutant | `CheckoutPage.tsx:360` bypasses `shownState` | **killed** by `ordering.spec.ts:269` (Expected "Placing your order…", Received "Place order"), exit 1 |
| M1 | `OrdersPage.tsx:28` history key `['orders']` without the viewer | **survived** unit and e2e. My probe: B's `/orders` shows A's row (#81, time, status, total, payment status, link to A's order) while B's own fetch is pending |
| M2 | `OrderPage.tsx:193` `orderQuery(customer, 'customer', orderId)` | **survived** unit and e2e. My probe: B at A's URL sees A's whole order, with name, phone, address, note and a Cancel button, while B's fetch is pending |
| M3 | cursor = last `number` + 1 | killed: `OrdersPage.test.tsx` "asks for the next page with the last number…" |
| M4 | cursor = first `number` of the page | killed: same test |
| M5 | equal timestamps in reverse API order (`toReversed().toSorted(…)`) | survived (N4) |
| M6 | timeline time formatted with `'en'` | killed: `OrderPage.test.tsx` "writes each event's time in the visitor's locale" |
| M6b | `timeZone` dropped in `formatDateTime` | killed: 3 tests (runner in UTC) |
| M7 | `OrderPage.tsx:121` pay link when `paymentStatus === 'PENDING'` (Pay now on every cash order) | survived (N3) |
| M7b | same condition in the history | killed: `OrdersPage.test.tsx` "lists each order…" |
| M8 | Cancel button calls `onConfirm` (no question asked) | unit survived; killed by `orders.spec.ts:9` and `:81` |
| M9 | header "Orders" when status is not `unknown` | killed: `Header.test.tsx` "shows Orders only to a signed-in customer" |
| M10 | not-found screen also prints `order.phone` | **survived** unit and e2e (S1) |
| M11 | `OrderFlow` without its `${viewer}:${orderId}` key | survived (N4) |
| M12 | `isOrderMissing` without `VALIDATION_FAILED` | killed: `OrderPlacedPage.test.tsx` "says not found for a 404 or a malformed id" |

8 of 14 killed. The 6 survivors are S1 (M1, M2, M10), N3 (M7) and N4 (M5, M11).

## Blockers

None.

## Should fix

**S1. Nothing tests that the two new pages never show one visitor's order to the next.** The head is correct: both pages key their cache by the signed-in user (`OrdersPage.tsx:28`, `OrderPage.tsx:193`) and remount on a change of user (`OrderPage.tsx:242`, `OrdersPage.tsx:145`), and my probes saw nothing of A at any moment. But the only thing preventing a leak is the viewer argument in each key, and changing it fails no test:
- M1 (`queryKey: ['orders']`) and M2 (`orderQuery(customer, 'customer', orderId)`): 216/216 unit, 8/8 e2e. With M2, my probe `account.qa.ts:43` shows B a page with A's "Order #82", "Alice Probe", "0912345678", "11 Alpha Lane QA", "alpha-note-QA" and a Cancel button (`mutants/M2-detail-key-no-viewer.probe.log`; the API's 404 then hides it). With M1, B's history shows A's row (`mutants/M1-history-key-no-viewer.probe.log`).
- M10: the 404 test at `OrderPage.test.tsx:232` checks for only five patterns (`data-field`, the section, `#42`, the name, the street). If the not-found screen prints the phone, note or total, the test still passes, so decision 6 ("nothing of the order") is only partly tested.

The plan scenario's second sandbox uses a fresh browser context, so its cache is empty and it cannot catch either key. PR 13 rewrites how `/orders/:id` fetches (socket events, refetch on reconnect) and PR 14 builds on these pages, so this should be tested before they land. Fix, on this PR:
1. An e2e test in `e2e/orders.spec.ts`: A places an order and opens it; A signs out; B starts a demo in the same tab and goes to `/orders` and to A's URL in-app (not `goto`, which drops the cache). Hold B's `GET /orders…` with `page.route` and check that nothing of A shows while it waits. `probes/account.qa.ts` in the logs does this and fails on M1 and M2.
2. In the 404 unit test, compare the HTML with an order cached to the HTML without one (`render(order, { error: missing })` against `render(undefined, { error: missing })`), so any field of the order fails it.

## Notes

**N1. Times are shown in `Asia/Ho_Chi_Minh` with no zone label** (`format.ts:13,19`). §7.3 names that zone only for bucketing the admin statistics. The plan asks for "the visitor's locale", and that is met (en "Dec 7, 2026, 4:18 AM", vi "04:19 7 thg 12, 2026"). The zone is a reasonable choice for a shop in Vietnam, and PR 14's board will want it, but it is the author's choice, not the design's. A visitor elsewhere sees a time that does not match their clock: on this host, at 21:18 UTC on 6 December, the order showed "Dec 7, 2026, 4:18 AM". Adding `timeZoneName: 'short'` ("GMT+7") would make it unambiguous.

**N2. When two tabs cancel at the same moment, the losing tab keeps showing "Placed".** The API answers it `409 ORDER_CONFLICT`. Decision 2 treats that as "another failure", so `order-cancel.ts:19` leaves the order as it was: Placed, with Cancel and "We could not confirm…". The message is true, and a second press gets 409 `ORDER_INVALID_TRANSITION`, refetches and shows Cancelled. But a conflict (§5.4) means the order changed underneath, so refetching on it as well would avoid one stale screen. PR 13's live updates will also cover this.

**N3. Nothing tests when the order page shows "Pay now"** (the author's departure 4, `OrderPage.tsx:121`). M7 shows Pay now on every cash order and passes every test, because the `buttons()` helper in `OrderPage.test.tsx` reads only `<button>`s. One assertion on `href="/pay/` for an AWAITING_PAYMENT order and a PLACED cash order would cover it.

**N4. Two survivors with no effect a user could reach today.** M5: equal timestamps can come in either order, but the API itself breaks ties by a random id (`order.views.ts:6`), and transitions are separate transactions. M11: the per-order remount key on `OrderFlow` is untested. Without it, a refusal notice could carry over between two order pages opened one after the other.

**N5. The history query uses TanStack's default retry** (3 retries with backoff, for every error, 4xx included), whereas `orderQuery` stops retrying below 500. A failing Load more shows its alert only after about 7 s (4 requests in my probe), and the button stays disabled during that time. Reusing `orderQuery`'s `retry` in `historyQuery` (`OrdersPage.tsx:26-32`) would match.

**N6. CodeRabbit's cache-binding point is real, but this PR cannot reach it.** I ran it (`account.qa.ts:142`): a dev account A has a history request in flight, gets a 401, and meanwhile signs out while sandbox guest B signs in. The client retries with B's token and caches B's page under A's key. When A signs back in, B's order row shows until the refetch lands. It needs a real account that signs back in within the cache's 5 minutes. On the public demo every customer is a sandbox guest who cannot sign back in. I agree it belongs in the shared client, not section 12. A one-line follow-up there, removing the customer slot's queries when the session changes, would also drop A's orders from memory after sign-out.

**N7. After a retried cancel that the first press had already committed,** the page shows Cancelled next to "This order can no longer be cancelled.". It is true but reads oddly. Optional: when the refetched status is CANCELLED, say the order is cancelled.

## The author's departures

1. **Size: 1,158 lines against a target of 600.** I read all of it. Product code is 483 lines (under the target); the excess is tests (605) and locales (70). The proposed split would have spread `SignInFirst`, `formatDateTime` and the locale keys across reviews. Only the 34-line carried test is independent, so one PR was the better choice.
2. **`Asia/Ho_Chi_Minh` with the visitor's locale.** The locale is what the plan asks for, and it holds. §7.3 does not ask for the zone; see N1. It is safe and deterministic and costs later PRs nothing.
3. **`adminPost` in `e2e/fixtures.ts`.** It mirrors `getWithToken`: the token is per test, the fetch runs inside that test's own admin page (so the test's own `cf-connecting-ip` applies), and there is no module state. It weakens no fixture rule that PRs 13, 14 and 18 inherit, and PR 13's admin-tab transition can reuse it.
4. **Pay link on `/orders/:id`.** It is safe: the pay page fetches the order again, and the API accepts a payment only while it is PENDING. Its condition is untested (N3).
5. **"Could not confirm" wording.** The reason is true: I reproduced a committed cancel whose answer was lost (API CANCELLED, page told 500). The earlier wording, "The order was not cancelled", would have been false there. The new wording is the honest one.
6. **History pages of 20.** This is within §6.1's limit of 50. The cursor contract is unchanged (checked against `orderPageQuerySchema`), and nothing later depends on 50.
7. **The three CodeRabbit points declined.** react-hook-form is not a dependency, and adding it needs a `package.json` the builder may not touch; `SignInFirst` reuses `AuthForm` as checkout does, so I agree. The cache binding: N6, I agree. "Pay now" after an unconfirmed cancel: reproduced, harmless (the pay page shows "cancelled" with no Pay button), so I agree.

Decision 10's test, carried from #47: it fails on #47's mutant, passes 10/10 at the head, and the checkout feature is untouched.

## Checklist

| Item | Result | Evidence |
|---|---|---|
| scope | pass | `plan-scope.mjs --pr 50`: 19 changed, 0 outside section 12 (`Header.tsx` under `@routes`, `format.ts` under `@locales`); nothing under `apps/api/`, `packages/`, `scripts/`, `.claude/`, `.github/`, `playwright.config.ts` or any `package.json` |
| tests_added | pass | `OrderPage.test.tsx`, `OrdersPage.test.tsx`, `Header.test.tsx`, `routes.test.tsx`, `format.test.ts`, `OrderPlacedPage.test.tsx`, `e2e/orders.spec.ts` (2), `e2e/ordering.spec.ts` (1); S1 asks for one more |
| failing_first | pass | the author's 12 breaks, each shown failing (PR comment with its logs); I made the carried test fail with #47's mutant (exit 1); 6 of my mutants fail the unit tests this PR adds (M3, M4, M6, M6b, M7b, M9) and M8 fails its e2e |
| no_comments | pass | no added comment in either commit |
| no_secrets | pass | gitleaks: no leaks in 2 commits; no address, port or token in either commit's diff or message, nor in the PR body or answers |
| live_scenario | pass | en and vi tables above; [live log](https://github.com/KaneNguyen03/poke-life/tree/e0fe87f4baaf8176a2242dcc1c4f073bcf1fa0b5/pr/50/afb7964/live-20261206T214415Z) |

## Not verified

- A real access-token expiry during a request: I simulated it with a 401 (N6).
- Browsers other than Chromium, and narrow screens.
- The Allure upload: not run, as the brief forbids it.
- PR 13 and PR 14 fit: judged by reading their plan sections, not by running anything.
- Two `click()` calls in one script task send two cancels (200, then 409); the page ends Cancelled, with the "could not confirm" notice. A physical double click sends one, so I do not count it as a finding.

Verdict: pass with conditions

