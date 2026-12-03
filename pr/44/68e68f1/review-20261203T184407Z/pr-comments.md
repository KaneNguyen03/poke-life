=== coderabbitai 2026-12-03T15:59:46Z
<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- review_stack_entry_start -->

<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/44?scope=ghh_OusAJGA4HG8ljoOV0wJvVx8NmnZIjc2DdjmxOu0xZWA&amp;cs_source=review_comment"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg" alt="Explain Change →" height="32"></picture></a>

<!-- review_stack_entry_end -->
<!-- recent_review_status_start -->

No actionable comments were generated in the recent review.

<!-- recent_review_status_end -->
<!-- walkthrough_start -->

<details>
<summary><strong>Walkthrough</strong></summary>
<dl>
<dd>
<br>

The API now accepts simulated-card orders, exposes an owner-scoped payment simulation endpoint, and updates payment status with order transitions. A scheduled job cancels eligible pending card orders after 15 minutes. Tests cover transition behavior, payment simulation, expiry, and sandbox cleanup.

**Changes: Payment lifecycle**

|Layer / File(s)|Summary|
|:---|:---|
|**Payment status transitions and atomic order updates** <br> `apps/api/src/modules/orders/payment-step.ts`, `apps/api/src/modules/orders/orders.service.ts`, `apps/api/src/modules/orders/payment-step.test.ts`, `apps/api/test/orders/orders.transitions.int.test.ts`, `apps/api/test/payments/payments.consistency.int.test.ts`|`paymentStatusAfter` derives payment status from order transitions and card outcomes. `OrdersService.applyEvent` reads order and payment state in a `RepeatableRead` transaction and updates both together. Tests cover allowed transitions, rollback, and conflicts.|
|**Card order placement and payment simulation** <br> `packages/contracts/src/payments.ts`, `packages/contracts/src/index.ts`, `apps/api/src/modules/orders/order-placement.ts`, `apps/api/src/modules/payments/*`, `apps/api/src/app.module.ts`, `apps/api/test/orders/*`, `apps/api/test/payments/matrix-rows.ts`, `apps/api/test/authz/authz-matrix.int.test.ts`|Card orders proceed through placement. The owner-scoped `POST /payments/:orderId/simulate` endpoint accepts `succeed` or `decline` and applies the corresponding order event. Contracts, module wiring, and tests cover endpoint validation, authorization, outcomes, and idempotency.|
|**Scheduled expiry and sandbox cleanup** <br> `apps/api/src/modules/payments/payment-expiry.ts`, `apps/api/src/modules/payments/payment-expiry.scheduler.ts`, `apps/api/src/modules/payments/payment-expiry.scheduler.test.ts`, `apps/api/test/payments/payments.expiry.int.test.ts`, `apps/api/test/orders/sandbox.scope.int.test.ts`|`PaymentExpiry` cancels pending simulated-card orders created more than 15 minutes before its cutoff. The scheduler runs every 60 seconds, skips overlapping runs, and waits for active work on shutdown. Tests also cover expiry boundaries, failure handling, and sandbox cleanup.|

**Planted authorization defect case**

|Layer / File(s)|Summary|
|:---|:---|
|**S3 case metadata and defect patch** <br> `docs/quality/v1-defects.md`, `evals/planted/cases/v1-s3-simulate-anyones-order/*`|The defect register marks S3 done and links a planted case. The case metadata specifies an API integration-test check; its patch removes owner filters from payment lookup and update.|

<!-- change_assessment_start -->


**Estimated code review effort:** 4 (Complex) | ~50 minutes

<!-- change_assessment_commit:"68e68f1c6a59a4c281a4ac4ad74b5220f3c7313c" -->
<!-- change_assessment_priority:{"version":1,"urgency":"p2","manual":false} -->
**Change:** Feature · **Severity of issue fixed:** High
<!-- change_assessment_end -->

### Sequence Diagram(s)

