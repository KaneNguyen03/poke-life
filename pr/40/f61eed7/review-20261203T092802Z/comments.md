## Comment 7373342603 at 2026-12-03T09:13:02Z

https://github.com/KaneNguyen03/poke-life/pull/40#issuecomment-7373342603

<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- review_stack_entry_start -->

<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/40?scope=ghh_OusAJGA4HG8ljoOV0wJvVx8NmnZIjc2DdjmxOu0xZWA&amp;cs_source=review_comment"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg" alt="Explain Change →" height="32"></picture></a>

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

The workflow removes its guard-copy fallback. The defect-register matcher adds Playwright test command recognition, with matching assertions. Eval tests add assertions for documentation-path boundaries.

**Changes: Guard workflow**

|Layer / File(s)|Summary|
|:---|:---|
|**Run the base guard** <br> `.github/workflows/pr-guards.yml`|The workflow removes the fallback that copied the pull request’s guard to `/tmp/guards`. The following step still runs the guard from that directory.|

**Playwright test detection**

|Layer / File(s)|Summary|
|:---|:---|
|**Recognize Playwright test commands** <br> `scripts/guards/defect-register.mjs`, `scripts/guards/defect-register.test.mjs`|`runsTests` now recognizes Playwright test commands. The self-test checks both supported command forms and confirms that a browser-install command does not match.|

**Eval path-boundary tests**

|Layer / File(s)|Summary|
|:---|:---|
|**Assert documentation path boundaries** <br> `evals/planted/run.test.mjs`|Assertions check that Markdown files and root-level `docs/` paths are excluded, while nested `docs` paths, non-Markdown extensions, and similarly named paths are included.|

<!-- change_assessment_start -->
**Estimated code review effort:** 2 (Simple) | ~10 minutes

<!-- change_assessment_commit:"f61eed7fa0b183e675773b183cb5b31ac596fe43" -->
<!-- change_assessment_priority:{"version":1,"urgency":"p3","manual":false} -->
**Change:** Bug fix
<!-- change_assessment_end -->

**Possibly related PRs**
- [KaneNguyen03/poke-life#37](https://github.com/KaneNguyen03/poke-life/pull/37): Adds the guard self-test step whose fallback behavior this PR removes.

**Suggested labels:** `harness`

</dd>
</dl>
</details>

<!-- walkthrough_end -->
<details>
<summary><strong>Merge Risk:</strong> <strong><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/risk-unassessed-16.svg" width="16" height="16" align="absmiddle" alt=""></picture> Minimal</strong> · up to <code>f61ee</code></summary>
<dl>
<dd>
<br>

<!-- final_review_risk_start -->
<!-- final_review_risk_label
**Merge Risk:** **⚪ Minimal** · up to `f61ee`
-->
<!-- final_review_risk_coverage:{"sourceCommitId":"f61eed7fa0b183e675773b183cb5b31ac596fe43","coveredCommitId":"f61eed7fa0b183e675773b183cb5b31ac596fe43","kind":"reviewed"} -->

This change updates CI guard behavior and adds tests. It has no identified production impact and looks ready to merge.
<!-- final_review_risk_end -->

</dd>
</dl>
</details>

<details>
<summary><strong>Security architecture risk:</strong> <strong><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/risk-unassessed-16.svg" width="16" height="16" align="absmiddle" alt=""></picture> Minimal</strong> · up to <code>f61ee</code></summary>
<dl>
<dd>
<br>

<!-- architecture_review_start -->
<!-- architecture_review_label
### Security Architecture Review

**Security architecture risk:** **⚪ Minimal** · up to `f61ee`
-->

The M1 guard still runs from the base commit on the reviewed baseline. The PR removes the job’s fallback to the PR’s own copy, so a missing guard now fails the job rather than being replaced by that fallback. Playwright commands are classified for tag checking, not executed by the classifier.

<details>
<summary><strong>Security review details</strong></summary>
<dl>
<dd>
<br>

**Security Blast Radius**
- _observed_ — The changed provenance decision applies to guards-selftest on PRs and pushes to main. That job runs on ubuntu-latest with contents: read; the diff does not expand its token permissions or runner scope.

**Trust Boundaries and Controls**
- _observed_ — On the normal path, the base supplies the M1 code and the checked-out workspace supplies the material it checks. Removing the per-script fallback narrows that sourcing path, but does not protect the workflow itself from PR edits or remove the extractor’s whole-bundle bootstrap fallback.

**Data and control flow**
- _observed_ — The defect-register self-test classifies case command strings and passes matching cases to the tag rule. The classifier does not launch Playwright or execute the supplied command.

**Resilience and Maintainability Implications**
- _inferred_ — If extraction fails, the job does not proceed to M1. If extraction succeeds but the staged entrypoint is missing, Node fails rather than running a replacement copied by the workflow. Retrying against the same inputs does not repair that missing file; recovery requires a base that supplies it on the normal extraction path. This is a CI job failure, not a verified merge block.

**Rollout and rollback**
- _inferred_ — No migration is needed for the reviewed baseline because it already contains M1. If base extraction succeeds without supplying M1, adding the file only to the PR no longer unblocks the job through the removed step. A maintainer must restore M1 on the base or retarget the PR to a base that contains it. Reverting the workflow edit would restore the old substitution behavior.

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
|      Description Check     | ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg) | Check skipped - CodeRabbit’s high-level summary is enabled.                                                                                                                                               |
|         Title check        | ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg) | The title names three changes: Playwright now counts as a test run, the guards self-test no longer uses its own copy of the M1 guard, and the docs boundary is pinned by a test. The raw summary and obj… |
|     Linked Issues check    | ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg) | Check skipped because no linked issues were found for this pull request.                                                                                                                                  |
| Out of Scope Changes check | ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg) | Check skipped because no linked issues were found for this pull request.                                                                                                                                  |

<details>
<summary><strong>Full details: Title check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The title names three changes: Playwright now counts as a test run, the guards self-test no longer uses its own copy of the M1 guard, and the docs boundary is pinned by a test. The raw summary and objectives confirm all three. The title is long and lists several items, but it identifies the main change and matches the changeset.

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
- **Run ID**: `43af5ae7-c50b-4666-9b69-04714966f279`

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture> Commits</strong></summary>
<dl>
<dd>
<br>

Reviewing files that changed from the base of the PR and between 565f130eceb31eddba78d2f06d12a7066db17ad5 and f61eed7fa0b183e675773b183cb5b31ac596fe43.

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files selected for processing: 4</strong></summary>
<dl>
<dd>
<br>

* `.github/workflows/pr-guards.yml`
* `evals/planted/run.test.mjs`
* `scripts/guards/defect-register.mjs`
* `scripts/guards/defect-register.test.mjs`

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-no-changes-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-no-changes.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files with no reviewable changes: 1</strong></summary>
<dl>
<dd>
<br>

* .github/workflows/pr-guards.yml

</dd>
</dl>
</details>

**Included review availability:** This review used your included allowance. Your plan provides up to 10 included reviews per hour; 6 remain after this review.

</dd>
</dl>
</details>
</h6>

<!-- recent_review_end -->

