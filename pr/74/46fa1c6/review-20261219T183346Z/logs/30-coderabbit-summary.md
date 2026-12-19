<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- review_stack_entry_start -->

<a href="<cr-link>"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg" alt="Explain Change →" height="32"></picture></a>

<!-- review_stack_entry_end -->
<picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/score-v1/4-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/score-v1/4.svg" width="300" alt="Review score 4/5 · Low merge risk"></picture>

<!-- final_review_risk_start -->
<!-- final_review_risk_label
**Merge Risk:** **🔵 Low** · up to `46fa1`
-->
<!-- final_review_risk_coverage:{"sourceCommitId":"46fa1c611f0a73c3d20e27e094650547d3842d82","coveredCommitId":"46fa1c611f0a73c3d20e27e094650547d3842d82","kind":"reviewed"} -->

The runner change addresses stale Git index metadata, but the guidance still omits how to add the outstanding M4 CORS case whose test was already tagged by an earlier plan PR. This is a bounded authoring issue suitable for follow-up, with no established production-path impact.

[View Merge Risk details in Change Stack](<cr-link>)
<!-- final_review_risk_end -->
<details>
<summary><strong>Architecture risk:</strong> <strong><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/risk-low-16.svg" width="16" height="16" align="absmiddle" alt=""></picture> Low</strong> · up to <code>46fa1</code></summary>
<dl>
<dd>
<br>

<!-- architecture_review_start -->
<!-- architecture_review_label
### Architecture Summary

**Architecture risk:** **🔵 Low** · up to `46fa1`
-->

The planted-defect workflow now assigns new-module lint cases to the plan PR that adds the module, while revisionless runs attempt a Git index refresh before worktree setup.

When a plan PR adds an API module folder, its author must include that folder's planted lint case, so the planted-runner self-test can rely on the case being present in the same plan change rather than a later harness PR.

**Changed areas:** `evals`, `scripts`

<details>
<summary><strong>Review details</strong></summary>
<dl>
<dd>
<br>

**Systems and components**
- _observed_ — 4 changed files mapped to evals.
- _observed_ — 1 changed file mapped to scripts.

</dd>
</dl>
</details>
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
  * Planted checks now handle timestamp-only file changes consistently, with a regression check confirming the working tree remains clean.
  * Case submission feedback now accepts reviews that requested a case and clarifies whether it belongs in a plan or harness PR.

* **Documentation**
  * Clarified which PR types add planted cases, how module-folder lint cases are handled, and when cases may be considered stale.

<!-- end of auto-generated comment: release notes by coderabbit.ai -->
The planted runner now attempts to refresh the Git index when no revision is specified. The CLI messages and documentation clarify case provenance and which pull requests add planted cases.

**Changes: Planted case workflow**

|Layer / File(s)|Summary|
|:---|:---|
|**Document case provenance and placement** <br> `evals/planted/add-case.mjs`, `evals/planted/README.md`, `scripts/guards/README.md`|The CLI messages and documentation describe when a review can be the source of a case, where to add cases, and which plan pull requests must include module-folder lint cases.|
|**Refresh the index before creating a run** <br> `evals/planted/lib.mjs`, `evals/planted/run.test.mjs`|`makeRun` attempts to refresh the Git index when no revision is specified. A regression test checks that a tracked file with changed timestamps and unchanged contents is caught, exits successfully, and leaves the working tree clean.|

<!-- change_assessment_start -->
**Estimated code review effort:** 2 (Simple) | ~10 minutes

<!-- change_assessment_commit:"46fa1c611f0a73c3d20e27e094650547d3842d82" -->
<!-- change_assessment_priority:{"version":1,"urgency":"p2","manual":false} -->
**Change:** Bug fix
<!-- change_assessment_end -->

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
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Title check | The title names two changes in the PR: the runner now refreshes the git index before the stash (the N1 fix in lib.mjs), and the planted-case guidance now says which PR brings a case. Both appear in th… |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Description check | The description states the purpose (fixing three review findings S1, N1 and N3 from `#73`'s review), lists each change by file, gives the scope, tradeoffs, blast radius and verification evidence. It mat… |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Linked Issues check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Out of Scope Changes check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Technical Debt Is Declared | The check passes. The change adds two items that a later change could need to pay for, and the pull request body names both with their location. 1. Refresh that ignores failure. `makeRun` in `evals/pl… |

<details>
<summary><strong>Full details: Title check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The title names two changes in the PR: the runner now refreshes the git index before the stash (the N1 fix in lib.mjs), and the planted-case guidance now says which PR brings a case. Both appear in the raw summary and the description, so the title covers the main changes. It is long (89 characters, 15 words) and joins two topics with a comma, but it is specific and not misleading.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Description check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The description states the purpose (fixing three review findings S1, N1 and N3 from `#73`'s review), lists each change by file, gives the scope, tradeoffs, blast radius and verification evidence. It matches the changeset summaries for the README files, add-case.mjs, lib.mjs and the new self-test.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Technical Debt Is Declared</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The check passes. The change adds two items that a later change could need to pay for, and the pull request body names both with their location. 1. Refresh that ignores failure. `makeRun` in `evals/planted/lib.mjs` now runs `tryGit(root, 'update-index', '-q', '--refresh')` when no revision is given. The result is ignored. The body names this under Tradeoffs, with the location (`makeRun`, `evals/planted/lib.mjs`) and the limit: an unmerged index still makes `stash create` fail. The body also states that the refresh is skipped with `--rev`. 2. Refresh writes the checkout index. The body names this under Tradeoffs as well. I checked the added lines in the diff for TODO, FIXME, skip, only, xit, eslint-disable, nolint and similar markers. I found none. No test is skipped, removed or weakened. The only test change is a new regression test (`#73 N1`). The change touches no product path, so no difference from `docs/v2-design.md` is introduced. The documentation edits only describe later plan PRs. They do not add debt. Caveat: I did not locate the `tryGit` definition with my search. The check's pass depends on the body's description of the ignored failure, not on the helper's implementation.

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

- [ ] <!-- {"checkboxId": "6ba7b810-9dad-11d1-80b4-00c04fd430c8", "radioGroupId": "utg-output-choice-group-7872443498"} --> Commit to this branch
- [ ] <!-- {"checkboxId": "f47ac10b-58cc-4372-a567-0e02b2c3d479", "radioGroupId": "utg-output-choice-group-7872443498"} --> Create a new PR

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



Thanks for using [CodeRabbit](https://coderabbit.ai?utm_source=oss&utm_medium=github&utm_campaign=KaneNguyen03/poke-life&utm_content=74)! It's free for OSS, and your support helps us grow. If you like it, consider giving us a shout-out.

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
Verify needs a billing update. Ask a billing admin to review Agent access. [Open billing](<<cr-link>)
<!-- verify-funding-notice:end -->
<!-- verify_invitation_end -->