```mermaid
sequenceDiagram
  participant Client
  participant PaymentsController
  participant PaymentsService
  participant OrdersService
  Client->>PaymentsController: POST payment outcome
  PaymentsController->>PaymentsService: simulate actor, order ID, outcome
  PaymentsService->>OrdersService: apply mapped order event
  OrdersService-->>PaymentsService: updated order view
  PaymentsService-->>Client: order view
```

**Possibly related PRs**

- [KaneNguyen03/poke-life#38](https://github.com/KaneNguyen03/poke-life/pull/38): Adds the order placement and transition code that this PR extends with simulated-card payment handling.
- [KaneNguyen03/poke-life#20](https://github.com/KaneNguyen03/poke-life/pull/20): Defines the planted-defect harness used by this PR’s S3 case.

</dd>
</dl>
</details>

<!-- walkthrough_end -->
<details>
<summary><strong>Merge Risk:</strong> <strong><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/risk-unassessed-16.svg" width="16" height="16" align="absmiddle" alt=""></picture> Minimal</strong> · up to <code>68e68</code></summary>
<dl>
<dd>
<br>

<!-- final_review_risk_start -->
<!-- final_review_risk_label
**Merge Risk:** **⚪ Minimal** · up to `68e68`
-->
<!-- final_review_risk_coverage:{"sourceCommitId":"68e68f1c6a59a4c281a4ac4ad74b5220f3c7313c","coveredCommitId":"68e68f1c6a59a4c281a4ac4ad74b5220f3c7313c","kind":"reviewed"} -->

This change adds simulated card payments with owner-only simulation and scheduled expiry for unpaid card orders. The summaries show the order and payment updates being tested for atomicity, ownership checks and expiry behavior, and no remaining merge-blocking risk was identified.
<!-- final_review_risk_end -->

</dd>
</dl>
</details>

<details>
<summary><strong>Architecture risk:</strong> <strong><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/risk-low-16.svg" width="16" height="16" align="absmiddle" alt=""></picture> Low</strong> · up to <code>68e68</code></summary>
<dl>
<dd>
<br>

<!-- architecture_review_start -->
<!-- architecture_review_label
### Architecture Summary

**Architecture risk:** **🔵 Low** · up to `68e68`
-->

The API now carries simulated-card orders through payment-aware transitions, and a scheduled expiry path cancels eligible unpaid orders while keeping order and payment updates atomic.

When a caller submits a UUID order ID and a succeed or decline outcome for their own pending simulated-card payment, the API applies the corresponding order transition; other owners and ineligible payments are rejected.

**Changed areas:** `apps/api`, `evals`, `packages/contracts`, `docs`

This update did not reassess the [architecture findings from the earlier review](https://github.com/KaneNguyen03/poke-life/pull/44#pullrequestreview-6173529987).

<details>
<summary><strong>Review details</strong></summary>
<dl>
<dd>
<br>

**Systems and components**
- _observed_ — apps/api (api) was modified; 22 changed files map to changed impact.
- _observed_ — 2 changed files mapped to evals.
- _observed_ — packages/contracts (library) was modified; 2 changed files map to changed impact.
- _observed_ — 1 changed file mapped to docs.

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
|         Title check        | ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg) | The title "feat(api): simulated payments and expiry" names the two main changes in the PR: simulated card-payment outcomes (the new POST /payments/:orderId/simulate endpoint and PaymentsService.simula… |
|     Linked Issues check    | ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg) | Check skipped because no linked issues were found for this pull request.                                                                                                                                  |
| Out of Scope Changes check | ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg) | Check skipped because no linked issues were found for this pull request.                                                                                                                                  |
|      Description Check     | ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg) | Check skipped - CodeRabbit’s high-level summary is enabled.                                                                                                                                               |

<details>
<summary><strong>Full details: Title check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The title "feat(api): simulated payments and expiry" names the two main changes in the PR: simulated card-payment outcomes (the new POST /payments/:orderId/simulate endpoint and PaymentsService.simulate) and scheduled expiry for unpaid card orders (PaymentExpiry and PaymentExpiryScheduler). It is specific, uses conventional-commit form, and is a single short sentence. It does not mention the payment-aware order transitions or the defect register and S3 eval case, which is acceptable since the title need not cover every detail.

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
<!-- recent_review_start -->

