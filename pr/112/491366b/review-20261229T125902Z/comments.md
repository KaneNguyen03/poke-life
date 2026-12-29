## Comment 8182346181 at 2026-12-29T10:24:27Z

https://github.com/KaneNguyen03/poke-life/pull/112#issuecomment-8182346181

<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- review_stack_entry_start -->

<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/112?scope=masked&amp;cs_source=review_comment"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg" alt="Explain Change →" height="32"></picture></a>

<!-- review_stack_entry_end -->
<!-- recent_review_status_start -->

No actionable comments were generated in the recent review.

<!-- recent_review_status_end -->
<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/112/commits/491366b41d0922646a7c6d9206c2764482feff83/runs/f6a8ab7d-f9d4-4cc6-87ec-1cd33e0476a7/overview?scope=masked&amp;cs_focus=merge-risk"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/risk-link-v1/1-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/risk-link-v1/1.svg" width="300" alt="Minimal merge risk · Level 1 of 5 · Why this level? Open details in Change Stack"></picture></a>

<!-- final_review_risk_start -->
<!-- final_review_risk_label
**Merge Risk:** **⚪ Minimal** · up to `49136`
-->
<!-- final_review_risk_coverage:{"sourceCommitId":"491366b41d0922646a7c6d9206c2764482feff83","coveredCommitId":"491366b41d0922646a7c6d9206c2764482feff83","kind":"reviewed"} -->

The change strengthens signal-cleanup checks without altering runner behaviour and is ready to merge.

<!-- final_review_risk_target https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/112/commits/491366b41d0922646a7c6d9206c2764482feff83/runs/f6a8ab7d-f9d4-4cc6-87ec-1cd33e0476a7/overview?scope=masked&cs_focus=merge-risk -->
<!-- final_review_risk_end -->
<!-- walkthrough_start -->

<details>
<summary><strong>Summary</strong></summary>
<dl>
<dd>
<br>

<!-- This is an auto-generated comment: release notes by coderabbit.ai -->

## Summary by CodeRabbit

* **Tests**
  * Expanded automated checks for signal handling to verify that temporary folders are recorded correctly and that the temporary directory is empty afterwards.
  * Updated the timeout failure message and test setup to use an isolated temporary directory.

<!-- end of auto-generated comment: release notes by coderabbit.ai -->
The signal test records the stub temporary directory contents before the signal. After the runner returns, it checks that the record lists two folders and that the directory is empty.

**Changes: Signal cleanup test**

|Layer / File(s)|Summary|
|:---|:---|
|**Record and verify temporary folders** <br> `evals/review/run-case.test.mjs`|The stub records the contents of `STUB_TMP`. The signal test supplies a temporary directory as `STUB_TMP` and `TMPDIR`, updates the timeout assertion message, and checks that two folders were recorded and `TMPDIR` is empty.|

<!-- change_assessment_start -->
**Estimated code review effort:** 2 (Simple) | ~10 minutes

<!-- change_assessment_commit:"491366b41d0922646a7c6d9206c2764482feff83" -->
<!-- change_assessment_priority:{"version":1,"urgency":"p3","manual":false} -->
**Change:** Other
<!-- change_assessment_end -->

<!-- This is an auto-generated comment: fix attribution related PRs by coderabbit.ai -->

**Possibly related PRs**

