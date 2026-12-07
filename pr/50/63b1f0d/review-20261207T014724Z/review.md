# Review 6214620611 on #50

- Reviewed commit: `63b1f0d4f1a1e4106835acf2994b9c2680ed6f09`
- Submitted: 2026-12-07T01:47:24Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/50#pullrequestreview-6214620611

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 63b1f0d4f1a1e4106835acf2994b9c2680ed6f09, run in a scratch clone on codebox (the head already contains `main` 6cf541e).

**Pass.** Last round's S1 is closed: removing the viewer from either page's cache key now fails a test, and so does printing an order field on the not-found screen. N1, N2, N3, N5 and N7 are closed, and I checked each live. Every check is green at this head, and the plan's live scenario passes. The new conflict-refetch code behaves correctly in every race I drove. The one gap is a Note: no test fails if the page stops refetching after `ORDER_CONFLICT` or if the newer-request guard is bypassed where the page calls it (N1). That should be tested in PR 13, which rewires this page's data.

Logs: [review](https://github.com/KaneNguyen03/poke-life/tree/dbec03fc9d4bfb7d0347cc9e1c50b24c83350961/pr/50/63b1f0d/review-20261207T013933Z) (start with `summary.md`; probes in `probes/`, mutants in `mutants/`), [live scenario](https://github.com/KaneNguyen03/poke-life/tree/1f785f07d183c8876df946999cc3dc523eaa7901/pr/50/63b1f0d/live-20261207T013922Z).

## What I ran

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` (lockfile unchanged since `4df0126`) | exit 0 |
| Lint, typecheck | `npm run lint`, `npm run typecheck` | exit 0, exit 0 |
| Unit | `npm test` | exit 0: web 220, api 116, domain 191, contracts 11 |
| Build, then lint again | `npm run build && npm run lint` | exit 0, exit 0 |
| Database, integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | exit 0, 245/245 |
| e2e, three runs | `npm run test:e2e` ×3 | 9 passed, 9 passed, 9 passed (36.8 s, 31.1 s, 34.2 s); no flake |
| New same-tab test | `npx --no-install playwright test e2e/orders.spec.ts -g 'next visitor on the same tab' --repeat-each 10` | 10/10 |
| CI at the head | `gh pr checks 50`, e2e job log | all green (`review-verdict` skipped on the push); e2e job: 9 passed |
| Merge content | `git diff 6cf541e 63b1f0d -- scripts .github .claude docs` | empty |
| Untouched paths | `git diff origin/main...HEAD -- apps/web/src/features/checkout apps/api packages` | empty |
| Scope | `node scripts/guards/plan-scope.mjs --pr 50` | `19 changed, 0 outside the section`, exit 0 |
| Comments | added-line scan for `//`, `/*`, `#` since `afb7964` | none |
| Secrets | `gitleaks git . --log-opts=origin/main..HEAD`; each new commit's diff and message scanned for addresses, ports and tokens | no leaks; no match in `ab43c63`, `de134d4`, `f67b6d0`, `cff34d1`, `7b6935d` or `63b1f0d` |
| Body | `wc -l`, `git diff --numstat` by kind | 40 lines; 1,355 = product 521 + locales 70 + tests 764, as the body says; "220 web tests" matches |

### Live scenario (plan PR 12), en, on the built apps after `npm run db:reset`

| Pass condition | Expected | Actual |
|---|---|---|
| Customer's orders through the API, before → after | 0 → 2 | 0 → 2 (second PLACED/PENDING, first CANCELLED/VOIDED) |
| Each cash order (sauce bowl) | 525 kcal, 115,000 ₫ | 525 kcal, 115,000 ₫ ×2 |
| First order's timeline ends in | Cancelled | Placed → Cancelled, times "Dec 7, 2026, 8:34 AM GMT+7", no Cancel button |
| History | 1 cancelled, 1 placed | Placed, Cancelled |
| Second sandbox (new browser context) at the first order's URL | "not found" | "We cannot find this order.", page and API 404, URL unchanged, 0 fields |

### Last round's findings, at this head

| Finding | How I checked | Result |
|---|---|---|
| S1 viewer in the cache keys | M1 (`queryKey: ['orders']`) and M2 (`orderQuery(customer, 'customer', orderId)`) re-run | **closed**: both fail `orders.spec.ts:112` (`Expected: "Loading your orders…"` / `"Loading your order…"`, A's data shown instead). My `account.qa.ts` at the head: `leaks: []` on the same page and after navigating |
| S1 not-found screen | M10 (prints `order?.phone`) re-run | **closed**: fails `OrderPage.test.tsx:284` (the HTML with an order cached must equal the HTML with none) |
| N1 zone label | `statuses.qa.ts` (8 orders, six statuses, detail and history, en and vi, against the API) | **closed**: 0 mismatches. "Dec 7, 2026, 8:12 AM GMT+7" and "08:12 GMT+7 7 thg 12, 2026" in both places that show a time (`OrdersPage.tsx:78`, `OrderPage.tsx:103`, both through `format.ts:15`). Pinned by `format.test.ts`, `OrderPage.test.tsx` and `OrdersPage.test.tsx` in both locales |
| N2 two tabs at once | `conflict.qa.ts` C1: a real race, tabs released together | **closed**: 200 + 409 `ORDER_CONFLICT`; the losing tab refetches and shows Cancelled, "This order was cancelled." (vi "Đơn hàng này đã bị hủy."), no buttons |
| N3 pay-link condition | M7 re-run | **closed**: fails `OrderPage.test.tsx:186` |
| N5 history retries | `retry.qa.ts`: Load more failing in four ways | **closed**: 429 gives 1 request and the alert after 0.14 s, 404 gives 1 request (0.26 s); 500 and a reset connection give 4 requests (about 7.4 s), as `orderQuery` does. Rows kept, Load more enabled |
| N7 notice after a retried cancel | `cancel.qa.ts` lost answer (500, reset), then a second press | **closed**: 409 `ORDER_INVALID_TRANSITION`, refetch, Cancelled, "This order was cancelled." |

### The new conflict-refetch code (`cff34d1` + `7b6935d`), driven live with two tabs and held responses

The race CodeRabbit found: after a `409 ORDER_CONFLICT` the page refetches, and Cancel stays visible meanwhile. If the customer pressed Cancel again before the refetch landed, the refetch overwrote the request in flight and enabled the buttons again. `afterRefetch` (`order-cancel.ts:31-40`) now applies the refetched status only while its own refusal is still the current state (`order-cancel.ts:36`). The fix is correct: the guard is on identity, and a newer state always wins.

| Probe | Result |
|---|---|
| C2: conflict, refetch held, Cancel pressed again, refetch returns CANCELLED | while held: Placed, "Cancel order", "We could not confirm…"; after the refetch lands: Cancelled, no enabled button; the second answer (409 `ORDER_INVALID_TRANSITION`) ends at "This order was cancelled." |
| C2b: same, on a card order paid meanwhile, so the refetch returns a still-cancellable PLACED | after the refetch lands: Placed, "Cancelling… (disabled)", "Keep it (disabled)", so the newer request was kept; it then cancels (API CANCELLED/REFUNDED) |
| C3: a late answer to the first refetch, fulfilled with a stale PLACED body after a newer refetch showed CANCELLED | ignored: the page stays Cancelled with "This order was cancelled." (TanStack cancels the older fetch, and the guard keeps the newer state) |

A late refetch does not overwrite a newer state, does not show a cancelled order as placed, and does not leave Cancel enabled on a cancelled order. While a conflict's refetch is pending, Cancel stays enabled on an order the server has already cancelled. Pressing it gets 409 and ends at "This order was cancelled.", so that window is harmless.

### The new e2e test (`ab43c63`, `orders.spec.ts:112`)

It is the test S1 asked for. A uses her own name, phone, address and note. B starts a demo in the same tab and reaches `/orders` through the header link and A's URL through an in-app `pushState`, so A's cached entries are still in memory. Each of B's requests is held, and the test checks "Loading…" and none of A's number, fields or id while B waits, then "not found". It passed 10/10. It leaves nothing behind: its routes belong to that test's own page and context, which close with the test, and the test after it in the file (`:159`) passed in all three full runs.

### Mutants (one at a time; web unit, then `npm run build -w @poke-life/web && npx --no-install playwright test`)

Last round's M1, M2, M7 and M10 are in the table above. Ten new ones, on lines changed since `afb7964`:

| Id | Change | Result |
|---|---|---|
| W1 | `OrderPage.tsx:219` refetch only when `refusal.refused` (only after `ORDER_INVALID_TRANSITION`, as before N2) | **survived** unit and e2e. My C2: no refetch after a conflict (`Expected: 1, Received: 0` GETs) |
| W2 | `OrderPage.tsx:222` `setCancel(afterRefetch(refusal, refusal, …))` (the guard bypassed at the call site) | **survived** unit and e2e. My C2b: "Cancel order" enabled again, with "We could not confirm…", while the second cancel is in flight |
| W3 | `afterRefetch`: "This order was cancelled." only when `refusal.refused` | killed: `OrderPage.test.tsx:147` |
| W4 | `afterRefetch`: the CANCELLED and not-cancellable checks swapped | killed: `OrderPage.test.tsx:147` |
| W5 | `retryOnlyServerErrors`: `status <= 500` | killed: `OrdersPage.test.tsx:127` |
| W6 | `formatDateTime`: `hour: '2-digit'` | killed: 3 tests |
| W7 | no `setCancel(refusal)` before the refetch (stuck on "Cancelling…") | unit survived; killed: `orders.spec.ts:159` |
| W8 | `historyQuery` retries every error | killed: `OrdersPage.test.tsx:127` |
| W9 | `OrderPage`: `viewer = 'customer'` | unit survived; killed: `orders.spec.ts:112` |
| W10 | `<History viewer="customer" />`, no key | unit survived; killed: `orders.spec.ts:112` |

12 of 14 killed. The 2 survivors are N1.

## Blockers

None.

## Should fix

None.

## Notes

**N1. No test covers the page's refetch after a conflict** (`OrderPage.tsx:219-222`). The author says so too. W1 (no refetch after `ORDER_CONFLICT`) and W2 (the newer-request guard bypassed where the page calls it) pass all 220 unit and 9 e2e tests. The unit tests pin `orderMovedUnderneath` and `afterRefetch` as functions, and the 409 e2e test only exercises `ORDER_INVALID_TRANSITION`. My probes show what each regression costs: W1 brings back last round's stale "Placed" after a two-tab race, and W2 re-enables Cancel while a second cancel is in flight. Neither cancels a wrong order, leaks data or ends in a wrong final state, so this is not a condition for this merge. PR 13 replaces how this page learns of status changes, though, so its brief should carry an e2e test of this path. It can be deterministic: answer the cancel with `409 ORDER_CONFLICT` through `page.route`, hold the refetch, press again, and check the buttons. `probes/conflict.qa.ts` C2 and C2b do this and fail on W1 and W2.

**N2. Last round's N4 and N6 stand, as the coordinator recorded.** I re-ran N6 at this head: with a dev account and a forced 401, the shared client still caches B's page under A's key. It is unreachable for sandbox guests, and its fix belongs to `apps/web/src/shared/api/`.

## Not verified

- The live scenario in vi: I ran it in en, as this brief asks; vi was run last round, and every vi string and time format is covered by `statuses.qa.ts` and `conflict.qa.ts` here.
- In C2 and C2b the first `409 ORDER_CONFLICT` is synthetic (a `page.route` answer), so that the race is deterministic. C1 produced real `ORDER_CONFLICT` answers from the API in both locales.
- Browsers other than Chromium, and narrow screens.
- The Allure upload: not run, as the brief forbids it.

## Checklist

| Item | Result | Evidence |
|---|---|---|
| scope | pass | `plan-scope.mjs --pr 50`: 19 changed, 0 outside section 12; the merge brought no `scripts`, `.github`, `.claude` or `docs` change; no `checkout`, `apps/api` or `packages` change |
| tests_added | pass | `orders.spec.ts:112`; `OrderPage.test.tsx:147`, `:177`, `:186`, `:284`; `OrdersPage.test.tsx:127`; time expectations in three files |
| failing_first | pass | the author ran M1, M2, M10, M7 and the old rules red on `afb7964` (fix-round logs); I made M1, M2, M7, M10 and W3 to W10 fail the new tests at this head |
| no_comments | pass | no added comment since `afb7964` |
| no_secrets | pass | gitleaks clean; no address, port or token in any new commit's diff or message |
| live_scenario | pass | en table above; [live log](https://github.com/KaneNguyen03/poke-life/tree/1f785f07d183c8876df946999cc3dc523eaa7901/pr/50/63b1f0d/live-20261207T013922Z) |

```json
{
  "verdict": "pass",
  "commit": "63b1f0d4f1a1e4106835acf2994b9c2680ed6f09",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "No test covers the page's refetch after a conflict: W1 and W2 survive; PR 13 should carry an e2e test of it",
      "evidence": [
        { "file": "apps/web/src/features/orders/OrderPage.tsx", "line": 219 },
        { "file": "apps/web/src/features/orders/OrderPage.tsx", "line": 222 },
        { "link": "https://github.com/KaneNguyen03/poke-life/tree/dbec03fc9d4bfb7d0347cc9e1c50b24c83350961/pr/50/63b1f0d/review-20261207T013933Z" }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Last round's N4 and N6 stand, as the coordinator recorded",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope --pr 50: 19 changed, 0 outside section 12; the merge brought only main's files; no checkout, apps/api or packages change" },
    "tests_added": { "result": "pass", "reason": "a same-tab e2e test and unit tests for the 409 notices, the newer-request guard, the pay link, the retry rule, the 404 screen and the zone label" },
    "failing_first": { "result": "pass", "reason": "the author's red runs on afb7964, and M1, M2, M7, M10 and W3 to W10 fail the new tests at this head" },
    "no_comments": { "result": "pass", "reason": "no added comment since afb7964" },
    "no_secrets": { "result": "pass", "reason": "gitleaks clean; no address, port or token in any new commit" },
    "live_scenario": { "result": "pass", "reason": "en on the built apps after db:reset: 0 to 2 orders, timeline ends Cancelled, history 1 cancelled and 1 placed, second sandbox gets not found" }
  }
}
```

Verdict: pass

