## Comment 7871255418 at 2026-12-19T17:12:57Z

https://github.com/KaneNguyen03/poke-life/pull/74#issuecomment-7871255418

<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- review_stack_entry_start -->

<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/74?scope=masked&amp;cs_source=review_comment"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg" alt="Explain Change →" height="32"></picture></a>

<!-- review_stack_entry_end -->
<!-- recent_review_status_start -->

No actionable comments were generated in the recent review.

<!-- recent_review_status_end -->
<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/74/commits/5ef069d05b97243fc94e36461afec8f03f16bd83/runs/066c30ab-4d08-443b-9fa4-14ae0516449f/overview?scope=masked&amp;cs_focus=merge-risk"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/score-link-v1/5-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/score-link-v1/5.svg" width="300" alt="Review score 5/5 · Minimal merge risk · Why this score? Open details in Change Stack"></picture></a>

<!-- final_review_risk_start -->
<!-- final_review_risk_label
**Merge Risk:** **⚪ Minimal** · up to `5ef06`
-->
<!-- final_review_risk_coverage:{"sourceCommitId":"5ef069d05b97243fc94e36461afec8f03f16bd83","coveredCommitId":"5ef069d05b97243fc94e36461afec8f03f16bd83","kind":"reviewed"} -->

The change clarifies planted-case ownership and refreshes Git index metadata before local harness runs. A targeted regression test covers the stale-timestamp case, and no concrete merge-blocking risk is established.

<!-- final_review_risk_target https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/74/commits/5ef069d05b97243fc94e36461afec8f03f16bd83/runs/066c30ab-4d08-443b-9fa4-14ae0516449f/overview?scope=masked&cs_focus=merge-risk -->
<!-- final_review_risk_end -->
<details>
<summary><strong>Security architecture risk:</strong> <strong><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/risk-unassessed-16.svg" width="16" height="16" align="absmiddle" alt=""></picture> Minimal</strong> · up to <code>5ef06</code> · Partial coverage</summary>
<dl>
<dd>
<br>

<!-- architecture_review_start -->
<!-- architecture_review_label
### Security Architecture Review

**Security architecture risk:** **⚪ Minimal** · up to `5ef06`
-->

<!-- architecture_review_partial_coverage -->

This rating uses incomplete evidence for blast radius, architecture impact, and source inspection.

<details>
<summary><strong>Security review details</strong></summary>
<dl>
<dd>
<br>

The runner now refreshes Git’s cached file metadata before taking its snapshot. This does not stage changes or rewrite working files. It addresses a run that could stop when only a tracked file’s timestamps had changed; it does not resolve merge conflicts or make a checkout with an unmerged index runnable. Plan PRs adding one of the listed module folders should include its lint case in the same PR, as the existing checks already expect.

**Trust Boundaries and Controls**
- _observed_ — The refresh invokes Git with fixed arguments in the caller’s checkout under the runner’s existing permissions. The evaluation still runs in the detached worktree created from the selected revision.

**Public contracts**
- _observed_ — The guidance now tells the listed plan PRs to deliver each new module folder with its lint case. Both files for each listed case already appear in the plan-scope configuration. The existing self-test checks that each folder has a matching case; the planted runner executes a new case using its own definition.

**Resilience and Maintainability Implications**
- _observed_ — A failed refresh does not by itself stop a run or authorise a fallback to `HEAD`. The stash operation still determines whether snapshot preparation can continue. If it throws, worktree setup cleans up and propagates the error, as before. The index owner must still resolve any unmerged entries before retrying. A completed metadata refresh is not rolled back by worktree cleanup, and the refresh does not reserve the index against concurrent edits through snapshot creation.

**Rollout and rollback**
- _observed_ — The self-test runs the checkout’s copy, including the new regression test. The planted evaluation jobs still prefer an eligible base runner when one is available, so a job using an older base runner keeps the old snapshot behaviour. There is no case or report format change to migrate when adopting or reverting the refresh.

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
  * Planted checks now handle timestamp-only file changes consistently, avoiding incorrect results and confirming the working tree remains clean.
  * Case submission feedback now more clearly indicates where a case should be added.

* **Documentation**
  * Clarified which types of changes should include planted cases, how module-folder lint cases are handled, and when a case is considered stale.

<!-- end of auto-generated comment: release notes by coderabbit.ai -->
The planted runner now attempts to refresh the Git index when no revision is specified. The CLI messages and documentation clarify case provenance and which pull requests add planted cases.

**Changes: Planted case workflow**

