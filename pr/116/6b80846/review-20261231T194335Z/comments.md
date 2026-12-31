## Comment 8255904482 at 2026-12-31T13:56:27Z

https://github.com/KaneNguyen03/poke-life/pull/116#issuecomment-8255904482

<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- review_stack_entry_start -->

<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/116?scope=masked&amp;cs_source=review_comment"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg" alt="Explain Change →" height="32"></picture></a>

<!-- review_stack_entry_end -->
<!-- recent_review_status_start -->

No actionable comments were generated in the recent review.

<!-- recent_review_status_end -->
<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/116/commits/6b80846e4b1bdaf23557248f36440927408f30b2/runs/2ef28fd3-c78f-435c-a660-7281f57ddf9d/overview?scope=masked&amp;cs_focus=merge-risk"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/risk-link-v2/1-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/risk-link-v2/1.svg" width="300" alt="Minimal merge risk · Level 1 of 5 · Why this level? Open details in Change Stack"></picture></a>

<!-- final_review_risk_start -->
<!-- final_review_risk_label
**Merge Risk:** **Minimal** · up to `6b80846e4b1bdaf23557248f36440927408f30b2`
-->
<!-- final_review_risk_coverage:{"sourceCommitId":"6b80846e4b1bdaf23557248f36440927408f30b2","coveredCommitId":"6b80846e4b1bdaf23557248f36440927408f30b2","kind":"reviewed"} -->

This change adds test assertions and corrects a documentation note, with no production behaviour change, so it is ready to merge.

<!-- final_review_risk_target https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/116/commits/6b80846e4b1bdaf23557248f36440927408f30b2/runs/2ef28fd3-c78f-435c-a660-7281f57ddf9d/overview?scope=masked&cs_focus=merge-risk -->
<!-- final_review_risk_end -->
<!-- walkthrough_start -->

<details>
<summary><strong>Summary</strong></summary>
<dl>
<dd>
<br>

<!-- This is an auto-generated comment: release notes by coderabbit.ai -->

## Summary by CodeRabbit

* **Documentation**
  * Clarified the timing requirements for the redirect-warning check, including the test timeout.
* **Tests**
  * Expanded QA checks for retry delays, deadline-limited waits, expired-log detection and rebuild behaviour. Added coverage for unchanged run logs and failure or secret-scan refusal during retries.

<!-- end of auto-generated comment: release notes by coderabbit.ai -->
The QA self-test adds assertions for retry timing, expired-log matching, run-log filling and rebuild outcomes. The planted-evaluation documentation corrects the timeout cited for the Sentry redirect check.

**Changes: QA self-tests**

|Layer / File(s)|Summary|
|:---|:---|
|**Retry timing assertions** <br> `scripts/qa/qa.test.sh`|The `racing` helper accepts configurable timings. New assertions check retry wait ranges and deadline-capped reported and measured sleeps.|
|**Expired-log matching** <br> `scripts/qa/qa.test.sh`|The HTTP 410 fixture and assertion check that extra text prevents a response from matching the expired-log format. The stub `gh` comment is removed.|
|**Run-log fill and rebuild** <br> `scripts/qa/qa.test.sh`|The tests cover an identical existing run log, continued rebuild processing after failed log requests, and save refusal after a secret-scan finding.|

**Sentry redirect timeout note**

|Layer / File(s)|Summary|
|:---|:---|
|**Correct the cited test timeout** <br> `evals/planted/README.md`|The note cites the 10,000 ms test timeout and retains the 3,000 ms wait.|

<!-- change_assessment_start -->
**Estimated code review effort:** 2 (Simple) | ~12 minutes

<!-- change_assessment_commit:"6b80846e4b1bdaf23557248f36440927408f30b2" -->
<!-- change_assessment_priority:{"version":1,"urgency":"p2","manual":false} -->
**Change:** Other
<!-- change_assessment_end -->

<!-- This is an auto-generated comment: fix attribution related PRs by coderabbit.ai -->

**Possibly related PRs**