<h6>
<details>
<summary><strong><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/info.svg" width="12" height="12" align="absmiddle" alt=""></picture> Recent review info</strong></summary>
<dl>
<dd>
<br>

<!-- review_info_content -->
<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/cog-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/cog.svg" width="16" height="16" align="absmiddle" alt=""></picture> Run configuration</strong></summary>
<dl>
<dd>
<br>

- **Source mode**: Auto
- **Repository**: Unavailable
- **Branch**: Unavailable
- **File**: No configuration file from this repository applied
- **Commit**: Unavailable
- **Layers**: defaults
- **Review profile**: CHILL
- **Plan**: Advanced
- **Run ID**: `4959ad4a-cb68-418b-9f81-4294546326ac`

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture> Commits</strong></summary>
<dl>
<dd>
<br>

Reviewing files that changed from the base of the PR and between 7b497b3799f48fa2e8e0ce972879e3037fc113b8 and 68e68f1c6a59a4c281a4ac4ad74b5220f3c7313c.

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files selected for processing: 3</strong></summary>
<dl>
<dd>
<br>

* `docs/quality/v1-defects.md`
* `evals/planted/cases/v1-s3-simulate-anyones-order/case.json`
* `evals/planted/cases/v1-s3-simulate-anyones-order/defect.patch`

</dd>
</dl>
</details>

**Included review availability:** This review used your included allowance. Your plan provides up to 10 included reviews per hour; 8 remain after this review.

</dd>
</dl>
</details>
</h6>

<!-- recent_review_end -->
=== KaneNguyen03 2026-12-03T16:49:35Z
## Build evidence for 68e68f1