- [KaneNguyen03/poke-life#106](https://github.com/KaneNguyen03/poke-life/pull/106): Continues `#106`'s S1 signal test: this PR edits the same stub signal line and start-mark assertion that `#106` introduced, adding a temporary-folder check and rewording the message; it does not correct a defect `#106` caused.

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
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Title check | The title names the main change: a test that checks the review runner leaves no temporary folder after a signal. The changeset adds a signal-case assertion on TMPDIR contents in run-case.test.mjs, whi… |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Description check | The description explains why the change is needed (cleanup on signal is not covered by a check, and the 120 s assertion message is misleading), what changed in run-case.test.mjs, the scope, tradeoffs … |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Linked Issues check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Out of Scope Changes check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Technical Debt Is Declared | The pull request changes one file, `evals/review/run-case.test.mjs` (+17/-3). Its diff adds three things that a later change might need to pay for, and the body names each one under "Tradeoffs": 1. Th… |

<details>
<summary><strong>Full details: Title check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The title names the main change: a test that checks the review runner leaves no temporary folder after a signal. The changeset adds a signal-case assertion on TMPDIR contents in run-case.test.mjs, which matches. The title uses the conventional 'test(evals):' prefix and is 72 characters long, which is within a typical limit.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Description check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The description explains why the change is needed (cleanup on signal is not covered by a check, and the 120 s assertion message is misleading), what changed in run-case.test.mjs, the scope, tradeoffs and verification. It relates directly to the changeset.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Technical Debt Is Declared</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The pull request changes one file, `evals/review/run-case.test.mjs` (+17/-3). Its diff adds three things that a later change might need to pay for, and the body names each one under "Tradeoffs": 1. The signal case pins two temporary folders. The body says: "The case pins two folders. A runner that makes a third one in `TMPDIR` must change the 2." 2. The stub receives the folder path as `STUB_TMP`, not through `TMPDIR`. The body explains that `sg` in `scripts/docker.sh` is setuid and does not pass `TMPDIR` to the stub. 3. A runner that cleans up in the background can pass the new check. The body says so: "A runner that cleans up in the background with its output still open passes". The rest of the diff adds no shortcut, TODO, skip, removed test, or deliberate design-rule break. The stub's `kill -TERM` and `sleep 4` were already there. I searched the test file at the merge base and at the head for skip, todo, fixme, and `only` markers, and found none. The first assertion's message was reworded, not weakened. The assertions it keeps are unchanged. The body's Scope section also names the open N4 note and the deferred `docs/quality/README.md` wording. Those are existing debt, not debt this diff adds. One limit is not in the body. The author's verification comment says that signals other than SIGTERM and real sessions are unverified. The stub only sends SIGTERM, and the stub-based design predates this diff. I judged this a coverage limit of existing test design, not a new shortcut. The check does not require it to be named, so it does not change the result. The PR author is `KaneNguyen03`, which matches the provider record.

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

- [ ] <!-- {"checkboxId": "6ba7b810-9dad-11d1-80b4-00c04fd430c8", "radioGroupId": "utg-output-choice-group-8184314589"} --> Commit to this branch
- [ ] <!-- {"checkboxId": "f47ac10b-58cc-4372-a567-0e02b2c3d479", "radioGroupId": "utg-output-choice-group-8184314589"} --> Create a new PR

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



Thanks for using [CodeRabbit](https://coderabbit.ai?utm_source=oss&utm_medium=github&utm_campaign=KaneNguyen03/poke-life&utm_content=112)! It's free for OSS, and your support helps us grow. If you like it, consider giving us a shout-out.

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
<dl>
<dd>
<br>

<!-- verify-organization-approval -->
<!-- verify-funding-notice:start -->
Verify needs a billing update. Ask a billing admin to review Agent access. [Open billing](<https://app.coderabbit.ai/settings/billing?orgId=6cf402a2-3e8e-4422-96f3-9ed39d823d7f&orgProvider=github>)
<!-- verify-funding-notice:end -->

</dd>
</dl>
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
- **Branch**: [KaneNguyen03/harness-run-case-test](<https://github.com/KaneNguyen03/poke-life/tree/KaneNguyen03%2Fharness-run-case-test>)
- **File**: [.coderabbit.yaml](<https://github.com/KaneNguyen03/poke-life/blob/491366b41d0922646a7c6d9206c2764482feff83/.coderabbit.yaml>)
- **Commit**: [491366b](<https://github.com/KaneNguyen03/poke-life/commit/491366b41d0922646a7c6d9206c2764482feff83>)
- **Layers**: Repository YAML
- **Review profile**: CHILL
- **Plan**: Advanced
- **Run ID**: `f6a8ab7d-f9d4-4cc6-87ec-1cd33e0476a7`

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture> Commits</strong></summary>
<dl>
<dd>
<br>

Reviewing files that changed from the base of the PR and between e12af64f54247a398cd2c226bee08879624b2dc6 and 491366b41d0922646a7c6d9206c2764482feff83.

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

## Comment 8182729218 at 2026-12-29T10:39:37Z

https://github.com/KaneNguyen03/poke-life/pull/112#issuecomment-8182729218

**Verification of `491366b4`** (base `e12af64f`). Logs: [`pr/112/491366b/build-20261229T102430Z`](https://github.com/KaneNguyen03/poke-life/tree/042daa2bffa887ca18b42531a0ece4f91dbba0ee/pr/112/491366b/build-20261229T102430Z), with the diff of every broken runner in `bent-runners.txt` and every run in `results.txt`. No model was called: each run used the test's own stub session.

### The folders check, red then green

Proof that the folders existed: the stub lists the runner's `TMPDIR` just before it sends the signal, and the case asserts two entries in that list.

| Runner, one thing bent | Result | What the signal case says |
| --- | --- | --- |
| none | 6/6 | |
| cleanup out of the EXIT trap, under `main`'s test | **6/6** | nothing: the gap |
| cleanup out of the EXIT trap | 5/6 | left both folders |
| only `base` removed | 5/6 | left one |
| only `stage` removed | 5/6 | left one |
| cleanup moved to the script's last line | 5/6 | left both |
| the TERM trap drops the EXIT trap | 5/6 | left both |
| cleanup 3 s late, in a detached process | 5/6 | left both |
| both folders made outside `TMPDIR` | 5/6 | two folders not there, but `[]` |
| one folder made outside `TMPDIR` | 5/6 | two folders not there, but one |
| signal before the folders are made | 2/6 | no start mark, status 143 |
| cleanup 3 s late, output still open | **6/6** | not made to fail: the test waits for that output to close, and the folders are gone by then |

With no signal: each of the ten runs below had a `TMPDIR` of its own, and it was empty after the whole file, so the plain runs leave nothing either.

### Steady

Ten in a row at this head, "ten of ten pass" written down before them: 10/10, each 6/6, in 17 to 25 s. 1-minute load at each start: 13.61, 14.15, 13.77, 13.67, 12.62, 12.89, 13.00, 12.82, 12.55, 11.87.

The first version of the check failed on its first run: the stub read `TMPDIR`, which `sg` (setuid, used by `scripts/docker.sh` where the group is missing) does not pass on. It reads `STUB_TMP` since. That run is not among the ten.

### The message, for each way the assertion can fail

Before: `the setup of run-case.sh did not start a stub session within 120 s`. After: `no stub session had left its start mark when the run of run-case.sh ended (this test stops a run after 120 s with SIGKILL)`. Then, as before, the status, the signal and the output:

| What happened | It adds |
| --- | --- |
| the runner exits at once | `status 2, signal null` |
| a signal before the session | `status 143, signal null` |
| the time limit (set to 5 s in the copy, so it prints 5 s) | `status null, signal SIGKILL` |
| killed by something else | `status null, signal SIGKILL`; the status does not tell this from the limit |
| a session ran but left no mark | `status 0, signal null`; the old words were false here |

### The probes: left as they are

`docs/quality/README.md`: "**When the review eval runs again** (Kane, 4 December 2026): after a merge that changes the review skill, `evals/review/prompt.md`, a review case or `evals/review/run-case.sh`". So N4 of #98's review stays open, and neither script differs from `main`. Given to the hook as strings, `env | cut -d= -f1 | sort | tr '\n' ' '` is refused (exit 2, `env-dump`) and `compgen -e | sort | tr '\n' ' '` passes (exit 0).

### What else the file can reach

`qa.test.sh` runs the file as one `node` process and reads its exit code and output. The new folder is inside the file's own `mktemp` scratch folder, `TMPDIR` and `STUB_TMP` are set only for the one runner it starts, and no other tracked file names `STUB_TMP`. No port is used. So the change reaches no other check.

### Where the test is kinder than a real run

- **Stub session.** It ends by itself 4 s after the signal and writes one file. A real session in a container that goes on, or leaves files the runner may not delete: not verified.
- **Signal before the folders exist.** Closed: the list must hold two entries.
- **Cleanup after the runner has returned.** Closed at 3 s, detached. A detached cleanup quick enough to win the race would pass: not verified.
- **Other writers in `TMPDIR`.** None was seen: every passing run listed exactly two entries at the signal and none at the end. A tool that starts to write there before the session would fail the count, not pass it.
- **Only SIGTERM.** HUP and INT, a signal before or after the session, and SIGKILL: not verified.

### Guards and CI

`guards.test.mjs` 132/132, `pr-title`, `plan-scope` ("none needed"), `harness-change`, `doc-links`: each exit 0. CI on this head: 25 of 25 jobs pass; CodeRabbit and `publish` skipped. [`qa-scripts`](https://github.com/KaneNguyen03/poke-life/actions/runs/52500456539/job/162420734075): `qa scripts self-test: 443/443 passed`.


## Comment 8184314589 at 2026-12-29T11:42:38Z

https://github.com/KaneNguyen03/poke-life/pull/112#issuecomment-8184314589

@coderabbitai review

