<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- review_stack_entry_start -->

<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/61?scope=ghh_OusAJGA4HG8ljoOV0wJvVx8NmnZIjc2DdjmxOu0xZWA&amp;cs_source=review_comment"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg" alt="Explain Change →" height="32"></picture></a>

<!-- review_stack_entry_end -->
<!-- This is an auto-generated comment: rate limited by coderabbit.ai -->

> [!WARNING]
> ## Review limit reached
> 
> You've used all free OSS reviews for now. Wait for the free limit to reset to keep reviewing this public repository.
> 
> **Next included review available in 46 minutes.**
> 
> [Check out review usage here](https://app.coderabbit.ai/dashboard/review-capacity?orgId=6cf402a2-3e8e-4422-96f3-9ed39d823d7f).
> 
> <details>
> <summary><strong>View limit details</strong></summary>
> <dl>
> <dd>
> <br>
> 
> **Limit details:** You’ve used the included review currently available.
> 
> [Learn how review limits work](https://docs.coderabbit.ai/management/rate-limits).
> 
> **Review configuration:**
> 
> <details>
> <summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/cog-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/cog.svg" width="16" height="16" align="absmiddle" alt=""></picture> Run configuration</strong></summary>
> <dl>
> <dd>
> <br>
> 
> - **Source mode**: Auto
> - **Repository**: [KaneNguyen03/poke-life](<https://github.com/KaneNguyen03/poke-life>)
> - **Branch**: [KaneNguyen03/pr13c-menu-builder-cart](<https://github.com/KaneNguyen03/poke-life/tree/KaneNguyen03%2Fpr13c-menu-builder-cart>)
> - **File**: [.coderabbit.yaml](<https://github.com/KaneNguyen03/poke-life/blob/dda78431833d0b0fc1bf2d27ebfb19b0443406b3/.coderabbit.yaml>)
> - **Commit**: [dda7843](<https://github.com/KaneNguyen03/poke-life/commit/dda78431833d0b0fc1bf2d27ebfb19b0443406b3>)
> - **Layers**: Repository YAML
> - **Review profile**: CHILL
> - **Plan**: Advanced
> - **Run ID**: `e7690833-47cf-4754-bce7-82ea487d624d`
> 
> </dd>
> </dl>
> </details>
> 
> <details>
> <summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture> Commits</strong></summary>
> <dl>
> <dd>
> <br>
> 
> Reviewing files that changed from the base of the PR and between d0ce95f84c0a20ab644f20afd66dc3b56921d30b and dda78431833d0b0fc1bf2d27ebfb19b0443406b3.
> 
> </dd>
> </dl>
> </details>
> 
> <details>
> <summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files selected for processing: 18</strong></summary>
> <dl>
> <dd>
> <br>
> 
> * `apps/web/src/app/Header.test.tsx`
> * `apps/web/src/app/Header.tsx`
> * `apps/web/src/features/bowl-builder/BowlBuilderPage.test.tsx`
> * `apps/web/src/features/bowl-builder/BowlBuilderPage.tsx`
> * `apps/web/src/features/bowl-builder/controls.tsx`
> * `apps/web/src/features/cart/CartPage.test.tsx`
> * `apps/web/src/features/cart/CartPage.tsx`
> * `apps/web/src/features/demo/DemoPanel.test.tsx`
> * `apps/web/src/features/demo/DemoPanel.tsx`
> * `apps/web/src/features/menu/MenuPage.test.tsx`
> * `apps/web/src/features/menu/MenuPage.tsx`
> * `apps/web/src/features/menu/ProductCard.test.tsx`
> * `apps/web/src/features/menu/ProductCard.tsx`
> * `apps/web/src/shared/i18n/locales/en.json`
> * `apps/web/src/shared/i18n/locales/vi.json`
> * `apps/web/src/shared/ui/Stepper.test.tsx`
> * `apps/web/src/shared/ui/Stepper.tsx`
> * `e2e/header.spec.ts`
> 
> </dd>
> </dl>
> </details>
> 
> </dd>
> </dl>
> </details>

<!-- end of auto-generated comment: rate limited by coderabbit.ai -->

<!-- recent_review_status_start -->

Architecture findings still apply to this revision. See Security Architecture Review.

<!-- recent_review_status_end -->
<!-- walkthrough_start -->

<details>
<summary><strong>Summary</strong></summary>
<dl>
<dd>
<br>

<!-- This is an auto-generated comment: release notes by coderabbit.ai -->

## Summary by CodeRabbit

* **New Features**
  * Added an image-led menu with a link to build a custom bowl.
  * Custom bowls now show ingredient dietary tags, selection indicators and portion limits. Cart items include bowl ingredient illustrations and product photos.
  * Added consistent quantity controls for bowls and cart items.

* **Improvements**
  * Updated menu, bowl builder and cart layouts for a clearer, responsive experience.
  * Signed-in customers now see their name without their email, with the name announced to screen readers.
  * Improved header accessibility and layout across English and Vietnamese, including at larger text sizes. Session checks now have an accessible loading announcement.

<!-- end of auto-generated comment: release notes by coderabbit.ai -->
The pull request updates the menu, bowl builder, cart and header interfaces. It adds a shared stepper, dietary tags and portion-cap labels, and changes how cart contents and signed-in customer details are displayed.

**Changes: Storefront interface**

|Layer / File(s)|Summary|
|:---|:---|
|**Shared stepper control** <br> `apps/web/src/shared/ui/Stepper.tsx`, `apps/web/src/shared/ui/Stepper.test.tsx`|Adds a reusable stepper with disabled states at the minimum and maximum counts. Tests check those states, button labels and the displayed count.|
|**Bowl builder controls and layout** <br> `apps/web/src/features/bowl-builder/*`, `apps/web/src/shared/i18n/locales/*`|Adds dietary tags, selected-ingredient indicators and maximum-portion labels. Uses the shared stepper and updates the builder layout and signature-bowl choices. Tests cover dietary tag selection and portion limits.|
|**Cart item and summary layout** <br> `apps/web/src/features/cart/CartPage.tsx`|Adds ingredient drawings or product photos to cart lines. Moves the subtotal and checkout link into a responsive summary panel.|
|**Menu hero and product cards** <br> `apps/web/src/features/menu/*`, `apps/web/src/features/demo/DemoPanel.tsx`|Adds a menu hero and build-your-own section. Product cards use layouts selected by product kind, and demo actions receive updated styling. Tests check the build-your-own banner, hero image and demo button styling.|
|**Header session display and responsive checks** <br> `apps/web/src/app/Header.tsx`, `apps/web/src/app/Header.test.tsx`, `e2e/header.spec.ts`|Shows the signed-in name without the email and adds an accessible loading label. Tests check the header across languages, viewport widths, text sizes and session states.|

<!-- change_assessment_start -->










**Estimated code review effort:** 3 (Moderate) | ~25 minutes

<!-- change_assessment_commit:"d0ce95f84c0a20ab644f20afd66dc3b56921d30b" -->
<!-- change_assessment_priority:{"version":1,"urgency":"p3","manual":false} -->
**Change:** Feature
<!-- change_assessment_end -->

**Possibly related PRs**

- [KaneNguyen03/poke-life#59](https://github.com/KaneNguyen03/poke-life/pull/59): Adds the `ProductPhoto` and `IngredientDrawing` components used in menu cards and bowl-builder rows.
- [KaneNguyen03/poke-life#42](https://github.com/KaneNguyen03/poke-life/pull/42): Adds the bowl builder and cart behaviours updated here, and introduces controls that this pull request moves or reuses.
- [KaneNguyen03/poke-life#36](https://github.com/KaneNguyen03/poke-life/pull/36): Adds `MenuPage` and `DemoPanel`, which this pull request updates.

</dd>
</dl>
</details>

<!-- walkthrough_end -->
<details>
<summary><strong>Merge Risk:</strong> <strong><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/risk-unassessed-16.svg" width="16" height="16" align="absmiddle" alt=""></picture> Minimal</strong> · previous review <code>d0ce9</code></summary>
<dl>
<dd>
<br>

<!-- final_review_risk_start -->
<!-- final_review_risk_label
**Merge Risk:** **⚪ Minimal** · up to `d0ce9`
-->
<!-- final_review_risk_coverage:{"sourceCommitId":"d0ce95f84c0a20ab644f20afd66dc3b56921d30b","coveredCommitId":"d0ce95f84c0a20ab644f20afd66dc3b56921d30b","kind":"reviewed"} -->

[View Merge Risk details in Change Stack](https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/61/overview?scope=ghh_OusAJGA4HG8ljoOV0wJvVx8NmnZIjc2DdjmxOu0xZWA)
<!-- final_review_risk_end -->

</dd>
</dl>
</details>

<details>
<summary><strong>Security architecture risk:</strong> <strong><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/risk-low-16.svg" width="16" height="16" align="absmiddle" alt=""></picture> Low</strong> · up to <code>d0ce9</code> · Partial coverage</summary>
<dl>
<dd>
<br>

<!-- architecture_review_start -->
<!-- architecture_review_label
### Security Architecture Review

**Security architecture risk:** **🔵 Low** · up to `d0ce9`
-->

<!-- architecture_review_partial_coverage -->

This rating uses incomplete evidence for repository context, blast radius, architecture impact, and source inspection. If a security risk limit applies, automatic approval requires a complete assessment.

The design supports externally hosted product photos in both views. When the browser fetches one, the image host receives ordinary request metadata. In the bowl builder this can happen before the customer selects a preset; in the cart, a product-specific request can indicate that the product is in the cart. Only real catalogue administrators can configure these URLs through the API. Replacing an external URL with a storefront-hosted image, or clearing it, stops that external request once browsers use the updated catalogue value; it cannot undo requests already made.

This update kept the earlier architecture findings open. See [the earlier review](https://github.com/KaneNguyen03/poke-life/pull/61#pullrequestreview-6310423381).

**Architecture findings**
- **Trivial · security · observed:** Both new views still use the catalogue URL as a browser image destination. BowlBuilderPage eagerly renders signature-bowl photos before a preset is chosen. CartPage renders a lazy image for each product line that matches the catalogue, so a product-specific URL can signal that selection if the browser fetches it. Custom bowls and unmatched lines do not take that path. The design expressly supports administrator-supplied external photos and specifies these placements and loading modes; it does not promise a storefront-only origin. The real-admin guard runs on catalogue creation and update, not on image loads, and does not restrict which hosts receive them.

<details>
<summary><strong>Security review details</strong></summary>
<dl>
<dd>
<br>

**Security Blast Radius**
- _inferred_ — Exposure can reach browsers rendering affected catalogue records, including visitors opening the builder without choosing a preset and customers viewing matching cart lines. The image request does not explicitly carry a cart payload, quantities or customer identity; what a host can infer depends on the URL, whether the browser fetches it and the request metadata the browser sends.

**Trust Boundaries and Controls**
- _observed_ — The product write routes require an administrator outside the demo sandbox. The URL schema limits the scheme to HTTP or HTTPS, but neither that check nor the role check restricts the destination host. The image request is made by the customer's browser, not by the catalogue API.

**Public contracts**
- _observed_ — CartView accepts optional summary content. CartContents still owns the checkout link and renders it only for a non-empty cart with both catalogue queries populated; omitting children leaves the subtotal intact.
- _observed_ — The demo test's apparent public entrypoint is a local helper that checks rendered CSS classes. The production change restyles the existing buttons without changing their session conditions or handlers.

**Data and control flow**
- _observed_ — The public catalogue returns the stored image URL. The builder and cart use the existing products query, then pass selected catalogue records to ProductPhoto, which uses the URL as the browser image source.

**Resilience and Maintainability Implications**
- _observed_ — Stepper disables the rendered buttons at the supplied bounds; it does not validate or write state. The builder reducer and cart store still apply their own count limits. Moving the control does not introduce a state handover or make either workflow depend on the other for recovery.

**Hardening Proposals**
- _proposed_ — If product selections should remain within the storefront, serve cart thumbnails from the storefront or an approved image service. A no-referrer policy can reduce metadata disclosure, but it does not hide which product-specific URL the browser requested.

**Rollout and rollback**
- _inferred_ — The updated web client can use existing catalogue URLs without a data migration. A real catalogue administrator can clear an external URL through the existing update route, but browsers using an older catalogue response may still request it. Rolling back the web change removes the two new placements for clients running the rolled-back version, not the pre-existing menu placement or requests already sent.

</dd>
</dl>
</details>
<!-- architecture_review_end -->

</dd>
</dl>
</details>
<!-- pre_merge_checks_walkthrough_start -->

<details>
<summary><strong>Pre-merge checks: <sup><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-counter-passed-14-v2.svg" width="14" height="14" align="middle" alt="Passed" title="Passed"></picture></sup> 4 · <sup><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-counter-failed-14-v2.svg" width="14" height="14" align="middle" alt="Failed" title="Failed"></picture></sup> 1</strong></summary>
<dl>
<dd>
<br>

<strong><sup><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-counter-failed-14-v2.svg" width="14" height="14" align="middle" alt="Failed" title="Failed"></picture></sup> Failed checks: 1 warning</strong>

| Check | Details |
| :- | :- |
| ![Warning](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-warning.svg)&nbsp;Technical Debt Is Declared | The check asks whether this change adds technical debt that the pull request body does not name. The register rule is in docs/architecture.md, "Technical-debt register" (line 284 onward). **Scope exam…<br><br>**Resolution:** Name each unlisted deviation in the pull request body, with its file and line, or bring it into line with the token: 1. `apps/web/src/features/menu/MenuPage.tsx:118` (`max-w-lg` on the build-your-own intro): use `max-w-(--container-prose)`,… |

<details>
<summary><strong><sup><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-counter-passed-14-v2.svg" width="14" height="14" align="middle" alt="Passed" title="Passed"></picture></sup> Passed checks: 4 passed</strong></summary>
<dl>
<dd>
<br>

| Check | Explanation |
| :- | :- |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Title check | The title "feat(web): restyle the menu, the bowl builder and the cart" matches the main change. The changeset restyles the menu (/), bowl builder (/build) and cart (/cart) pages, and the header. The t… |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Linked Issues check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Out of Scope Changes check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Description check | The description states the PR restyles the menu, bowl builder, cart and header, and it names the affected files and tests (e2e/header.spec.ts, Stepper move, header name cap, dark-shadow exception). It… |

<details>
<summary><strong>Full details: Title check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The title "feat(web): restyle the menu, the bowl builder and the cart" matches the main change. The changeset restyles the menu (/), bowl builder (/build) and cart (/cart) pages, and the header. The title omits the header change, which is a reasonable scope for a title.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Description check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The description states the PR restyles the menu, bowl builder, cart and header, and it names the affected files and tests (e2e/header.spec.ts, Stepper move, header name cap, dark-shadow exception). It is specific and clearly related to the changeset, so it passes the lenient check.

</dd>
</dl>
</details>

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Technical Debt Is Declared</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The check asks whether this change adds technical debt that the pull request body does not name. The register rule is in docs/architecture.md, "Technical-debt register" (line 284 onward). **Scope examined.** The local `main` ref is stale (fb72dab), so I compared against fcc2d35, the parent of the first web commit (b57d69a). The PR's web and e2e changes are in that range. **No new markers.** The added lines contain no TODO, FIXME, `.skip`, `.only`, `eslint-disable`, `@ts-ignore` or `@ts-expect-error`. No test files were deleted. The only removed test is the Vietnamese-only header intersection test in `e2e/header.spec.ts`. The body describes its replacement by a wider header test. **Debt the body names (passes for these).** - Dark-mode card shadow from `cardClass` (`shared/ui/classes.ts`). - Layout shift on `/`. - Name caps `5.75rem` and `8.25rem` in `Header.tsx`. - The wordmark measurement exception in the header e2e test. - The cart label allowed to wrap at 200 % text. - `max-w-prose` on the 13d pages. - The reference differences: product and ingredient order, side and Teriyaki photos, `line-strong`, side-card radius at 1440 px, and the dark shadow. **Debt the body does not name (fails).** `docs/v2-design.md` §7.4.5 defines `--container-prose` (34rem) as the text measure. The body treats that token as the rule. It says the 13d pages' `max-w-prose` "means `--container-prose`", and it changed the builder intro to that token. This change still adds two text measures that differ from the token and are not named: 1. `apps/web/src/features/menu/MenuPage.tsx:118`: `&lt;p className="mt-2.5 max-w-lg lg:text-lg"&gt;` in `BuildYourOwn`. It replaces `max-w-prose` and uses 32rem, not 34rem. 2. `apps/web/src/features/menu/ProductCard.tsx` (product description `&lt;p&gt;`): `max-w-[32ch]`. It replaces an unconstrained paragraph. It is not a token and is not in the reference README. Neither line appears in the body's Tradeoffs or Blast Radius sections.

**Resolution**

Name each unlisted deviation in the pull request body, with its file and line, or bring it into line with the token: 1. `apps/web/src/features/menu/MenuPage.tsx:118` (`max-w-lg` on the build-your-own intro): use `max-w-(--container-prose)`, or add it to the body's Tradeoffs as a difference from `docs/v2-design.md` §7.4.5 with its reason. 2. `apps/web/src/features/menu/ProductCard.tsx` (`max-w-[32ch]` on the product description): do the same. Then confirm that no other paragraph in the changed files departs from the §7.4.5 measure without a named entry in the body.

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
<summary><strong>Generate unit tests</strong></summary>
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
<!-- tips_start -->



Thanks for using [CodeRabbit](https://coderabbit.ai?utm_source=oss&utm_medium=github&utm_campaign=KaneNguyen03/poke-life&utm_content=61)! It's free for OSS, and your support helps us grow. If you like it, consider giving us a shout-out.

<details>
<summary><strong>Share</strong></summary>
<dl>
<dd>
<br>

- [X](https://twitter.com/intent/tweet?text=I%20just%20used%20%40coderabbitai%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20the%20proprietary%20code.%20Check%20it%20out%3A&url=https%3A//coderabbit.ai)
- [Mastodon](https://mastodon.social/share?text=I%20just%20used%20%40coderabbitai%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20the%20proprietary%20code.%20Check%20it%20out%3A%20https%3A%2F%2Fcoderabbit.ai)
- [Reddit](https://www.reddit.com/submit?title=Great%20tool%20for%20code%20review%20-%20CodeRabbit&text=I%20just%20used%20CodeRabbit%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20proprietary%20code.%20Check%20it%20out%3A%20https%3A//coderabbit.ai)
- [LinkedIn](https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fcoderabbit.ai&mini=true&title=Great%20tool%20for%20code%20review%20-%20CodeRabbit&summary=I%20just%20used%20CodeRabbit%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20proprietary%20code)

</dd>
</dl>
</details>

<!-- tips_end -->

<!-- verify_invitation_start -->
### CodeRabbit Verify

<!-- verify-organization-approval -->
<!-- verify-funding-notice:start -->
Verify is unavailable. [View billing](<https://app.coderabbit.ai/settings/billing/usage?orgId=6cf402a2-3e8e-4422-96f3-9ed39d823d7f&orgProvider=github>)
<!-- verify-funding-notice:end -->
<!-- verify_invitation_end -->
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
- **Repository**: [KaneNguyen03/poke-life](<https://github.com/KaneNguyen03/poke-life>)
- **Branch**: [KaneNguyen03/pr13c-menu-builder-cart](<https://github.com/KaneNguyen03/poke-life/tree/KaneNguyen03%2Fpr13c-menu-builder-cart>)
- **File**: [.coderabbit.yaml](<https://github.com/KaneNguyen03/poke-life/blob/d0ce95f84c0a20ab644f20afd66dc3b56921d30b/.coderabbit.yaml>)
- **Commit**: [d0ce95f](<https://github.com/KaneNguyen03/poke-life/commit/d0ce95f84c0a20ab644f20afd66dc3b56921d30b>)
- **Layers**: Repository YAML
- **Review profile**: CHILL
- **Plan**: Advanced
- **Run ID**: `a506a7f5-cd28-484a-b89a-0f75c4ffc28a`

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture> Commits</strong></summary>
<dl>
<dd>
<br>

Reviewing files that changed from the base of the PR and between 39fdaaaa0da602f6524dd2b4139255cf9337b16b and d0ce95f84c0a20ab644f20afd66dc3b56921d30b.

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files selected for processing: 3</strong></summary>
<dl>
<dd>
<br>

* `apps/web/src/app/Header.test.tsx`
* `apps/web/src/features/demo/DemoPanel.test.tsx`
* `apps/web/src/features/menu/MenuPage.test.tsx`

</dd>
</dl>
</details>

**Included review availability:** This review used your included allowance. Your plan provides up to 10 included reviews per hour; 8 remain after this review.

</dd>
</dl>
</details>
</h6>

<!-- recent_review_end -->
