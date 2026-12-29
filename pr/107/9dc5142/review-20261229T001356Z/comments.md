## Comment 8141291917 at 2026-12-28T06:17:28Z

https://github.com/KaneNguyen03/poke-life/pull/107#issuecomment-8141291917

<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- review_stack_entry_start -->

<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/107?scope=masked&amp;cs_source=review_comment"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg" alt="Explain Change →" height="32"></picture></a>

<!-- review_stack_entry_end -->
<!-- recent_review_status_start -->

No actionable comments were generated in the recent review.

<!-- recent_review_status_end -->
<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/107/commits/9dc5142688862eb111f0558c5f431b6d3ef52c4d/runs/78389898-aca7-4f1d-ae05-c3943673072d/overview?scope=masked&amp;cs_focus=merge-risk"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/risk-link-v1/1-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/risk-link-v1/1.svg" width="300" alt="Minimal merge risk · Level 1 of 5 · Why this level? Open details in Change Stack"></picture></a>

<!-- final_review_risk_start -->
<!-- final_review_risk_label
**Merge Risk:** **⚪ Minimal** · up to `9dc51`
-->
<!-- final_review_risk_coverage:{"sourceCommitId":"9dc5142688862eb111f0558c5f431b6d3ef52c4d","coveredCommitId":"9dc5142688862eb111f0558c5f431b6d3ef52c4d","kind":"reviewed"} -->

The change makes the race-deadline test deterministic without changing the save implementation. No concrete merge-blocking risk is established.

<!-- final_review_risk_target https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/107/commits/9dc5142688862eb111f0558c5f431b6d3ef52c4d/runs/78389898-aca7-4f1d-ae05-c3943673072d/overview?scope=masked&cs_focus=merge-risk -->
<!-- final_review_risk_end -->
<details>
<summary><strong>Architecture risk:</strong> <strong><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/risk-low-16.svg" width="16" height="16" align="absmiddle" alt=""></picture> Low</strong> · up to <code>9dc51</code></summary>
<dl>
<dd>
<br>

<!-- architecture_review_start -->
<!-- architecture_review_label
### Architecture Summary

**Architecture risk:** **🔵 Low** · up to `9dc51`
-->

The QA race-deadline test now verifies expiry and retry outcomes against simulated time rather than wall-clock elapsed time; the save-log retry behaviour itself is unchanged.

**Changed areas:** `scripts`

<details>
<summary><strong>Review details</strong></summary>
<dl>
<dd>
<br>

**Systems and components**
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

* **Tests**
  * Improved coverage of save retries that are repeatedly rejected, including verification that attempts stop at the four-second deadline and that retry guidance and race counts are reported.

<!-- end of auto-generated comment: release notes by coderabbit.ai -->
The race deadline test replaces wall-clock timing with a simulated clock. It records the save's clock readings and checks the 4-second deadline, retry attempts and failure counts.

**Changes: Race deadline test**

|Layer / File(s)|Summary|
|:---|:---|
|**Simulated clock and deadline assertions** <br> `scripts/qa/qa.test.sh`|Stubbed `date` and `sleep` commands advance and record simulated time. The test bounds clock readings and race attempts, then checks the deadline against the save's recorded readings. This replaces the wall-clock timeout and elapsed-time checks.|

<!-- change_assessment_start -->
**Estimated code review effort:** 2 (Simple) | ~10 minutes

<!-- change_assessment_commit:"9dc5142688862eb111f0558c5f431b6d3ef52c4d" -->
<!-- change_assessment_priority:{"version":1,"urgency":"p3","manual":false} -->
**Change:** Other · **Severity of issue fixed:** Low
<!-- change_assessment_end -->

<!-- This is an auto-generated comment: fix attribution related PRs by coderabbit.ai -->

**Possibly related PRs**

