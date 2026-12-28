## Comment 8128891229 at 2026-12-27T19:43:58Z

https://github.com/KaneNguyen03/poke-life/pull/106#issuecomment-8128891229

<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- review_stack_entry_start -->

<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/106?scope=masked&amp;cs_source=review_comment"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg" alt="Explain Change →" height="32"></picture></a>

<!-- review_stack_entry_end -->
<!-- recent_review_status_start -->

No actionable comments were generated in the recent review.

<!-- recent_review_status_end -->
<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/106/commits/386a94bb26cfedd5fa8b83f316a52fb2ab263b53/runs/c2bc20e8-05f8-4a81-89bd-ba9280199702/overview?scope=masked&amp;cs_focus=merge-risk"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/risk-link-v1/1-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/risk-link-v1/1.svg" width="300" alt="Minimal merge risk · Level 1 of 5 · Why this level? Open details in Change Stack"></picture></a>

<!-- final_review_risk_start -->
<!-- final_review_risk_label
**Merge Risk:** **⚪ Minimal** · up to `386a9`
-->
<!-- final_review_risk_coverage:{"sourceCommitId":"386a94bb26cfedd5fa8b83f316a52fb2ab263b53","coveredCommitId":"386a94bb26cfedd5fa8b83f316a52fb2ab263b53","kind":"reviewed"} -->

The signal test now sends SIGTERM after the stub session starts and checks completion, exit status and cleanup. The change is test-only, with no identified defect or production impact preventing merge after normal checks.

<!-- final_review_risk_target https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/106/commits/386a94bb26cfedd5fa8b83f316a52fb2ab263b53/runs/c2bc20e8-05f8-4a81-89bd-ba9280199702/overview?scope=masked&cs_focus=merge-risk -->
<!-- final_review_risk_end -->
<details>
<summary><strong>Architecture risk:</strong> <strong><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/risk-low-16.svg" width="16" height="16" align="absmiddle" alt=""></picture> Low</strong> · up to <code>386a9</code></summary>
<dl>
<dd>
<br>

<!-- architecture_review_start -->
<!-- architecture_review_label
### Architecture Summary

**Architecture risk:** **🔵 Low** · up to `386a9`
-->

The review runner’s shutdown test now drives and verifies a SIGTERM exit instead of relying on a timed slow-mode run.

**Changed areas:** `evals`

<details>
<summary><strong>Review details</strong></summary>
<dl>
<dd>
<br>

**Systems and components**
- _observed_ — 1 changed file mapped to evals.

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

* **Tests**
  * Expanded automated checks for runner termination, including confirmation of the expected exit status and that no sensitive data or temporary files are left behind.
  * Added a time limit to the termination test so it cannot wait indefinitely.
  * Updated the test setup to verify that the container process finishes after sending a termination signal.

<!-- end of auto-generated comment: release notes by coderabbit.ai -->
The signal test now waits for the stub to start before it sends SIGTERM to the runner. It verifies that the stub finishes, the runner exits with status 143, and the store contains no leaked secrets or files.

**Changes: Signal test**

|Layer / File(s)|Summary|
|:---|:---|
|**Synchronise and verify the signal test** <br> `evals/review/run-case.test.mjs`|The stub records startup, signals the runner, waits, and records completion. The test uses a 120-second SIGKILL timeout and checks both marks, exit status 143, and store contents. The unused polling helpers were removed.|

<!-- change_assessment_start -->
**Estimated code review effort:** 2 (Simple) | ~10 minutes

<!-- change_assessment_commit:"386a94bb26cfedd5fa8b83f316a52fb2ab263b53" -->
<!-- change_assessment_priority:{"version":1,"urgency":"p2","manual":false} -->
**Change:** Other · **Severity of issue fixed:** Medium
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
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Title check | The title names the test change in the S1 signal case: the signal is now sent once the stub session has started. This matches the main change in evals/review/run-case.test.mjs, which replaces the fixe… |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Description check | The description explains the problem (fixed 2,000 ms SIGTERM delay causing flaky failures), the new stub-driven signal mechanism, the removed helpers, scope limited to evals/review/run-case.test.mjs, … |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Linked Issues check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Out of Scope Changes check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Technical Debt Is Declared | The check passes. The pull request changes one file, `evals/review/run-case.test.mjs`. The diff adds no TODO, FIXME, skip, `.only` or lint-disable marker. The test count stays at six. The change repla… |

<details>
<summary><strong>Full details: Title check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The title names the test change in the S1 signal case: the signal is now sent once the stub session has started. This matches the main change in evals/review/run-case.test.mjs, which replaces the fixed 2,000 ms delay with a stub-driven signal. The title is concise, single-sentence and specific.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Description check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The description explains the problem (fixed 2,000 ms SIGTERM delay causing flaky failures), the new stub-driven signal mechanism, the removed helpers, scope limited to evals/review/run-case.test.mjs, tradeoffs, and verification. It directly relates to the changeset.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Technical Debt Is Declared</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The check passes. The pull request changes one file, `evals/review/run-case.test.mjs`. The diff adds no TODO, FIXME, skip, `.only` or lint-disable marker. The test count stays at six. The change replaces the S1 signal case's fixed 2,000 ms delay with a stub-triggered SIGTERM. It removes the `waitFor` and `pause` helpers, which only that case used, and it replaces the `slow` stub mode with `signal`. No test is skipped or removed. The assertions are not weakened. The old check was `notEqual(status, 0)`. The new one requires status 143, and it also checks the start mark, the end-mark order and the empty store. The new test adds a 120 s SIGKILL limit. The pull request body names this limit, with its location, under Tradeoffs and in Scope: "The 120 s limit fails only if setup and session together take longer than 120 s", in `evals/review/run-case.test.mjs`. The body also names the stub-side signal design and the stub's `sleep 4` session length as remaining clocks. The diff does not touch `docs/v2-design.md` behaviour, and no other code is changed. The PR author is KaneNguyen03, as the provider record shows. The rule in `docs/architecture.md` requires debt to be named in the body with its location. The body does this for the only limit the change adds.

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

