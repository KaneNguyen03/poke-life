---- coderabbitai 2026-12-06T18:45:04Z
<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- review_stack_entry_start -->

<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/50?scope=ghh_OusAJGA4HG8ljoOV0wJvVx8NmnZIjc2DdjmxOu0xZWA&amp;cs_source=review_comment"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg" alt="Explain Change →" height="32"></picture></a>

<!-- review_stack_entry_end -->
<!-- walkthrough_start -->

<details>
<summary><strong>Walkthrough</strong></summary>
<dl>
<dd>
<br>

The web app adds order-history and order-detail pages, links them from navigation and order confirmation, and supports cancellation with status feedback. The changes also add localized order content, date formatting, and browser and end-to-end tests.

**Changes: Customer orders**

|Layer / File(s)|Summary|
|:---|:---|
|**Order routes and entry links** <br> `apps/web/src/app/Header.tsx`, `apps/web/src/app/Header.test.tsx`, `apps/web/src/app/routes.tsx`, `apps/web/src/app/routes.test.tsx`, `apps/web/src/features/orders/OrderPlacedPage.tsx`, `apps/web/src/features/orders/OrderPlacedPage.test.tsx`, `apps/web/src/shared/i18n/locales/en.json`, `apps/web/src/shared/i18n/locales/vi.json`|Adds `/orders` and `/orders/:orderId` routes, shows the Orders navigation link for signed-in sessions, and links order confirmation to order details.|
|**Order history and sign-in** <br> `apps/web/src/features/orders/OrdersPage.tsx`, `apps/web/src/features/orders/OrdersPage.test.tsx`, `apps/web/src/features/orders/SignInFirst.tsx`, `apps/web/src/shared/i18n/format.ts`, `apps/web/src/shared/i18n/format.test.ts`, `apps/web/src/shared/i18n/locales/en.json`, `apps/web/src/shared/i18n/locales/vi.json`|Adds paginated order history, signed-out sign-in prompts, localized order details, and date formatting in the `Asia/Ho_Chi_Minh` time zone.|
|**Order details and cancellation** <br> `apps/web/src/features/orders/OrderPage.tsx`, `apps/web/src/features/orders/OrderPage.test.tsx`, `apps/web/src/features/orders/order-cancel.ts`, `apps/web/src/features/orders/OrderPlacedPage.tsx`|Adds order detail rendering and event timelines. Cancellation requests show confirmation and in-flight states, handle refusals, and refetch the order after a refusal.|
|**Order flow end-to-end coverage** <br> `e2e/fixtures.ts`, `e2e/ordering.spec.ts`, `e2e/orders.spec.ts`|Adds authenticated admin POST support for end-to-end tests. Tests cover checkout submission while another tab changes the cart, order history, and cancellation outcomes.|

<!-- change_assessment_start -->


**Estimated code review effort:** 3 (Moderate) | ~30 minutes

<!-- change_assessment_commit:"afb7964adbdb15b3038bb3874b7226426b5471c4" -->
<!-- change_assessment_priority:{"version":1,"urgency":"p2","manual":false} -->
**Change:** Feature
<!-- change_assessment_end -->

**Possibly related PRs**