- [KaneNguyen03/poke-life#102](https://github.com/KaneNguyen03/poke-life/pull/102): PR `#102` (subject matches b806406c) added the racing save retry and the wall-clock 4 s deadline test that this PR replaces with a stand-in clock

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
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Title check | The title names the main change: the 4 s race check now judges the save's own clock readings instead of the runner's timing. It matches the raw summary, the PR objectives, and the description. The tit… |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Description check | The description explains the failing run, the cause (the test relied on runner wall-clock readings), the stand-in date and sleep approach, the scope limited to scripts/qa/qa.test.sh, the tradeoffs, an… |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Linked Issues check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Out of Scope Changes check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Technical Debt Is Declared | The change touches one file, `scripts/qa/qa.test.sh` (one hunk, +17/-6). I read the diff and the rule in `docs/architecture.md` ("Technical-debt register"). The rule asks the body to name each debt it… |

<details>
<summary><strong>Full details: Title check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The title names the main change: the 4 s race check now judges the save's own clock readings instead of the runner's timing. It matches the raw summary, the PR objectives, and the description. The title is specific and uses a conventional commit prefix, so it is clear to a reviewer scanning history. The title is slightly long at 80 characters, but it remains readable and on-topic.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Description check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The description explains the failing run, the cause (the test relied on runner wall-clock readings), the stand-in date and sleep approach, the scope limited to scripts/qa/qa.test.sh, the tradeoffs, and the verification steps. It matches the raw summary and the PR objectives, so it is clearly related to the changeset.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Technical Debt Is Declared</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The change touches one file, `scripts/qa/qa.test.sh` (one hunk, +17/-6). I read the diff and the rule in `docs/architecture.md` ("Technical-debt register"). The rule asks the body to name each debt item with where it is. Debt the change adds: - The racing hook now refuses a 301st try (`-lt 300`). The body names this as "the racing remote refuses a 301st try". - The stand-in `date` refuses a 101st reading (`-lt 100`). The body names this as "the stand-in refuses a 101st reading". - `racing`'s `timeout -k 5 60` is removed, along with `before` and `after`. The body names this under "What changed". - The stand-in `sleep` does not wait. The deadline is judged on a simulated clock. The body names this under "What changed". - The deadline check depends on `save-log.sh` reading time with `date +%s%3N` and waiting with `sleep`. A save that uses `$EPOCHREALTIME` fails. The body names this under "Tradeoffs". - A save without a cap on its last wait still passes, so the check has a known gap. The body names this under "Tradeoffs". - The three neighbouring checks now run on the stand-in clock. The body names this under "Scope" and "What changed". I found no added TODO, skipped test, or code comment in the diff. The try count stays at 400. The body names the changed places: the racing hook, `racing`, and the deadline check in `scripts/qa/qa.test.sh`. Every debt item I found is named in the PR body with its location. The check therefore passes. Note that this verdict relies on the body text, not on any independent review of the cost of each item.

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

- [ ] <!-- {"checkboxId": "6ba7b810-9dad-11d1-80b4-00c04fd430c8", "radioGroupId": "utg-output-choice-group-8152350561"} --> Commit to this branch
- [ ] <!-- {"checkboxId": "f47ac10b-58cc-4372-a567-0e02b2c3d479", "radioGroupId": "utg-output-choice-group-8152350561"} --> Create a new PR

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



Thanks for using [CodeRabbit](https://coderabbit.ai?utm_source=oss&utm_medium=github&utm_campaign=KaneNguyen03/poke-life&utm_content=107)! It's free for OSS, and your support helps us grow. If you like it, consider giving us a shout-out.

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
- **Branch**: [KaneNguyen03/harness-race-deadline-check](<https://github.com/KaneNguyen03/poke-life/tree/KaneNguyen03%2Fharness-race-deadline-check>)
- **File**: [.coderabbit.yaml](<https://github.com/KaneNguyen03/poke-life/blob/9dc5142688862eb111f0558c5f431b6d3ef52c4d/.coderabbit.yaml>)
- **Commit**: [9dc5142](<https://github.com/KaneNguyen03/poke-life/commit/9dc5142688862eb111f0558c5f431b6d3ef52c4d>)
- **Layers**: Repository YAML
- **Review profile**: CHILL
- **Plan**: Advanced
- **Run ID**: `78389898-aca7-4f1d-ae05-c3943673072d`

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture> Commits</strong></summary>
<dl>
<dd>
<br>

Reviewing files that changed from the base of the PR and between 913215a4ebe78947a5f3ee6912e77ed81096ef54 and 9dc5142688862eb111f0558c5f431b6d3ef52c4d.

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files selected for processing: 1</strong></summary>
<dl>
<dd>
<br>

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

## Comment 8152191370 at 2026-12-28T13:42:26Z

https://github.com/KaneNguyen03/poke-life/pull/107#issuecomment-8152191370

Verification at `9dc51426`. Every run below ran one at a time under `nice -n 10`, and started at a 1-minute load of 10 or less, or after 6 minutes of waiting. The load given is the one at each run's start. Every run used `save-log.sh` as on `main`, byte for byte, except the wrong changes. Race checks were cut out of `qa.test.sh` as lines 1-16 (with `here`/`repo` from the environment), `save()`, the `logs` line, then from `git init … racing.git` to the `QA_LOGS_RACE_MS` check: 10 checks. The single-check runs take the racing remote, its hook, `racing 1` and line 206: 3 checks.

**Which condition failed on `main`.** Attempt 1 of run 52220082692 printed `got 1 0 1 1`. In order, the values are the message, `after - before >= 4000`, `after - first try < 7000`, and tries `> 2`. The second read 0. The log puts 4.52 s between `03:54:03.056` (the line before `before`) and `03:54:07.580` (the line before `after`). The green re-run, on Azure, took 4.53 s.

**The old check, slowed** (`main`'s line 206):
- Under a stand-in `git` first on `PATH` that waits 0.1 s before each call: 4 of 5 fail, each `1 1 1 0` with 2 tries (load 21.1, 37.9, 55.6, 28.9). The fifth passed with 3 tries (load 20.6). `after - before` was 10.7 to 26.5 s; `after - first try` was 3.4 to 4.8 s.
- `main`'s whole race block under the same stand-in (load 11.8): line 206 `1 1 1 0`, and "the window starts at 0.1 s…" got `0.100 0.200 0.400 0.400 0`, because `racing 1` drew one wait only. 8/10.
- Under the two busy loops (load 25.9): 1 run fitted in the block after the new ones, and it passed with 3 tries.
- 5 of 7 slowed runs failed, each on the try count. None read 0 in the second value: slowing the runner never broke "not sooner".

**The new check.** "Record" is what the stand-in `date` wrote down for `racing 1`.
- 20 quiet runs of the race block: 20 of 20 pass, 10/10 each (load 2.9 to 15.4). In every run, each of the three racing saves stopped at its own reading +4001 ms. `racing 1` made 20 to 28 readings.
- 10 runs slowed by the 0.1 s `git` stand-in (load 24.6, 20.5, 29.3, 17.5, 18.0, 15.7, 18.3, 13.4, 17.1, 14.3): 10 of 10 pass, 71 to 100 s each. Each stopped at +4001, with the reading before at +3714 to +3993, after 20 to 27 tries.
- 10 runs under two busy loops of mine (`nice -n 10`, 13:30:48 to 13:40:23 UTC, the one block, stopped by their pids; load 17.6, 30.4, 25.7, 22.2, 20.9, 20.2, 20.1, 21.8, 20.1, 25.2): 10 of 10 pass, 30 to 97 s each. Each stopped at +4001, with the reading before at +3766 to +3993, after 19 to 29 tries.
- The whole race block under the 0.1 s `git` stand-in (load 16.1): 10/10, neighbours included.

**Wrong changes, one at a time, in a scratch copy of `save-log.sh`** (race block; line 206's values):
- Deadline removed (lines 226-229): `0 1 1 1`. The save dies at its first wait past the deadline, `sleep 0.-01`, which GNU `sleep` also refuses ("invalid time interval"). With the cap on the last wait removed too, so that it never gives up: `0 1 0 1`, ended by the stand-in's 101st reading (333 s at load 14.9).
- Deadline halved: `1 0 1 1`. Doubled: `1 1 0 1`.
- Deadline ignored after the first retry (`&& [ "$attempt" = 2 ]`): `0 1 1 1`. Counted again at each try: `0 1 0 1`, at 100 readings.
- One try only: `1 0 1 0`. Two tries only: `1 0 1 0`.
- Message removed, its count wrong (`$attempt` for `$lost`), its words changed: `0 1 1 1` each.
- Gives up 1 s late (`-le -1000`): `0 1 1 1`.
- Survives: the cap on the last wait removed (stopped at +4039).
- Passes, as it should: `-lt 0` for `-le 0`.

**Time read or waits made another way** (each run bounded by my own `timeout -k 5 600`):
- Time from `$EPOCHREALTIME`: `1 0 0 1`, no readings. The same with one try only: `1 0 0 0`. The same, counted again at each try: `0 0 0 1`, ended when the remote refused its 301st try (300 recorded).
- Waits through `/usr/bin/sleep`: `0 0 1 1`, ended at 100 readings. The same with the deadline removed: `0 0 1 1`.
- Both, never giving up: `0 0 0 1`, ended in 176 s of its 600 s bound. With no readings and real waits, the remote's try limit is the only bound left to end it.

**Nothing else moved.** The PR's `qa-scripts` ([run 52238078977](https://github.com/KaneNguyen03/poke-life/actions/runs/52238078977)) printed 401 lines identical to the green re-run on `main` (attempt 2 of run 52220082692). That is 400/400.

**Three whole runs at this head**, one at a time: 400/400 in 2,746 s (load 22.7), 1,971 s (16.6) and 2,164 s (16.7). Each run's 401 lines match `main`'s CI.

**Guards and lint** (exit codes): `pr-title.mjs` 0, `plan-scope.mjs` 0 ("Route: none needed"), `harness-change.mjs` 0, `guards.test.mjs` 0 (94/94), `no-exists-only-tests.mjs` 0, `gitleaks git` over `origin/main..HEAD` 0, `npm run lint` 0 (load 13.2).

**CI at `9dc51426`**, 25 pass:
- [52238078977](https://github.com/KaneNguyen03/poke-life/actions/runs/52238078977): qa-scripts.
- [52238078996](https://github.com/KaneNguyen03/poke-life/actions/runs/52238078996): pr-title, plan-scope, secret-scan, harness-change, guards-selftest.
- [52238079085](https://github.com/KaneNguyen03/poke-life/actions/runs/52238079085): lint, typecheck, unit, api, build, e2e, audit, migrate-diff.
- [52238079087](https://github.com/KaneNguyen03/poke-life/actions/runs/52238079087): planted-defects, -db, -e2e, -v1, planted-runner-selftest, review-scorer-selftest.
- [52238079024](https://github.com/KaneNguyen03/poke-life/actions/runs/52238079024): deploy-script, image.
- [52238078975](https://github.com/KaneNguyen03/poke-life/actions/runs/52238078975): defect-register. [52238079037](https://github.com/KaneNguyen03/poke-life/actions/runs/52238079037): agent-guard. [52238079043](https://github.com/KaneNguyen03/poke-life/actions/runs/52238079043): docs-links.
- Skipping: publish, CodeRabbit.


## Comment 8152350561 at 2026-12-28T13:48:23Z

https://github.com/KaneNguyen03/poke-life/pull/107#issuecomment-8152350561

@coderabbitai review