- [ ] <!-- {"checkboxId": "6ba7b810-9dad-11d1-80b4-00c04fd430c8", "radioGroupId": "utg-output-choice-group-8129418304"} --> Commit to this branch
- [ ] <!-- {"checkboxId": "f47ac10b-58cc-4372-a567-0e02b2c3d479", "radioGroupId": "utg-output-choice-group-8129418304"} --> Create a new PR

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



Thanks for using [CodeRabbit](https://coderabbit.ai?utm_source=oss&utm_medium=github&utm_campaign=KaneNguyen03/poke-life&utm_content=106)! It's free for OSS, and your support helps us grow. If you like it, consider giving us a shout-out.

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
<details>
<summary><strong>CodeRabbit Verify</strong></summary>

<!-- verify-organization-approval -->
<!-- verify-funding-notice:start -->
Verify needs a billing update. Ask a billing admin to review Agent access. [Open billing](<https://app.coderabbit.ai/settings/billing?orgId=6cf402a2-3e8e-4422-96f3-9ed39d823d7f&orgProvider=github>)
<!-- verify-funding-notice:end -->

</details>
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
- **Branch**: [KaneNguyen03/harness-run-case-signal](<https://github.com/KaneNguyen03/poke-life/tree/KaneNguyen03%2Fharness-run-case-signal>)
- **File**: [.coderabbit.yaml](<https://github.com/KaneNguyen03/poke-life/blob/386a94bb26cfedd5fa8b83f316a52fb2ab263b53/.coderabbit.yaml>)
- **Commit**: [386a94b](<https://github.com/KaneNguyen03/poke-life/commit/386a94bb26cfedd5fa8b83f316a52fb2ab263b53>)
- **Layers**: Repository YAML
- **Review profile**: CHILL
- **Plan**: Advanced
- **Run ID**: `c2bc20e8-05f8-4a81-89bd-ba9280199702`

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture> Commits</strong></summary>
<dl>
<dd>
<br>

Reviewing files that changed from the base of the PR and between f57034a8f159871169063f0c3a2644d31db548e3 and 386a94bb26cfedd5fa8b83f316a52fb2ab263b53.

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files selected for processing: 1</strong></summary>
<dl>
<dd>
<br>

* `evals/review/run-case.test.mjs`

</dd>
</dl>
</details>

**Included review availability:** This review used your included allowance. Your plan provides up to 1 included review per hour; 0 remain after this review.

</dd>
</dl>
</details>
</h6>

<!-- recent_review_end -->

## Comment 8129155685 at 2026-12-27T19:57:56Z

https://github.com/KaneNguyen03/poke-life/pull/106#issuecomment-8129155685

**Verification at `c80acb08`** (based on `d4007533`; `main` is now `f57034a8` after #105, which touches no file of this PR)

- **CI on `c80acb08`:** 25 jobs pass; CodeRabbit and publish were skipped. `qa-scripts` ([run 52161643749](https://github.com/KaneNguyen03/poke-life/actions/runs/52161643749)) printed `run-case: 6/6 passed` and `qa scripts self-test: 400/400 passed`, on GitHub's merge with the current `main`. The other runs: [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/52161643693), [guards](https://github.com/KaneNguyen03/poke-life/actions/runs/52161643801), [planted](https://github.com/KaneNguyen03/poke-life/actions/runs/52161643829), [deploy](https://github.com/KaneNguyen03/poke-life/actions/runs/52161643757), [agent-guard](https://github.com/KaneNguyen03/poke-life/actions/runs/52161643750), [docs-links](https://github.com/KaneNguyen03/poke-life/actions/runs/52161643688), [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/52161643710).
- **Local runs on codebox** (the figures are in the body): 20 of 20 failures of the old case with a slowed `git`. 40 passes of the new case (20 quiet, 10 with the stand-in, 10 with both cores busy), each in the order start mark, signal, end mark, return. Six wrong changes, each one caught. Three whole `qa.test.sh` runs, 383/383 each. Evidence, with one line per run and the load at its start: [qa-logs `pr/106/c80acb0/build-20261227T194439Z`](https://github.com/KaneNguyen03/poke-life/tree/e89f1c0d214d1411acbdcc508a4a17c0255df7a7/pr/106/c80acb0/build-20261227T194439Z).
- **Clocks the case still rests on:** the 120 s limit (SIGKILL; the slowest setup measured was 19.5 s), and the stub's `sleep 4`, which is the session's length and does not decide pass or fail.


## Comment 8129418304 at 2026-12-27T20:11:28Z

https://github.com/KaneNguyen03/poke-life/pull/106#issuecomment-8129418304

@coderabbitai review