- [KaneNguyen03/poke-life#32](https://github.com/KaneNguyen03/poke-life/pull/32): Adds the web API client, session slot, Header, and typed translations used by the order pages.
- [KaneNguyen03/poke-life#47](https://github.com/KaneNguyen03/poke-life/pull/47): Adds the order confirmation page and Playwright harness extended by this change.

</dd>
</dl>
</details>

<!-- walkthrough_end -->
<details>
<summary><strong>Merge Risk:</strong> <strong><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/risk-unassessed-16.svg" width="16" height="16" align="absmiddle" alt=""></picture> Minimal</strong> · up to <code>afb79</code></summary>
<dl>
<dd>
<br>

<!-- final_review_risk_start -->
<!-- final_review_risk_label
**Merge Risk:** **⚪ Minimal** · up to `afb79`
-->
<!-- final_review_risk_coverage:{"sourceCommitId":"afb7964adbdb15b3038bb3874b7226426b5471c4","coveredCommitId":"afb7964adbdb15b3038bb3874b7226426b5471c4","kind":"reviewed"} -->

This adds order history, order details and cancellation to the web app. No remaining merge-blocking risk is identified in the reviewed changes.
<!-- final_review_risk_end -->

</dd>
</dl>
</details>

<details>
<summary><strong>Security architecture risk:</strong> <strong><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/risk-normal-16.svg" width="16" height="16" align="absmiddle" alt=""></picture> Moderate</strong> · up to <code>afb79</code></summary>
<dl>
<dd>
<br>

<!-- architecture_review_start -->
<!-- architecture_review_label
### Security Architecture Review

**Security architecture risk:** **🟡 Moderate** · up to `afb79`
-->

Order history and detail can display another account’s cached order data after a session change in the same browser. The API still checks ownership and prevents duplicate cancellation. The cancellation notice now correctly reports uncertainty, but the page can still offer payment before it has checked whether cancellation succeeded.

This update could not fully reassess the [architecture findings from the earlier review](https://github.com/KaneNguyen03/poke-life/pull/50#pullrequestreview-6212526391).

**Architecture findings**
- **Minor · security · inferred:** Bind every history page to the account that authorized it before caching it. The query key captures the rendered viewer, but the shared customer client can use a replacement session during refresh or retry. The response can then be cached under the previous viewer and shown when that viewer returns while the entry is still retained. Remounting by viewer separates cache keys but does not validate which account produced the response. The list renders order summaries, but the cache holds full order records.
- **Minor · security · inferred:** The new detail route expands what a misattributed single-order cache entry can reveal: it renders contact details, address, note, and timeline from the shared order query. Unlike history, this exposure is limited to a specific order ID and requires a cached response authorized under the other account. The detail screen hides cached fields once a not-found response is known, but that check does not validate data rendered before the response arrives. Binding history alone would not protect this route.
- **Trivial · reliability · inferred:** After an unconfirmed cancellation of an unpaid order, the detail page still offers payment from the last known order state. Keeping the snapshot visible is intentional, but the action remains available even if cancellation committed before the response was lost. The handler immediately rereads the order only on ORDER_INVALID_TRANSITION. A payment-page refresh can correct the display, and apps-api checks payment eligibility at submission, so this is a stale action rather than evidence of a charge after cancellation. Reconcile the order or withhold the payment action while the outcome is unknown.

[View findings in the submitted review](https://github.com/KaneNguyen03/poke-life/pull/50#pullrequestreview-6212635211)

<details>
<summary><strong>Security review details</strong></summary>
<dl>
<dd>
<br>

**Security Blast Radius**
- _inferred_ — The confidentiality concern is limited to order records returned for a valid customer session and retained in the same browser cache. History can contain multiple pages of full records; detail exposure is per order. The API still scopes requests to the authenticated owner.

**Trust Boundaries and Controls**
- _observed_ — The browser’s eligibility check controls whether Cancel is displayed. The API applies the owner policy, scopes the order to the authenticated user, and independently checks the transition before writing.

**Public contracts**
- _observed_ — The new browser routes consume the existing owner list, detail, and cancellation endpoints using OrderView. History asks for 20 records and uses the last order number as the continuation cursor.

**Data and control flow**
- _observed_ — A successful cancellation replaces the cached single-order snapshot with the API response. History is a separate query and is not invalidated by this handler; it relies on the normal refetch when the history route remounts, rather than an immediate update.

**Resilience and Maintainability Implications**
- _observed_ — OrdersService commits the order status, timeline event, and payment update in one transaction. The guarded writes reject concurrent changes, and repeating a completed cancellation cannot apply it again. That protects server state, but does not tell a browser that lost the response whether its first request committed.
- _observed_ — The browser rereads the order after a transition refusal, but not after an unconfirmed failure or a write conflict. It retains the previous snapshot on those failures. The corrected notice communicates uncertainty; the payment action still uses that snapshot until a fresh read succeeds.

**Rollout and rollback**
- _inferred_ — The web release adds a way for customers to request cancellation, not a new authority to approve it. OrdersService checks ownership and eligibility when the request arrives and rejects races at the guarded write. Rolling back the web release removes the new UI but does not reverse committed cancellations; no new operator approval step or migration is evidenced.

</dd>
</dl>
</details>
<!-- architecture_review_end -->

</dd>
</dl>
</details>
<!-- pre_merge_checks_walkthrough_start -->

<details>
<summary><strong>Pre-merge checks: <sup><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-counter-passed-14-v2.svg" width="14" height="14" align="middle" alt="Passed" title="Passed"></picture></sup> 4</strong></summary>
<dl>
<dd>
<br>

|         Check name         |                                             Status                                             | Explanation                                                                                                                                                                                               |
| :------------------------ | :--------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|         Title check        | ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg) | The title "feat(web): order history, detail and cancel" names the main change in the changeset. The PR adds customer order history at /orders, order details at /orders/:orderId, and owner-initiated or… |
|     Linked Issues check    | ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg) | Check skipped because no linked issues were found for this pull request.                                                                                                                                  |
| Out of Scope Changes check | ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg) | Check skipped because no linked issues were found for this pull request.                                                                                                                                  |
|      Description Check     | ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg) | Check skipped - CodeRabbit’s high-level summary is enabled.                                                                                                                                               |