- [KaneNguyen03/poke-life#102](https://github.com/KaneNguyen03/poke-life/pull/102): The new checks hold the randomized retry-wait window and its cap that `#102` introduced in save-log.sh; this PR tests that behavior and does not change it.
- [KaneNguyen03/poke-life#105](https://github.com/KaneNguyen03/poke-life/pull/105): The new 410 check holds the gh expired-log matching rule from `#105`'s review finding N4; this PR tests that rule and does not change it.
- [KaneNguyen03/poke-life#108](https://github.com/KaneNguyen03/poke-life/pull/108): The new rebuild checks hold the identical-log, list-failure and scan-flag rules from `#108`'s review; this PR tests those rules and does not change them.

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
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Title check | The title names the main change: six new checks in the QA test script for rules that no existing check held. It uses the conventional test(qa): prefix and states the scope concretely. It is 84 charact… |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Description check | The description explains why the checks are needed, lists the six new checks in scripts/qa/qa.test.sh, covers the README correction and the removed stub comment, and gives scope, tradeoffs and verific… |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Linked Issues check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Out of Scope Changes check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Technical Debt Is Declared | The change touches two files: `scripts/qa/qa.test.sh` (+19/-4) and `evals/planted/README.md` (+2/-2). I checked the diff against `1c722d81` for debt markers and for removed or weakened checks. - No ad… |

<details>
<summary><strong>Full details: Title check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The title names the main change: six new checks in the QA test script for rules that no existing check held. It uses the conventional test(qa): prefix and states the scope concretely. It is 84 characters, which is long, but the content is specific and accurate.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Description check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The description explains why the checks are needed, lists the six new checks in scripts/qa/qa.test.sh, covers the README correction and the removed stub comment, and gives scope, tradeoffs and verification evidence. It matches the changeset directly.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Technical Debt Is Declared</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The change touches two files: `scripts/qa/qa.test.sh` (+19/-4) and `evals/planted/README.md` (+2/-2). I checked the diff against `1c722d81` for debt markers and for removed or weakened checks. - No added line contains a TODO, FIXME, skip, disable, `|| true` or similar marker. - No existing `ok` assertion is removed or weakened. The only removed lines are two README sentence lines (replaced by the corrected timeout), a stub `gh` comment block, and the `racing()` helper line. The helper now takes an optional second argument with the old value as default, so existing calls keep their behaviour. - No docs/v2-design.md difference is introduced. The debt the change does create is named in the PR body: - The stub `gh` comment removal is stated in the body ("The stub `gh`'s comment in `qa.test.sh` is removed"). - The range check pins one formula, so a different correct draw fails it. The body states this in Tradeoffs, and notes that a least wait of 10 ms passes. - `BASH_ENV` holds `RANDOM` only for the two new saves. The body states this scope in Tradeoffs. - The kept older sample check can fail a correct save about 1 in 8 million. The body names this under Verification. - The unheld rule m14 still passes. The body names it under Tradeoffs. This gap predates the change. The body names each item, and the items it names are the ones the diff introduces. Where the body gives no line number, it names the check by its description and the file, which is enough to locate it. No unnamed debt was found.

</dd>
</dl>
</details>

</dd>
</dl>
</details>

<!-- pre_merge_checks_walkthrough_end -->

<!-- autopilot:start -->
- [ ] <!-- {"checkboxId":"2708ad07-9f24-4260-9c11-7dc76a49f2e3"} --> <strong title="Keep fixing CodeRabbit findings and required CI, and resolving merge conflicts">Autofix</strong> · Keep fixing CodeRabbit findings and required CI, and resolving merge conflicts
<!-- autopilot:end -->
<!-- tips_start -->



Thanks for using [CodeRabbit](https://coderabbit.ai?utm_source=oss&utm_medium=github&utm_campaign=KaneNguyen03/poke-life&utm_content=116)! It's free for OSS, and your support helps us grow. If you like it, consider giving us a shout-out.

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
- **Branch**: [KaneNguyen03/harness-missing-checks](<https://github.com/KaneNguyen03/poke-life/tree/KaneNguyen03%2Fharness-missing-checks>)
- **File**: [.coderabbit.yaml](<https://github.com/KaneNguyen03/poke-life/blob/6b80846e4b1bdaf23557248f36440927408f30b2/.coderabbit.yaml>)
- **Commit**: [6b80846](<https://github.com/KaneNguyen03/poke-life/commit/6b80846e4b1bdaf23557248f36440927408f30b2>)
- **Layers**: Repository YAML
- **Review profile**: CHILL
- **Plan**: Advanced
- **Run ID**: `2ef28fd3-c78f-435c-a660-7281f57ddf9d`

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture> Commits</strong></summary>
<dl>
<dd>
<br>

Reviewing files that changed from the base of the PR and between 1c722d81d687142f12662f6c3b90a7b9a0ed18bd and 6b80846e4b1bdaf23557248f36440927408f30b2.

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files selected for processing: 2</strong></summary>
<dl>
<dd>
<br>

* `evals/planted/README.md`
* `scripts/qa/qa.test.sh`

</dd>
</dl>
</details>

**Included review availability:** This review used your included allowance. Your plan provides up to 1 included review per hour; 0 remain after this review.

</dd>
</dl>
</details>
</h6>

<!-- recent_review_end -->

## Comment 8259873534 at 2026-12-31T16:40:47Z

https://github.com/KaneNguyen03/poke-life/pull/116#issuecomment-8259873534

Evidence for `55f9120b`. Logs: [`pr/116/55f9120/build-20261231T163927Z`](https://github.com/KaneNguyen03/poke-life/tree/0771684433e3c51824b8ab92c96b85f2ddd6645a/pr/116/55f9120/build-20261231T163927Z).

| Rule | On `main` `bd26d8e2` | Check that holds it | Other wrong changes, each red |
| --- | --- | --- | --- |
| Cap on a wait (X1) | open, 12/12 green | "a wait that would pass the deadline is cut to the time left" | cut to twice, or half, the time left; capped at the whole limit; printed but not slept |
| `non-fast-forward` (X2) | **closed**, 4 red | the four racing saves: same bytes, part of a folder, a replaced page, a fill | the word misspelt; the word only at the start of a line |
| Range of a wait | open to chance, 1 in 62 | "a wait is its draw's share of its window" | twice the window; its upper half; its lower half; 1 % over; `RANDOM % window` |
| Whole `(HTTP 410)` line (X4) | open, 23/23 green | "a line with text after (HTTP 410), or before gh:" | open at the end; open at the start |
| m09 | **closed**, 1 red | "a fill that loses a race to a save in the same folder" | folder removed after a soft reset |
| m13 | open, 43/43 green | "a run log that qa-logs holds already, byte for byte" | refused when the size is the same; "nothing changed" taken as an error |
| m16 | open, 43/43 green | "a list of runs that GitHub answers ends a row of failures" | the count set to 1, not 0; stop at two failures |
| m17 | open, 43/43 green | "when the scan flags the record beside a run log" | `=` made `-le`; only run logs counted |

**Still passing.** m14 (cannot differ while each `review.md` has one commit). A least wait of 10 ms. A fill that loses a race and does not reset at all: the next checkout and copy give the same commit.

**Refusal words of X2.** On `main` they are git's own: the stand-in racer pushes from the save's own repository, so git knows the other commit and prints `! [rejected] … (non-fast-forward)`. The six refusals GitHub gave in the rebuild of 29 December (`pr/108/007f485/live-20261229T025341Z/step4-run2.log`) all say `(fetch first)`; none says `non-fast-forward`. No refusal here is written by me. The two `(HTTP 410)` lines of the new check are mine: no gh seen here prints them.

**What m17's check can see.** Nothing flagged is kept either way; the difference is a second save, tried and refused.


## Comment 8260287275 at 2026-12-31T16:59:07Z

https://github.com/KaneNguyen03/poke-life/pull/116#issuecomment-8260287275

@coderabbitai review

