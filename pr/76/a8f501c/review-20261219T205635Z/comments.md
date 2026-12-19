## Comment 7874164532 at 2026-12-19T20:27:19Z

https://github.com/KaneNguyen03/poke-life/pull/76#issuecomment-7874164532

<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- review_stack_entry_start -->

<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/76?scope=masked&amp;cs_source=review_comment"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg" alt="Explain Change →" height="32"></picture></a>

<!-- review_stack_entry_end -->
<!-- recent_review_status_start -->

No actionable comments were generated in the recent review.

<!-- recent_review_status_end -->
<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/76/commits/a8f501c6ffd13ea09246eb64bc75a33a934c4c92/runs/741fe31b-7e8b-4065-a646-87fc97afc245/overview?scope=masked&amp;cs_focus=merge-risk"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/score-link-v1/5-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/score-link-v1/5.svg" width="300" alt="Review score 5/5 · Minimal merge risk · Why this score? Open details in Change Stack"></picture></a>

<!-- final_review_risk_start -->
<!-- final_review_risk_label
**Merge Risk:** **⚪ Minimal** · up to `a8f50`
-->
<!-- final_review_risk_coverage:{"sourceCommitId":"a8f501c6ffd13ea09246eb64bc75a33a934c4c92","coveredCommitId":"a8f501c6ffd13ea09246eb64bc75a33a934c4c92","kind":"reviewed"} -->

The change assigns admin and statistics tests to their intended Allure features and adds checks against mapping regressions. No concrete merge-blocking risk is identified; labels in an uploaded report remain unverified.

<!-- final_review_risk_target https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/76/commits/a8f501c6ffd13ea09246eb64bc75a33a934c4c92/runs/741fe31b-7e8b-4065-a646-87fc97afc245/overview?scope=masked&cs_focus=merge-risk -->
<!-- final_review_risk_end -->
<details>
<summary><strong>Security architecture risk:</strong> <strong><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/risk-unassessed-16.svg" width="16" height="16" align="absmiddle" alt=""></picture> Minimal</strong> · up to <code>a8f50</code></summary>
<dl>
<dd>
<br>

<!-- architecture_review_start -->
<!-- architecture_review_label
### Security Architecture Review

**Security architecture risk:** **⚪ Minimal** · up to `a8f50`
-->

This PR changes only which feature labels test results get in Allure reports. The admin layout, orders, catalogue and statistics pages, and the API statistics module, now get their own labels. No product path, authentication behaviour, data store or service is affected. The QA tooling still has one obligation: allure-run.sh validates the --feature argument with a line-by-line parser. That parser reads each row only if it sits on one line with quoted values. Any row written another way makes the script stop with an error. The six new rows follow that form, so the check now accepts "Admin statistics" where it refused it before. This limit only affects test tooling. It is not a security exposure.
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

* **Documentation**
  * Updated feature labels for admin, orders, catalogue and statistics areas.

<!-- end of auto-generated comment: release notes by coderabbit.ai -->
The Allure feature map now assigns admin and statistics paths to their corresponding feature labels. Tests check these mappings, verify that declared e2e labels exist in the map, and prevent admin files from mapping to Menu and demo entry.

**Changes: Allure feature mapping**

|Layer / File(s)|Summary|
|:---|:---|
|**Feature mappings and validation** <br> `packages/config/allure/index.js`, `packages/config/allure/index.test.js`|The map adds labels for admin layout, orders, catalogue and statistics paths, including API statistics paths. Tests check these mappings, confirm e2e feature labels match `FEATURES`, and reject admin files mapped to Menu and demo entry.|

<!-- change_assessment_start -->
**Estimated code review effort:** 2 (Simple) | ~10 minutes

<!-- change_assessment_commit:"a8f501c6ffd13ea09246eb64bc75a33a934c4c92" -->
<!-- change_assessment_priority:{"version":1,"urgency":"p3","manual":false} -->
**Change:** Bug fix · **Severity of issue fixed:** Medium
<!-- change_assessment_end -->

<!-- This is an auto-generated comment: fix attribution related PRs by coderabbit.ai -->

**Possibly related PRs**