|Layer / File(s)|Summary|
|:---|:---|
|**Document case provenance and placement** <br> `evals/planted/add-case.mjs`, `evals/planted/README.md`, `scripts/guards/README.md`|The CLI messages and documentation describe when a review can be the source of a case, where to add cases, and which plan pull requests must include module-folder lint cases.|
|**Refresh the index before creating a run** <br> `evals/planted/lib.mjs`, `evals/planted/run.test.mjs`|`makeRun` attempts to refresh the Git index when no revision is specified. A regression test checks that a tracked file with changed timestamps and unchanged contents is caught, exits successfully, and leaves the working tree clean.|

<!-- change_assessment_start -->
**Estimated code review effort:** 2 (Simple) | ~10 minutes

<!-- change_assessment_commit:"5ef069d05b97243fc94e36461afec8f03f16bd83" -->
<!-- change_assessment_priority:{"version":1,"urgency":"p2","manual":false} -->
**Change:** Bug fix
<!-- change_assessment_end -->

<!-- This is an auto-generated comment: fix attribution related PRs by coderabbit.ai -->

**Possibly related PRs**

- [KaneNguyen03/poke-life#72](https://github.com/KaneNguyen03/poke-life/pull/72): The S1 and N3 doc changes describe the module-folder lint-case contract `#72` added and name `#72` S1 as the source of the p72-\* cases; this PR changes that documented contract.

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
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Title check | The title names two changes: the index refresh before the runner's stash, and the PR-attribution rule for planted cases. Both match the changeset (lib.mjs refresh, README and add-case.mjs wording). It… |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Description check | The description states that the PR responds to a review of `#73`. It lists the three fixes (S1, N1, N3), which match the summary of changes in the four planted files and the scripts/guards README. It al… |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Linked Issues check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Out of Scope Changes check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Technical Debt Is Declared | The change adds no debt in the listed categories that the pull request body fails to name. Checks run: - Changed files (five): `evals/planted/README.md`, `evals/planted/add-case.mjs`, `evals/planted/l… |

<details>
<summary><strong>Full details: Title check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The title names two changes: the index refresh before the runner's stash, and the PR-attribution rule for planted cases. Both match the changeset (lib.mjs refresh, README and add-case.mjs wording). It is a long, two-part title, but it is related to the main changes and is not vague.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Description check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The description states that the PR responds to a review of `#73`. It lists the three fixes (S1, N1, N3), which match the summary of changes in the four planted files and the scripts/guards README. It also gives the scope, tradeoffs, and verification, so it is clearly related to the changeset.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Technical Debt Is Declared</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The change adds no debt in the listed categories that the pull request body fails to name. Checks run: - Changed files (five): `evals/planted/README.md`, `evals/planted/add-case.mjs`, `evals/planted/lib.mjs`, `evals/planted/run.test.mjs`, `scripts/guards/README.md`. No product path changes. - Added lines contain no TODO, FIXME, skip, `xit`, `only` or workaround markers. The only keyword hit was `utimesSync`, which is an import used by the new test. - Removed lines are documentation text and two `console` messages in `add-case.mjs`. No test, check or guard was deleted or weakened. The only test change is an addition (`#73 N1`). - `makeRun` in `lib.mjs` (line 294) adds `tryGit(root, 'update-index', '-q', '--refresh')`, skipped when `at` is set, with errors ignored. This is the one shortcut with a known limit. The PR body's Tradeoffs section names both the skip with `--rev` and the ignored failure (unmerged index), and names `makeRun` in `evals/planted/lib.mjs`. So it is declared. - The change does not touch `docs/v2-design.md` or any design rule, so no v2 difference is introduced. Borderline point: the objectives say CI's git behaviour for `stash create` was not verified, and the new test passes on CI either way. The PR body does not state this limit explicitly. It is a verification gap, not a shortcut or weakened check in the code, so I do not count it as debt under the listed categories. The rule referenced in `docs/architecture.md` ("Technical-debt register", lines 284–290) and the CodeRabbit instruction in `.coderabbit.yaml` (lines 55–59) both use the same test: debt added by the change must be named in the body with its location.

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

- [ ] <!-- {"checkboxId": "6ba7b810-9dad-11d1-80b4-00c04fd430c8", "radioGroupId": "utg-output-choice-group-7871363168"} --> Commit to this branch
- [ ] <!-- {"checkboxId": "f47ac10b-58cc-4372-a567-0e02b2c3d479", "radioGroupId": "utg-output-choice-group-7871363168"} --> Create a new PR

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
- **Branch**: [KaneNguyen03/harness-planted-authoring](<https://github.com/KaneNguyen03/poke-life/tree/KaneNguyen03%2Fharness-planted-authoring>)
- **File**: [.coderabbit.yaml](<https://github.com/KaneNguyen03/poke-life/blob/5ef069d05b97243fc94e36461afec8f03f16bd83/.coderabbit.yaml>)
- **Commit**: [5ef069d](<https://github.com/KaneNguyen03/poke-life/commit/5ef069d05b97243fc94e36461afec8f03f16bd83>)
- **Layers**: Repository YAML
- **Review profile**: CHILL
- **Plan**: Advanced
- **Run ID**: `066c30ab-4d08-443b-9fa4-14ae0516449f`

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture> Commits</strong></summary>
<dl>
<dd>
<br>

Reviewing files that changed from the base of the PR and between 905cfc5f061527271e5f88e17a257bb3b2a5b44b and 5ef069d05b97243fc94e36461afec8f03f16bd83.

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files selected for processing: 5</strong></summary>
<dl>
<dd>
<br>

* `evals/planted/README.md`
* `evals/planted/add-case.mjs`
* `evals/planted/lib.mjs`
* `evals/planted/run.test.mjs`
* `scripts/guards/README.md`

</dd>
</dl>
</details>

**Included review availability:** This review used your included allowance. Your plan provides up to 1 included review per hour; 0 remain after this review.

</dd>
</dl>
</details>
</h6>

<!-- recent_review_end -->

## Comment 7871347338 at 2026-12-19T17:19:02Z

https://github.com/KaneNguyen03/poke-life/pull/74#issuecomment-7871347338

Verification of head `5ef069d05b97243fc94e36461afec8f03f16bd83`, by the author's agent.

**CI: 22 of 22 jobs pass.** CodeRabbit was skipped.

| Workflow run | Jobs |
| --- | --- |
| [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/50515780154) | `api`, `audit`, `build`, `e2e`, `lint`, `migrate-diff`, `typecheck`, `unit`: pass |
| [planted-defects](https://github.com/KaneNguyen03/poke-life/actions/runs/50515780192) | `planted-defects` (57/57 caught), `planted-defects-db`, `planted-defects-v1`, `planted-runner-selftest` (30/30, `#73 N1` included), `review-scorer-selftest`: pass |
| [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/50515780168) | `guards-selftest`, `harness-change`, `plan-scope`, `pr-title`, `secret-scan`: pass |
| [docs](https://github.com/KaneNguyen03/poke-life/actions/runs/50515780161) | `docs-links`: pass |
| [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/50515780178) | `defect-register`: pass |
| [agent-guard](https://github.com/KaneNguyen03/poke-life/actions/runs/50515780194) | `agent-guard`: pass |
| [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/50515780200) | `qa-scripts`: pass |

**N1, red then green, in a scratch clone with git 2.43.0.** I made `p13-fee-25000`'s defect and recorded it with `add-case.mjs` as a new case of `npm test -w @poke-life/domain`.

| Where | Run | Result |
| --- | --- | --- |
| `main` (905cfc5) | by hand: case files written, `git apply -R`, `git update-index -q --refresh`, `run.mjs --only` | `CAUGHT`, exit 0 |
| `main` | `add-case.mjs`, 3 runs | 3 of 3: `Command failed: git stash create`, then "was not caught as described", exit 1 |
| `5ef069d` | `add-case.mjs`, 3 runs | 3 of 3: `CAUGHT`, `saved p73-n1-green-<n>`, exit 0 |
| `main`'s `lib.mjs` with the new test | `node evals/planted/run.test.mjs` | 29/30, `FAIL #73 N1`, exit 1 |
| `5ef069d` | `node evals/planted/run.test.mjs` | 30/30, exit 0 |

**Local runs at `5ef069d`, each exit 0:** `npm run lint`; guards self-test 90/90; doc links (38 files, 224 links); module table (15 rows). With the base's copies: the title guard, the scope guard (`Route: none needed (no product path changed).`) and `harness-change` (5 files). Prettier on the changed files. Size: 5 files, +29 −9.

Logs: [qa-logs `pr/74/5ef069d/build-20261219T171753Z`](https://github.com/KaneNguyen03/poke-life/tree/7f178e84315901b0af0bcd495d1842986cb13905/pr/74/5ef069d/build-20261219T171753Z). Its `README.md` indexes them, and `n1-driver.sh` is the script that ran the N1 steps.

**Not verified:** whether CI's git has the same `stash create` behaviour. On CI the new test passes either way, because CI never runs `add-case.mjs`.


## Comment 7871363168 at 2026-12-19T17:20:06Z

https://github.com/KaneNguyen03/poke-life/pull/74#issuecomment-7871363168

@coderabbitai review