<details>
<summary><strong>Full details: Title check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The title "feat(web): order history, detail and cancel" names the main change in the changeset. The PR adds customer order history at /orders, order details at /orders/:orderId, and owner-initiated order cancellation with its confirmation flow and 409 handling. The title is concise, specific, and follows a conventional-commit style.

</dd>
</dl>
</details>

</dd>
</dl>
</details>

<!-- pre_merge_checks_walkthrough_end -->
<!-- finishing_touch_checkbox_start -->

<details>
<summary><strong>Finishing Touches</strong></summary>
<dl>
<dd>
<br>

<details open>
<summary><strong>Generate unit tests (beta)</strong></summary>
<dl>
<dd>
<br>

- [ ] <!-- {"checkboxId": "6ba7b810-9dad-11d1-80b4-00c04fd430c8", "radioGroupId": "utg-output-choice-group-unknown_comment_id"} --> Commit to this branch
- [ ] <!-- {"checkboxId": "f47ac10b-58cc-4372-a567-0e02b2c3d479", "radioGroupId": "utg-output-choice-group-unknown_comment_id"} --> Create a new PR

</dd>
</dl>
</details>

</dd>
</dl>
</details>

<!-- finishing_touch_checkbox_end -->

<!-- autopilot:start -->
- [ ] <!-- {"checkboxId":"2708ad07-9f24-4260-9c11-7dc76a49f2e3"} --> <strong title="Keep fixing CodeRabbit findings and required CI, and resolving merge conflicts">Autofix</strong> · Keep fixing CodeRabbit findings and required CI, and resolving merge conflicts
<!-- autopilot:end -->
---- KaneNguyen03 2026-12-06T18:54:51Z
## Breaks at 2739984

Each break was applied alone in a scratch clone of `2739984`, run, then reverted. None was pushed. The full diff, command and output of each one are in [`breaks/`](https://github.com/KaneNguyen03/poke-life/tree/2288429b11042bcdcc3ee27879beaa24b66352b7/pr/50/2739984/live-20261206T184852Z/breaks).

Unit command: `npx vitest run --root apps/web src/features/orders src/shared/i18n`. e2e command (B6w, B7w, B8): `npm run build -w @poke-life/web && npm run db:reset && npx playwright test <spec> -g <test>`.

| Break | Change | Exit | Failing line |
|---|---|---|---|
| B1 Cancel shown for PREPARING | `order-cancel.ts`: `canTransition(...) \|\| status === 'PREPARING'` | 1 | `OrderPage.test.tsx:94` "shows for AWAITING_PAYMENT and PLACED, and not for PREPARING, …" |
| B2a the page's own status list | `order-cancel.ts`: `['AWAITING_PAYMENT', 'PLACED'].includes(status)` | 1 | `OrderPage.test.tsx:113` "follows the domain table's owner -> CANCELLED rule, not a list of its own" (`['AWAITING_PAYMENT','PLACED']` vs `['PREPARING']`) |
| B2b own list, still calling the domain once | `canTransition('PLACED', …) && [list].includes(status)` | 1 | same test, `:113` |
| B3 timeline newest first | `OrderPage.tsx`: sort `b.at - a.at` | 1 | `OrderPage.test.tsx:205` "shows the timeline oldest first, …" (also `:213`) |
| B4 time without the locale | `format.ts`: `new Intl.DateTimeFormat(undefined, …)` | 1 | `OrderPage.test.tsx:217` vi times; `OrdersPage.test.tsx:99` vi row; `format.test.ts` vi |
| B5 an order's fields shown on a 404 (client stubbed through the view's `order` and `error` props) | `OrderScreen`: `if (!order)` without `isOrderMissing(error)` | 1 | `OrderPage.test.tsx:227` "shows \"not found\" and no field of any order for a 404, even with an earlier order cached" |
| B6 Cancel enabled in flight | `OrderPage.tsx`: drop `disabled={sending}` on the confirm button | 1 | `OrderPage.test.tsx:123` "asks once, then disables both answers while the request is in flight" |
| B6w the page never enters "sending" | `OrderFlow`: `step: 'asking'` instead of `'sending'` | 1 | `e2e/orders.spec.ts:46` `expect(confirm).toHaveText('Cancelling…')` |
| B7 409 leaves Cancel visible | `cancelRefusalOf`: `refused: false` on `ORDER_INVALID_TRANSITION` | 1 | `OrderPage.test.tsx:135` "after 409 ORDER_INVALID_TRANSITION, hides Cancel and says …, in both locales" |
| B7b the view ignores the refusal | `CancelControl`: `shown = ownerCanCancel(status)` | 1 | same test, `:135` |
| B7w no refetch after the 409 | `OrderFlow`: `if (refusal.refused) return;` | 1 | `e2e/orders.spec.ts:107` `toHaveAttribute('data-status', 'PREPARING')` |
| B8 #47's reviewer mutant (decision 10) | `CheckoutPage.tsx:360`: `const state = held.lines === lines ? held.state : EDITING;` | 1 | `e2e/ordering.spec.ts:294` `expect(placeOrder).toHaveText('Placing your order…')` after the side lands in the other tab |

