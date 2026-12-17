## Comment 7799808937 at 2026-12-17T08:19:53Z

https://github.com/KaneNguyen03/poke-life/pull/64#issuecomment-7799808937

<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- recent_review_status_start -->

No actionable comments were generated in the recent review.

<!-- recent_review_status_end -->
<picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/score-v1/5-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/score-v1/5.svg" width="300" alt="Review score 5/5 · Minimal merge risk"></picture>

<!-- final_review_risk_start -->
<!-- final_review_risk_label
**Merge Risk:** **⚪ Minimal** · up to `a094b`
-->
<!-- final_review_risk_coverage:{"sourceCommitId":"a094b23fb494e76f505d7c7a3454382fd89d25d0","coveredCommitId":"a094b23fb494e76f505d7c7a3454382fd89d25d0","kind":"reviewed"} -->

Dark-mode shadows on cards, the sign-in card and the skip link now use the dark theme values. The rest of the change is test coverage. I found no merge-blocking risk.

[View Merge Risk details in Change Stack](https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/64/overview?scope=ghh_OusAJGA4HG8ljoOV0wJvVx8NmnZIjc2DdjmxOu0xZWA)
<!-- final_review_risk_end -->
<details>
<summary><strong>Security architecture risk:</strong> <strong><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/risk-unassessed-16.svg" width="16" height="16" align="absmiddle" alt=""></picture> Minimal</strong> · up to <code>a094b</code> · Partial coverage</summary>
<dl>
<dd>
<br>

<!-- architecture_review_start -->
<!-- architecture_review_label
### Security Architecture Review

**Security architecture risk:** **⚪ Minimal** · up to `a094b`
-->

<!-- architecture_review_partial_coverage -->

This rating uses incomplete evidence for blast radius and architecture impact.

Cards, the skip link and the sign-in form now use the active theme’s shadows. The header test flags controls that are partly clipped, and the builder and cart tests check existing button states. These changes add no caller or operator obligations.
<!-- architecture_review_end -->

</dd>
</dl>
</details>
<!-- walkthrough_start -->

<details>
<summary><strong>Summary</strong></summary>
<dl>
<dd>
<br>

<!-- This is an auto-generated comment: release notes by coderabbit.ai -->

## Summary by CodeRabbit

* **Bug Fixes**
  * Updated shadow styling for cards, sign-in forms and skip links to respect the dark theme.
* **Tests**
  * Added checks for dark-theme shadow styling, bowl-builder and empty-cart actions, and cart quantity controls.
  * Improved header checks for links and buttons clipped by overflowing containers.

<!-- end of auto-generated comment: release notes by coderabbit.ai -->
The changes update shadow classes to use CSS-variable-based tokens, extend the header probe to detect cut-off controls, and add tests for builder actions and cart states.

**Changes: Dark shadow tokens**

|Layer / File(s)|Summary|
|:---|:---|
|**Use dark-valued shadow tokens** <br> `apps/web/src/shared/ui/classes.ts`, `apps/web/src/app/Shell.tsx`, `apps/web/src/features/auth/AuthForm.tsx`, `apps/web/src/app/theme.test.ts`|Card, skip-link, and sign-in classes now use CSS-variable-based shadow tokens. The theme test scans web CSS and TypeScript files for bare uses of dark-scheme shadow tokens.|

**Header clipping probe**

|Layer / File(s)|Summary|
|:---|:---|
|**Detect clipped header controls** <br> `e2e/header.spec.ts`|The probe clips bounds independently on each axis according to ancestor overflow settings. It reports cut-off links and buttons alongside overlaps and viewport-edge problems.|

**Builder and cart state tests**

|Layer / File(s)|Summary|
|:---|:---|
|**Check the builder action** <br> `apps/web/src/features/bowl-builder/BowlBuilderPage.test.tsx`|A page test checks that “Add to cart” is the only solid brand action after loading ingredients and a signature bowl.|
|**Check cart controls and empty state** <br> `apps/web/src/features/cart/CartPage.test.tsx`|Tests check decrement-button states at quantities one and two, and verify that “Build a bowl” is the only solid brand action in the empty cart.|