Each break was applied to the committed code of `68e68f1`. Its tests were run from `apps/api` once the 1-minute load was 4 or less, then the file was restored. Every log, with its diff and the exit code, is in [the saved build log](https://github.com/KaneNguyen03/poke-life/tree/4f9db246d8e36ecf5d9afe291ebaee5feb5179d6/pr/44/68e68f1/build-20261203T164824Z).

| # | Break | Tests run | Exit | Caught by |
| - | ----- | --------- | ---- | --------- |
| m1 | Decline mapped to `ORDER_CANCELLED` (`VOIDED`, not `FAILED`) | unit `payment-step.test.ts`; int `payments.simulate` | 1 / 1 | "system declines … leaves FAILED"; "gives CANCELLED and FAILED on a decline" |
| m2 | Payment update through `this.prisma`, not `tx` | int `orders.transitions` | 1 | "keeps neither the status change, its event nor the payment change when the transition fails at COMMIT" |
| m3a | `CASH_COLLECTED` dropped | unit `payment-step`; int `orders.transitions`, `payments.consistency` | 1 / 1 | "admin delivers … CASH … leaves SUCCEEDED"; the admin route table; the cash results test |
| m3b | `REFUNDED` skipped on a paid cancel (rule relaxed too) | unit `payment-step`; int `payments.consistency` | 1 / 1 | the 4 `REFUNDED` rows; "refunds a paid card order cancelled from PLACED / PREPARING / OUT_FOR_DELIVERY" |
| m4 | Consistency check removed | unit `payment-step`; int `payments.consistency` | 1 / 1 | the 3 rule rows of `REFUSED`; "refuses to move a card order in PLACED whose payment is PENDING with 500 INTERNAL" |
| m5 | Simulate scope without `userId` (lookup and `where`) | planted runner `--only v1-s3-simulate-anyones-order` | 0 (`CAUGHT`) | "simulating someone else’s order returns 404 … [v1:S3]" |
| m6a | State checked before ownership | int `authz-matrix` | 1 | `POST /payments/:orderId/simulate as customerB: expected 404, got 409` (and the next five callers) |
| m6b | Simulate acting as `owner` | int `payments.simulate` | 1 | "pays on succeed …" (`expected 409 to be 200`) and 3 more |
| m7a | Cutoff `<=` | int `payments.expiry` | 1 | "expires at 16 minutes, keeps 14 and exactly 15 …" (`expected 2 to be 1`) |
| m7b | 16-minute cutoff | int `payments.expiry` | 1 | "expires an order placed 16 minutes before the fake clock"; the boundary test (`expected +0 to be 1`) |
| m7c | Job stops at its first failure | int `payments.expiry` | 1 | "goes on past a candidate whose update fails"; "cancels each order once when two runs overlap" |
| m8 | Timer runs once at bootstrap | unit `payment-expiry.scheduler.test.ts` | 1 | "does not run at bootstrap, then runs once a minute" |
| m9 | Payment rows removed from the matrix | int `authz-matrix` | 1 | `POST /payments/:orderId/simulate: no row in the matrix` |
| m10 | `PaymentExpiryScheduler` not provided | unit `payment-expiry.scheduler.test.ts` | 1 | "is registered in AppModule …" (`Nest could not find PaymentExpiryScheduler`) |
| m11 | Scheduler never starts (`onApplicationBootstrap` renamed) | unit `payment-expiry.scheduler.test.ts` | 1 | "is registered in AppModule …" (`expected "run" to be called 1 times, but got 0`) |
| m12 | Payment written after the transaction | int `orders.transitions` | 1 | "keeps neither the status change nor its event when the payment write fails" |
| m13 | Pre-read without one snapshot (before the fix in this PR) | int `orders.transitions` | 1 | "answers 409 ORDER_CONFLICT, not 500, when another transition commits between reading the order and its payment" (`{ status: 500, code: 'INTERNAL' }`) |

Other runs on this head:

- Clean clone of `68e68f1` merged with `origin/main` `f05dde9`. `npm ci`, `lint`, `typecheck`, `test` (11 + 191 + 110 + 60), `build`, `lint` again, `db:reset` and `test:int -w @poke-life/api` (25 files, 237 tests) all exit 0.
- The built API with no database (`DATABASE_URL` on port 1): `/healthz` 200 at boot and after 75 s, and the process stays up. The first expiry tick logged `payment_expiry_failed` exactly 60 s after start.
- The planted runner: `CAUGHT v1-s3-simulate-anyones-order`, 1/1, exit 0.
- `gitleaks git . -c .gitleaks.toml --log-opts="origin/main..HEAD"`: no leaks. `plan-scope`: exit 0.
- New test paths for #41's feature map, which have no label yet: `apps/api/test/payments/` and `apps/api/src/modules/payments/`.
- CI on `68e68f1` is all green: [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/47151980034), [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/47151980036), [planted-defects](https://github.com/KaneNguyen03/poke-life/actions/runs/47151979968) (`planted-defects-db` 21/21 caught, including this case), [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/47151979966), [docs](https://github.com/KaneNguyen03/poke-life/actions/runs/47151980001) and [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/47151980033).

=== KaneNguyen03 2026-12-03T16:52:15Z
On CodeRabbit's two architecture notes (review of `7b497b3`): I'm leaving both unchanged on `68e68f1`.

- **Rolling back to the merge-base API.** Nothing is deployed before plan PR 21a, so there is no older API serving this database to roll back to, and no rows to reconcile (#38's N7). The deploy and rollback runbook belongs to PRs 21a and 21b.
- **`actorId: null` on simulate events.** This is deliberate. Design §5.4 gives `AWAITING_PAYMENT → PLACED`, and a declined card's `AWAITING_PAYMENT → CANCELLED`, to `system` only. If the route acted as `owner`, `succeed` would get 409; break m6b in the [evidence](https://github.com/KaneNguyen03/poke-life/pull/44#issuecomment-7385509748) shows this. Recording who started a simulation would need a column, and this PR adds no migration (#38's N4).