---- KaneNguyen03 2026-12-06T19:16:55Z
Answers to CodeRabbit's review of 2739984 (fixes in afb7964):

- **Pagination error beside the loaded orders:** fixed. See the thread on `OrdersPage.tsx`.
- **Unconfirmed cancellation vs confirmed refusal:** fixed by changing the wording. A failure other than `ORDER_INVALID_TRANSITION` still leaves the order as it was on screen, as the brief asks. The notice now reads "We could not confirm that the order was cancelled. Try again." (vi: "Chưa xác nhận được việc hủy đơn hàng. Vui lòng thử lại."), which stays true when a committed cancel's answer was lost. A retry then gets 409, the order is fetched again and shows as Cancelled.
- **react-hook-form in `SignInFirst`:** not changed here. It needs a new dependency, and this PR may not touch any `package.json`. No form in the web app uses react-hook-form yet. `SignInFirst` copies checkout's sign-in block on purpose: decision 7 asks for "what `/checkout` gives". Moving `AuthForm` and its four callers to react-hook-form is a separate change.
- **Binding cached history to the account that authorized it:** not changed here. It is the same pattern as `orderQuery` from #47, which keys by viewer and remounts on a viewer change. `OrderView` carries no owner field the page could check a response against. Binding a response to the token that fetched it belongs in the shared API client (`apps/web/src/shared/api/`), outside section 12. For it to happen, the same tab would need a sign-in to a second account mid-request, then a return to the first account within the cache's lifetime. Sandbox guests cannot sign back in.

---- KaneNguyen03 2026-12-06T19:22:49Z
Answers to CodeRabbit's review of afb7964 (no code change):

- **A misattributed cache entry on the detail route:** this is the same point as last round's history note, and the same answer applies. `/orders/:id` reads through `orderQuery` from #47, which `/pay/:id` and `/order-placed/:id` already share. A fix means binding each response to the principal whose token fetched it, inside the shared client (`apps/web/src/shared/api/`), outside section 12 and the brief's paths. The page cannot check it either: `OrderView` has no owner field. It needs one tab signed into a second account mid-request, then back into the first within the cache's lifetime. Sandbox guests cannot sign back in. I will pass it on as a follow-up for the client.
- **"Pay now" after an unconfirmed cancel of an unpaid order:** left as is. The brief's decision 2 refetches only after `409 ORDER_INVALID_TRANSITION` and leaves the order as it was after any other failure. The pay page fetches the order itself, and the API refuses a payment on a cancelled order (`409`, after which the pay page fetches again). As the review says, at worst the action shown is stale; no charge follows.