<!-- change_assessment_start -->
**Estimated code review effort:** 3 (Moderate) | ~20 minutes

<!-- change_assessment_commit:"a094b23fb494e76f505d7c7a3454382fd89d25d0" -->
<!-- change_assessment_priority:{"version":1,"urgency":"p2","manual":false} -->
**Change:** Bug fix
<!-- change_assessment_end -->

<!-- This is an auto-generated comment: fix attribution related PRs by coderabbit.ai -->

**Possibly related PRs**

- [KaneNguyen03/poke-life#61](https://github.com/KaneNguyen03/poke-life/pull/61): PR `#61` reported the dark-shadow exception that cardClass menu cards retain a light shadow in dark mode and said a separate shadow PR would address it; this PR fixes that reported behavior.

<!-- end of auto-generated comment: fix attribution related PRs by coderabbit.ai -->

</dd>
</dl>
</details>

<!-- walkthrough_end -->
<!-- pre_merge_checks_walkthrough_start -->

<details>
<summary><strong>Pre-merge checks: <sup><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-counter-passed-14-v2.svg" width="14" height="14" align="middle" alt="Passed" title="Passed"></picture></sup> 5</strong></summary>
<dl>
<dd>
<br>

| Check | Explanation |
| :- | :- |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Title check | The title names the two main changes: dark-mode shadow on shared cards and a header probe that detects cut-off controls. It follows the conventional commit form and matches the changeset. It is long, … |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Description check | The description explains why the change was made, what changed in the cards, header probe and tests, the scope, tradeoffs, blast radius and verification. It matches the changeset closely. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Linked Issues check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Out of Scope Changes check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Technical Debt Is Declared | The check passes. The diff (seven files, base 5943ce2 to head a094b23) adds no TODO or FIXME marker. It adds no skipped test (no it.skip, describe.skip, test.skip or xit in apps/web/src or e2e). It re… |

<details>
<summary><strong>Full details: Title check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The title names the two main changes: dark-mode shadow on shared cards and a header probe that detects cut-off controls. It follows the conventional commit form and matches the changeset. It is long, but the scope is accurate.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Technical Debt Is Declared</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The check passes. The diff (seven files, base 5943ce2 to head a094b23) adds no TODO or FIXME marker. It adds no skipped test (no it.skip, describe.skip, test.skip or xit in apps/web/src or e2e). It removes or weakens no existing test. The CartPage helper refactor keeps the same assertions. The header probe change clips each axis by its own overflow and adds a cut-off check. It is a semantic change, not a removed check. The items that this change leaves for later work are named in the PR body: - Header probe: boxes are still clipped, so truncated text counts as drawn. The body names this under "What changed" and it applies to e2e/header.spec.ts. - cardClass(): the plain card has no call site. The body says its value was read from an injected element. The body names this under Tradeoffs. - features/auth/AuthForm.tsx: this area belongs to 13d. The body states that this PR changes the one bare shadow-sm class there. The body names this under Tradeoffs. - Shell.tsx skip link: the body names it under Blast Radius. Light-mode computed values are unchanged, and the dark values follow the §7.4.5 token values in docs/v2-design.md. The change does not depart from that design. The new theme.test.ts case is a static text scan. It does not see class names built at run time. The body does not name this limit. I judge it a property of the new guard, not a shortcut the change declares. A reviewer may still choose to name it.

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

- [ ] <!-- {"checkboxId": "6ba7b810-9dad-11d1-80b4-00c04fd430c8", "radioGroupId": "utg-output-choice-group-7801812907"} --> Commit to this branch
- [ ] <!-- {"checkboxId": "f47ac10b-58cc-4372-a567-0e02b2c3d479", "radioGroupId": "utg-output-choice-group-7801812907"} --> Create a new PR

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



Thanks for using [CodeRabbit](https://coderabbit.ai?utm_source=oss&utm_medium=github&utm_campaign=KaneNguyen03/poke-life&utm_content=64)! It's free for OSS, and your support helps us grow. If you like it, consider giving us a shout-out.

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
- **Branch**: [KaneNguyen03/fix-shadows-probe](<https://github.com/KaneNguyen03/poke-life/tree/KaneNguyen03%2Ffix-shadows-probe>)
- **File**: [.coderabbit.yaml](<https://github.com/KaneNguyen03/poke-life/blob/a094b23fb494e76f505d7c7a3454382fd89d25d0/.coderabbit.yaml>)
- **Commit**: [a094b23](<https://github.com/KaneNguyen03/poke-life/commit/a094b23fb494e76f505d7c7a3454382fd89d25d0>)
- **Layers**: Repository YAML
- **Review profile**: CHILL
- **Plan**: Advanced
- **Run ID**: `0b1c5c85-324f-458e-8118-084a33789317`

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture> Commits</strong></summary>
<dl>
<dd>
<br>

Reviewing files that changed from the base of the PR and between 5943ce20e2019b8e65749f6ae446a25c041b876e and a094b23fb494e76f505d7c7a3454382fd89d25d0.

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files selected for processing: 7</strong></summary>
<dl>
<dd>
<br>

* `apps/web/src/app/Shell.tsx`
* `apps/web/src/app/theme.test.ts`
* `apps/web/src/features/auth/AuthForm.tsx`
* `apps/web/src/features/bowl-builder/BowlBuilderPage.test.tsx`
* `apps/web/src/features/cart/CartPage.test.tsx`
* `apps/web/src/shared/ui/classes.ts`
* `e2e/header.spec.ts`

</dd>
</dl>
</details>

**Included review availability:** This review used your included allowance. Your plan provides up to 1 included review per hour; 0 remain after this review.

</dd>
</dl>
</details>
</h6>

<!-- recent_review_end -->
<!-- review_stack_entry_start -->

<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/64?scope=ghh_OusAJGA4HG8ljoOV0wJvVx8NmnZIjc2DdjmxOu0xZWA&amp;cs_source=review_comment"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg" alt="Explain Change →" height="32"></picture></a>

<!-- review_stack_entry_end -->

## Comment 7799863808 at 2026-12-17T08:22:16Z

https://github.com/KaneNguyen03/poke-life/pull/64#issuecomment-7799863808

## Verification at a094b23

Logs: [pr/64/a094b23/build-20261217T081957Z](https://github.com/KaneNguyen03/poke-life/tree/35f2a1ec260d57d54426bc48bee25bd98c3814cb/pr/64/a094b23/build-20261217T081957Z). They hold `item1/` (the Tailwind compile probe, the red run, the live JSON and the capture strips), `item2/` and `item3/` (each mutant's diff and log), `verify/` (the clean-clone logs) and `tools/`. The four dark captures are listed by name, size and sha256 in `not-kept.txt`.

### Item 1: the cause, and why the fix is at the call sites

Tailwind 4.3.5's `shadow` utility reads the declared value of `--shadow-<name>` (`theme.get`) and rewrites each colour as `var(--tw-shadow-color, …)`, so the value is written into the rule. Colour utilities resolve to `var(--color-*)` instead. The docs table shows `box-shadow: var(--shadow-md)` ([box-shadow](https://tailwindcss.com/docs/box-shadow)), but 4.3.5 does not emit that. I compiled each case with the pinned 4.3.5:

| Theme declaration | `shadow-md` compiles to | `shadow-(--shadow-md)` |
| --- | --- | --- |
| `@theme` | `--tw-shadow: 0 1px 3px var(--tw-shadow-color, rgb(92 52 24 / 0.07))` | `--tw-shadow: var(--shadow-md)` |
| `@theme inline` | the same, written in | the same |
| `@theme static` | the same, written in | the same |
| `--shadow-md: var(--elevation-md)` | `--tw-shadow: var(--elevation-md)` | the same |

Only a `var()`-valued token would make a bare `shadow-md` read the scheme. That would change the `@theme` values that `theme.test.ts` pins to the reference `tokens.css` (§7.4.5), and it would move the dark override to another name. So the call sites read the token instead. The built CSS now has no `.shadow-sm{`, `.shadow-md{` or `.shadow-lg{` rule.

Computed `box-shadow` from `npm run db:reset`, the API and `vite preview`, at 1440 px. Tailwind's four transparent ring and inset layers are left out here; they are in the JSON.

| Card | Light, `main` and head | Dark, `main` | Dark, head |
| --- | --- | --- | --- |
| Bowl, side, plain | `rgba(92, 52, 24, 0.07) 0 1px 3px, rgba(92, 52, 24, 0.18) 0 12px 28px -10px` | the same (the light value) | `rgba(8, 5, 3, 0.4) 0 1px 3px, rgba(8, 5, 3, 0.6) 0 12px 28px -10px` |
| Bowl, hovered | `rgba(92, 52, 24, 0.07) 0 2px 6px, rgba(92, 52, 24, 0.28) 0 26px 50px -16px` | the same | `rgba(8, 5, 3, 0.45) 0 2px 6px, rgba(8, 5, 3, 0.7) 0 26px 50px -16px` |

The plain card (`cardClass()`) has no call site, so it was measured on an injected element that carries its exact classes. In the dark captures (menu grid at 1440 and 390 px), I took a strip 4 to 20 px under a card's edge, against the canvas `(28, 22, 19)`. On `main` its mean RGB is `(30.1, 22.3, 18.1)`, a brown halo slightly lighter than the canvas. On the head it is `(24.1, 18.6, 15.7)`, a shadow you can see.

The new case on `main`'s sources fails and lists `app/Shell.tsx: shadow-lg`, `features/auth/AuthForm.tsx: shadow-sm`, three `shadow-md` and two `shadow-lg` in `shared/ui/classes.ts`. On the head it passes.

### Item 2: header probe mutants, `npm run build -w @poke-life/web` then `playwright test e2e/header.spec.ts`

| # | This probe | Reported |
| --- | --- | --- |
| M43 nav `overflow-hidden` | exit 1, 2 failed (`main`'s probe on the same build: exit 0, 2 passed) | "Cart0 cut off", "Giỏ hàng0 cut off", "Orders cut off", "Đơn hàng cut off" |
| M38 | exit 1, 2 failed | "Poke Life / Cart0", "Customer view / Cart0" |
| M39 | exit 1, 2 failed | "Giao diện khách hàng / Giỏ hàng0" at vi 320 and 360 px |
| M40 | exit 1, 2 failed | "Cart0 past the edge", "Giỏ hàng0 past the edge" |
| M41 | exit 1, 2 failed | "Poke Life / Customer view" |
| M44 | exit 1, 1 failed, 1 passed (as in the review) | "Signed in as Nguyễn Thị Minh Khai… past the edge" |
| head | exit 0, 2 passed | none |

### Item 3

| # | Result |
| --- | --- |
| B3, builder "Start from" solid | 1 failed of 30: "makes "Add to cart" the one solid brand action, with each "Start from" bowl quiet" |
| B4, empty cart "Build a bowl" quiet | 1 failed of 30: "makes "Build a bowl" the one solid brand action of the empty cart" |
| A1, cart copy of `Stepper` with − enabled at 1 | 1 failed of 30: "disables − on a line at 1, and not at 2" |

### Checks: a clean clone of a094b23 merged with `main` (5943ce2)

| Step | Exit |
| --- | --- |
| `npm ci` | 0 |
| `npm run lint` | 0 |
| `npm run typecheck` | 0 |
| `npm test` (web 440, all workspaces green) | 0 |
| `npm run build` | 0 |
| `npm run lint` after the build | 0 |
| `npm run db:reset` | 0 |
| `npm run test:int -w @poke-life/api` (268) | 0 |
| `node scripts/guards/guards.test.mjs` (75/75) | 0 |
| `npx playwright test` (14/14) | 0 |
| `pr-title.mjs`, `plan-scope.mjs` (route `fix`, 7 files), `harness-change.mjs` | 0 |

No existing assertion changes. In `CartPage.test.tsx`, the solid-action filter moved into a `solidActions` helper and the stepper read into a `steps` helper, and the existing cases use both unchanged. `e2e/` differs from `main` only in `header.spec.ts`. The diff adds no bare shadow class, no bare `transition-*` class and no comment.


## Comment 7801812907 at 2026-12-17T09:42:52Z

https://github.com/KaneNguyen03/poke-life/pull/64#issuecomment-7801812907

@coderabbitai review