- [KaneNguyen03/poke-life#41](https://github.com/KaneNguyen03/poke-life/pull/41): Introduced the Allure feature map and its row test (packages/config/allure/index.js and index.test.js, including the admin layout row this PR reclassifies); this PR extends that map and changes the layout row `#41`'s test asserted.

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
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Title check | The title names the main change: admin page tests are filed under their own Allure features. It uses the fix(allure) scope form. It is specific and concise, and it matches the diff, which adds feature… |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Description check | The description explains the problem, lists the changed rows and tests, gives scope and tradeoffs, and states the verification approach. It relates directly to the changeset. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Linked Issues check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Out of Scope Changes check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Technical Debt Is Declared | The diff changes two harness files only: `packages/config/allure/index.js` and `packages/config/allure/index.test.js`. I checked the added lines for TODO, FIXME, skip, only, ts-ignore and eslint-disab… |

<details>
<summary><strong>Full details: Title check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The title names the main change: admin page tests are filed under their own Allure features. It uses the fix(allure) scope form. It is specific and concise, and it matches the diff, which adds feature-map rows for admin orders, catalog, stats and layout, plus new tests.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Technical Debt Is Declared</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The diff changes two harness files only: `packages/config/allure/index.js` and `packages/config/allure/index.test.js`. I checked the added lines for TODO, FIXME, skip, only, ts-ignore and eslint-disable markers, and found none. No test is removed or skipped. The one changed expectation (`AdminLayout.test.tsx` moves from Menu and demo entry to Auth and session slots) is a deliberate remap, and the body explains it. The change does add three limits that a later change must address. The PR body names each one and gives its location in "Tradeoffs": 1. `e2e/catalog.spec.ts` declares no feature label, so its results file under `Other`. The body names the spec and the next step (give its `describe` the `Catalog` label). I confirmed the spec has no `allure.label.feature` annotation. 2. The new e2e label check judges only labels that a spec declares. It does not require one. The body names this limit. 3. The menu-fallback check covers `apps/web/src/features/admin/` only. A new API module falls to API platform until it gets a row, and the body names plan PR 17's `chat/` as an example. I found no other new debt. The PR touches no product code. The mapping does not break a design rule on purpose, and it adds no difference from `docs/v2-design.md`. The register rule in `docs/architecture.md` (line 283) requires the body to name each debt with its location, and the body does so for all three items.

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

- [ ] <!-- {"checkboxId": "6ba7b810-9dad-11d1-80b4-00c04fd430c8", "radioGroupId": "utg-output-choice-group-7874313227"} --> Commit to this branch
- [ ] <!-- {"checkboxId": "f47ac10b-58cc-4372-a567-0e02b2c3d479", "radioGroupId": "utg-output-choice-group-7874313227"} --> Create a new PR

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



Thanks for using [CodeRabbit](https://coderabbit.ai?utm_source=oss&utm_medium=github&utm_campaign=KaneNguyen03/poke-life&utm_content=76)! It's free for OSS, and your support helps us grow. If you like it, consider giving us a shout-out.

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
Verify needs a billing update. Ask a billing admin to review Agent access. [Open billing](<https://app.coderabbit.ai/settings/billing?orgId=6cf402a2-3e8e-4422-96f3-9ed39d823d7f&orgProvider=github>)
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
- **Branch**: [KaneNguyen03/allure-feature-map](<https://github.com/KaneNguyen03/poke-life/tree/KaneNguyen03%2Fallure-feature-map>)
- **File**: [.coderabbit.yaml](<https://github.com/KaneNguyen03/poke-life/blob/a8f501c6ffd13ea09246eb64bc75a33a934c4c92/.coderabbit.yaml>)
- **Commit**: [a8f501c](<https://github.com/KaneNguyen03/poke-life/commit/a8f501c6ffd13ea09246eb64bc75a33a934c4c92>)
- **Layers**: Repository YAML
- **Review profile**: CHILL
- **Plan**: Advanced
- **Run ID**: `741fe31b-7e8b-4065-a646-87fc97afc245`

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture> Commits</strong></summary>
<dl>
<dd>
<br>

Reviewing files that changed from the base of the PR and between c99d447bde923b8cee8a4598f0564eb50cc0f60c and a8f501c6ffd13ea09246eb64bc75a33a934c4c92.

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files selected for processing: 2</strong></summary>
<dl>
<dd>
<br>

* `packages/config/allure/index.js`
* `packages/config/allure/index.test.js`

</dd>
</dl>
</details>

**Included review availability:** This review used your included allowance. Your plan provides up to 1 included review per hour; 0 remain after this review.

</dd>
</dl>
</details>
</h6>

<!-- recent_review_end -->

## Comment 7874303058 at 2026-12-19T20:37:21Z

https://github.com/KaneNguyen03/poke-life/pull/76#issuecomment-7874303058

## Verification at `a8f501c`

Logs: [qa-logs `pr/76/a8f501c/build-20261219T203636Z`](https://github.com/KaneNguyen03/poke-life/tree/a1b44e50a6395aaf50bd99f10648e0aedbcb6394/pr/76/a8f501c/build-20261219T203636Z)

**Map self-test** (`node --test allure/index.test.js`): 10 tests, 10 pass (8 on `main`). The whole `npm test -w @poke-life/config` passes 99 of 99, exit 0.

**Each new check red once.** These runs use only the three map tests. After each one the change was undone and the tree was clean again (`red.sh`, `red-*.txt`).

| Wrong change | every row | e2e labels | admin not menu |
| --- | --- | --- | --- |
| The new tests against `main`'s map | ✖ layout is Menu | ✖ `e2e/stats.spec.ts: Admin statistics` | ✖ 15 admin files |
| M1 `Admin statistics` renamed `Admin stats` | ✖ | ✖ `stats.spec.ts` | ✔ |
| M2 new spec declaring `Admin users` | ✔ | ✖ `zz-probe-users.spec.ts` | ✔ |
| M3 new spec, label written `description` first | ✔ | ✖ "a form this test cannot read" | ✔ |
| M4 admin `orders/` row deleted | ✖ Menu | ✔ | ✖ 4 orders files |
| M5 new `admin/users/UsersPage.test.tsx`, no row | ✔ | ✔ | ✖ that file |
| M6 admin `catalog/` row → Orders | ✖ Orders | ✔ | ✔ |
| M7 `apps/api/test/stats/` row deleted | ✖ API platform | ✔ | ✔ |

**`featureFor`, before → after:**

| File | Before | After |
| --- | --- | --- |
| `apps/web/src/features/admin/layout/AdminLayout.test.tsx` | Menu and demo entry | Auth and session slots |
| `apps/web/src/features/admin/orders/OrdersBoard.test.tsx`, `board-live.test.ts` | Menu and demo entry | Orders |
| `apps/web/src/features/admin/catalog/CatalogPage.test.tsx`, `catalog-admin.test.ts` | Menu and demo entry | Catalog |
| `apps/web/src/features/admin/stats/StatsPage.test.tsx`, `stats.test.ts` | Menu and demo entry | Admin statistics |
| `apps/api/src/modules/stats/stats.service.ts`, `apps/api/test/stats/stats.int.test.ts` | API platform | Admin statistics |
| `apps/api/src/modules/orders/orders.service.ts` | Orders | Orders |
| `apps/api/src/modules/catalog/catalog-admin.service.ts` | Catalog | Catalog |
| Every `e2e/*.spec.ts` (path) | Other | Other |

Declared `e2e/` labels: `admin-orders`, `orders` and `tracking` declare Orders, `header` declares Web shell and i18n, `ordering` declares Checkout and payment, and `stats` declares Admin statistics (a `FEATURES` value now, not before). `catalog` declares none. Running `node scripts/qa/allure/features.mjs packages/config/allure/index.js "Admin statistics"` exits 1 before this PR and 0 after.

**Local checks:**
- `npm run lint`: exit 0
- `npm run typecheck -w @poke-life/config`: exit 0
- `node scripts/guards/guards.test.mjs`: 90/90, exit 0
- `node scripts/guards/doc-links.mjs`: exit 0
- `node scripts/guards/no-exists-only-tests.mjs`: exit 0
- `plan-scope --title … --body-file`: exit 0, "Route: none needed (no product path changed)"
- `pr-title`: exit 0
- `harness-change`: exit 0, lists the 2 files

**CI on `a8f501c`, every job green:**
- [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/50535827989): api, audit, build, e2e, lint, migrate-diff, typecheck, unit (it runs the three new checks)
- [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/50535827908): guards-selftest, harness-change (labelled `harness`), plan-scope (`Route: none needed`), pr-title, secret-scan
- [planted-defects](https://github.com/KaneNguyen03/poke-life/actions/runs/50535827925): planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, review-scorer-selftest
- [docs](https://github.com/KaneNguyen03/poke-life/actions/runs/50535827869): docs-links
- [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/50535827879): qa-scripts
- [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/50535827822): defect-register
- [agent-guard](https://github.com/KaneNguyen03/poke-life/actions/runs/50535827834): agent-guard

CodeRabbit skipped this PR and gave no review.

**Not verified:** no Allure upload ran, so the labels in a real report are not checked; they come from `featureFor` alone.


## Comment 7874313227 at 2026-12-19T20:38:05Z

https://github.com/KaneNguyen03/poke-life/pull/76#issuecomment-7874313227

@coderabbitai review

