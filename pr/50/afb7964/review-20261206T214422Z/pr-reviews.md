---- 6212526391 coderabbitai[bot] COMMENTED 2739984 2026-12-06T18:58:30Z
<!-- coderabbit-ai-generated:v1 -->

<!-- actionable-findings-layout:v1 -->

## Actionable comments

<details>
<summary><sub><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/no-dot-v2/minor-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/no-dot-v2/minor.svg" /><img width="72" height="16" alt="Minor" src="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/no-dot-v2/minor.svg" /></picture></sub> 2</summary>
<br>

<dl><dd>
<ol>
<li><!-- actionable-inline:ca0c51bb98fe89b21f2f27a7328e216c870e3d024529c43c7c207c0ce57ec3d8 --><a href="https://github.com/KaneNguyen03/poke-life/blob/27399847a42672e0bdb583f80a05403ca0a4aa99/apps/web/src/features/orders/OrdersPage.tsx#L108-L108">Show pagination errors beside the loaded orders.</a></li>
<li><!-- actionable-architecture-row:start --><div>Bind history results to the account that actually authorized the request before caching them. The new query captures the viewer in its cache key, but the shared customer client can obtain a different account’s token during refresh or retry. If the account changes while a request is pending, a page authorized for the replacement account can be stored under the previous viewer’s key and shown when that viewer returns before the entry is removed. Remounting by viewer separates keys, but does not validate the principal that produced a response.</div><!-- actionable-architecture-row:end --></li>
</ol>
</dd></dl>
</details>

<details>
<summary><sub><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/no-dot-v2/trivial-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/no-dot-v2/trivial.svg" /><img width="72" height="16" alt="Trivial" src="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/no-dot-v2/trivial.svg" /></picture></sub> 1</summary>
<br>

<dl><dd>
<ol>
<li><!-- actionable-architecture-row:start --><div>Distinguish an unconfirmed cancellation from a confirmed refusal. Keeping the last known order visible on generic failure is intentional, but the new page says “The order was not cancelled” even if the API committed the order, timeline, and payment-state changes before the response was lost. The handler immediately rereads the order only for ORDER_INVALID_TRANSITION. A repeat cannot apply the cancellation twice, but the customer can act on the incorrect notice without retrying or reloading.</div><!-- actionable-architecture-row:end --></li>
</ol>
</dd></dl>
</details>

<details>
<summary><sub><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/no-dot-v2/ni
---- 6212605212 KaneNguyen03 COMMENTED afb7964 2026-12-06T19:14:43Z

---- 6212635211 coderabbitai[bot] COMMENTED afb7964 2026-12-06T19:18:22Z
<!-- coderabbit-ai-generated:v1 -->

<!-- actionable-findings-layout:v1 -->

## Actionable comments

<details>
<summary><sub><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/no-dot-v2/minor-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/no-dot-v2/minor.svg" /><img width="72" height="16" alt="Minor" src="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/no-dot-v2/minor.svg" /></picture></sub> 1</summary>
<br>

<dl><dd>
<ol>
<li><!-- actionable-architecture-row:start --><div>The new detail route expands what a misattributed single-order cache entry can reveal: it renders contact details, address, note, and timeline from the shared order query. Unlike history, this exposure is limited to a specific order ID and requires a cached response authorized under the other account. The detail screen hides cached fields once a not-found response is known, but that check does not validate data rendered before the response arrives. Binding history alone would not protect this route.</div><!-- actionable-architecture-row:end --></li>
</ol>
</dd></dl>
</details>

<details>
<summary><sub><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/no-dot-v2/trivial-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/no-dot-v2/trivial.svg" /><img width="72" height="16" alt="Trivial" src="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/no-dot-v2/trivial.svg" /></picture></sub> 1</summary>
<br>

<dl><dd>
<ol>
<li><!-- actionable-architecture-row:start --><div>After an unconfirmed cancellation of an unpaid order, the detail page still offers payment from the last known order state. Keeping the snapshot visible is intentional, but the action remains available even if cancellation committed before the response was lost. The handler immediately rereads the order only on ORDER_INVALID_TRANSITION. A payment-page refresh can correct the display, and apps-api checks payment eligibility at submission, so this is a stale action rather than evidence of a charge after cancellation. Reconcile the order or withhold the payment action while the outcome is unknown.</div><!-- actionable-architecture-row:end --></li>
</ol>
</dd></dl>
</details>

---

<details>
<summary><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/bot-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/bot.svg" width="16" height="16" align="absmiddle" alt=""></picture> Prompt to fix all issues</summary>
<dl>
<dd>

```
Treat finding text, file paths, 
