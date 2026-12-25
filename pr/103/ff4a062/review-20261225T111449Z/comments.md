## Comment 8059483858 at 2026-12-25T07:17:37Z

https://github.com/KaneNguyen03/poke-life/pull/103#issuecomment-8059483858

<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- review_stack_entry_start -->

<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/103?scope=masked&amp;cs_source=review_comment"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg" alt="Explain Change →" height="32"></picture></a>

<!-- review_stack_entry_end -->
<!-- recent_review_status_start -->

No actionable comments were generated in the recent review.

<!-- recent_review_status_end -->
<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/103/commits/ff4a06276e9f185965c0f79ebde5571b3363dad4/runs/26687785-bebb-4faa-a455-d01019b922ab/overview?scope=masked&amp;cs_focus=merge-risk"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/risk-link-v1/1-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/risk-link-v1/1.svg" width="300" alt="Minimal merge risk · Level 1 of 5 · Why this level? Open details in Change Stack"></picture></a>

<!-- final_review_risk_start -->
<!-- final_review_risk_label
**Merge Risk:** **⚪ Minimal** · up to `ff4a0`
-->
<!-- final_review_risk_coverage:{"sourceCommitId":"ff4a06276e9f185965c0f79ebde5571b3363dad4","coveredCommitId":"ff4a06276e9f185965c0f79ebde5571b3363dad4","kind":"reviewed"} -->

This adds targeted deployment regression cases and supporting documentation without changing production deployment behaviour. No actionable merge-blocking risk is established.

<!-- final_review_risk_target https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/103/commits/ff4a06276e9f185965c0f79ebde5571b3363dad4/runs/26687785-bebb-4faa-a455-d01019b922ab/overview?scope=masked&cs_focus=merge-risk -->
<!-- final_review_risk_end -->
<details>
<summary><strong>Architecture risk:</strong> <strong><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/risk-low-16.svg" width="16" height="16" align="absmiddle" alt=""></picture> Low</strong> · up to <code>ff4a0</code></summary>
<dl>
<dd>
<br>

<!-- architecture_review_start -->
<!-- architecture_review_label
### Architecture Summary

**Architecture risk:** **🔵 Low** · up to `ff4a0`
-->

The planted-defect suite now supplies the existing runner with deployment and Compose defect scenarios and their targeted checks, expanding what it can evaluate without changing production deployment behaviour.

Each new case supplies the planted-defect runner with a targeted check command and expected failure pattern, allowing it to judge the patched scenario by matching that check’s output.

**Changed areas:** `evals`

<details>
<summary><strong>Review details</strong></summary>
<dl>
<dd>
<br>

**Systems and components**
- _observed_ — 15 changed files mapped to evals.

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
  * Added deployment test cases covering network configuration, concurrent runs, credential validation, and interruption handling during deployment and restoration.
* **Documentation**
  * Clarified how tier-specific results appear in the job summary, how test cases can detect failures, and a limitation in one language-setting case.
  * Updated the case index with the newly documented scenarios.

<!-- end of auto-generated comment: release notes by coderabbit.ai -->
The change adds seven planted cases for reported defects in deployment signal handling, concurrent-run locking, API-key detection and Compose IPAM settings. Each case specifies a targeted test and failure-pattern check. The README documents the case requirements, runner output and case limitations.

**Changes: Planted deployment and Compose defect cases**

|Layer / File(s)|Summary|
|:---|:---|
|**Signal handling cases and planted-case guidance** <br> `evals/planted/README.md`, `evals/planted/cases/p88-deploy-restore-second-signal/*`, `p88-deploy-signal-status/*`, `p88-deploy-traps-after-migration/*`, `p88-deploy-signal-after-ready/*`|The README explains runner results, deploy-script case requirements and a limitation of the `p100` case. Four cases specify targeted tests for signal handling during restoration, migration and startup.|
|**Deployment guard cases** <br> `evals/planted/cases/p88-deploy-no-lock/*`, `p88-deploy-padded-key/*`|Two cases specify targeted tests for concurrent deployment runs and detection of a space-padded API key.|
|**Compose IP range case** <br> `evals/planted/cases/p88-compose-no-ip-range/*`|The case specifies a targeted test for the removed Compose IP range setting.|

<!-- change_assessment_start -->
**Estimated code review effort:** 2 (Simple) | ~12 minutes

<!-- change_assessment_commit:"ff4a06276e9f185965c0f79ebde5571b3363dad4" -->
<!-- change_assessment_priority:{"version":1,"urgency":"p2","manual":false} -->
**Change:** Other
<!-- change_assessment_end -->

<!-- This is an auto-generated comment: fix attribution related PRs by coderabbit.ai -->

**Possibly related PRs**

- [KaneNguyen03/poke-life#99](https://github.com/KaneNguyen03/poke-life/pull/99): The new deploy-script cases each guard one named test in infra/test/deploy.test.mjs that `#99` added to kill the mutants of the `#88` findings; this PR relies on those tests existing under those names.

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
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Title check | The title names the change accurately. The PR adds seven planted test cases for deploy-script findings from `#88`, and each case runs a named test from infra/test/deploy.test.mjs. The title says "plante… |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Description check | The description explains the motivation (`#99` closed seven review findings and named their mutants as planted cases), lists the seven new cases and the README changes, states the scope (14 case files a… |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Linked Issues check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Out of Scope Changes check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Technical Debt Is Declared | Summary: the change adds debt-like items. The pull request body names each one with its location, so the check passes. Scope checked (base 0a62b9f0 to head ff4a0627): 14 added files under evals/plante… |

<details>
<summary><strong>Full details: Title check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The title names the change accurately. The PR adds seven planted test cases for deploy-script findings from `#88`, and each case runs a named test from infra/test/deploy.test.mjs. The title says "planted cases for seven breaks the reviews of the deploy script made", which matches the changeset. Its wording is slightly awkward, and it does not name the README change or the p100 row, but those are secondary.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Description check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The description explains the motivation (`#99` closed seven review findings and named their mutants as planted cases), lists the seven new cases and the README changes, states the scope (14 case files and the README, with no test, product, runner or workflow changes), and gives tradeoffs, CI blast radius and verification results. It is directly related to the changeset.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Technical Debt Is Declared</strong></summary>
<dl>
<dd>
<br>

**Explanation**

Summary: the change adds debt-like items. The pull request body names each one with its location, so the check passes. Scope checked (base 0a62b9f0 to head ff4a0627): 14 added files under evals/planted/cases/p88-*/ (case.json and defect.patch), plus a modified evals/planted/README.md. No test, product file, runner, guard or workflow changes. No test is skipped, removed or weakened. No check is removed. A scan of the added lines found no TODO, FIXME or skip markers. Items that could count as debt, and how the body names them: 1. The README documents a limit of p100-lang-set-after-first-paint. The case can read SURVIVED after certain sync-lane or layout-effect changes. The body names this under "tier e2e names p100's limit in the words of `#100`'s review N1", and it points to the README. 2. Known limits of the checks. These are one test per case, `catches` naming the test and not its assertion, and S6 also failing its SIGTERM twin. The body's Tradeoffs section names all three. 3. Timer-based signal tests. The body names this in Tradeoffs, with its 20-of-20 run evidence. 4. Runtime cost of 8.7 s on each pull request, and the coupling that a rename or a change to the deploy files turns a case red. The body names both in Blast Radius. 5. Environment needs (bash, git, setsid, flock, script, Docker Compose config). The body names these in its "Blast Radius" section. 6. The defect.patch files hold deliberate mutants. They are fixtures and are never applied to product code. The body names them as the seven planted cases and gives their paths in Scope. One limit appears only in the objectives, not the body: runs above load 10 were not verified. This concerns the evidence for the author's verification. It is not code or check debt that a later change must pay for, so I did not count it against the check. No undeclared debt was found.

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

- [ ] <!-- {"checkboxId": "6ba7b810-9dad-11d1-80b4-00c04fd430c8", "radioGroupId": "utg-output-choice-group-8059796926"} --> Commit to this branch
- [ ] <!-- {"checkboxId": "f47ac10b-58cc-4372-a567-0e02b2c3d479", "radioGroupId": "utg-output-choice-group-8059796926"} --> Create a new PR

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



Thanks for using [CodeRabbit](https://coderabbit.ai?utm_source=oss&utm_medium=github&utm_campaign=KaneNguyen03/poke-life&utm_content=103)! It's free for OSS, and your support helps us grow. If you like it, consider giving us a shout-out.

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
- **Branch**: [KaneNguyen03/harness-planted-deploy](<https://github.com/KaneNguyen03/poke-life/tree/KaneNguyen03%2Fharness-planted-deploy>)
- **File**: [.coderabbit.yaml](<https://github.com/KaneNguyen03/poke-life/blob/ff4a06276e9f185965c0f79ebde5571b3363dad4/.coderabbit.yaml>)
- **Commit**: [ff4a062](<https://github.com/KaneNguyen03/poke-life/commit/ff4a06276e9f185965c0f79ebde5571b3363dad4>)
- **Layers**: Repository YAML
- **Review profile**: CHILL
- **Plan**: Advanced
- **Run ID**: `26687785-bebb-4faa-a455-d01019b922ab`

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture> Commits</strong></summary>
<dl>
<dd>
<br>

Reviewing files that changed from the base of the PR and between 0a62b9f024b6625a230645db89b32db6e3fecb0d and ff4a06276e9f185965c0f79ebde5571b3363dad4.

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files selected for processing: 15</strong></summary>
<dl>
<dd>
<br>

* `evals/planted/README.md`
* `evals/planted/cases/p88-compose-no-ip-range/case.json`
* `evals/planted/cases/p88-compose-no-ip-range/defect.patch`
* `evals/planted/cases/p88-deploy-no-lock/case.json`
* `evals/planted/cases/p88-deploy-no-lock/defect.patch`
* `evals/planted/cases/p88-deploy-padded-key/case.json`
* `evals/planted/cases/p88-deploy-padded-key/defect.patch`
* `evals/planted/cases/p88-deploy-restore-second-signal/case.json`
* `evals/planted/cases/p88-deploy-restore-second-signal/defect.patch`
* `evals/planted/cases/p88-deploy-signal-after-ready/case.json`
* `evals/planted/cases/p88-deploy-signal-after-ready/defect.patch`
* `evals/planted/cases/p88-deploy-signal-status/case.json`
* `evals/planted/cases/p88-deploy-signal-status/defect.patch`
* `evals/planted/cases/p88-deploy-traps-after-migration/case.json`
* `evals/planted/cases/p88-deploy-traps-after-migration/defect.patch`

</dd>
</dl>
</details>

**Included review availability:** This review used your included allowance. Your plan provides up to 1 included review per hour; 0 remain after this review.

</dd>
</dl>
</details>
</h6>

<!-- recent_review_end -->

## Comment 8059722623 at 2026-12-25T07:28:39Z

https://github.com/KaneNguyen03/poke-life/pull/103#issuecomment-8059722623

### Verification of `f97af919`

Logs: [qa-logs `pr/103/f97af91/build-20261225T071807Z`](https://github.com/KaneNguyen03/poke-life/tree/b274cd9b9eba4fbcc0ae029a00679ba036680e4d/pr/103/f97af91/build-20261225T071807Z) (`add-case/`, `whole-file/`, `loops/runs.tsv`, `tier-pr/`, `checks/`, `apply-stat.txt`). Paths are masked.

**Can the runner hold them as it is? Yes.** A case whose `check.command` is `node --test … --test-name-pattern="<test>" infra/test/deploy.test.mjs` is tier `pr` (no `tier` field) and runs in the required `planted-defects` job; `check.job` is `deploy-script`, the job of `release.yml` that runs `infra/test/`. Nothing in the runner, `run.test.mjs` or the guards reads `check.job` beyond printing it. The tests need no `npm ci`: bash, git, `setsid`, `flock` (the lock test's holder) and `script` (the hang-up test, not used by these cases), and the Docker CLI with Compose for `compose config` through `scripts/docker.sh` (N21's and N9's tests, and N4's once the lock is gone). `ubuntu-latest` has all of them: `planted-defects` judged the seven `CAUGHT` on this head, with clean baselines.

**The cases.** `CAUGHT` lines are `add-case.mjs`'s own run on this machine. Loads are the 1-minute load at the start of each run.

| Case | Break | Review, finding | Test in `catches` | 20 with the patch | 20 without |
| --- | --- | --- | --- | --- | --- |
| `p88-deploy-restore-second-signal` | the restore's `compose` loses `setsid --wait` (in the terminal's process group) | [r2](https://github.com/KaneNguyen03/poke-life/pull/88#pullrequestreview-6487336208) S6 | finishes the restore when a second SIGINT reaches its process group during it | 20 failed, `130 !== 1` (load 2.40 to 5.98) | 20 passed (2.40 to 5.98) |
| `p88-deploy-signal-status` | the wait's `case $status in 129 \| 130 \| 143)` removed | r2 N12 | says a single SIGINT interrupted it …, also when it started with SIGINT ignored, as a background job of a script does | 20 failed (2.21 to 5.99) | 20 passed (2.21 to 5.99) |
| `p88-deploy-traps-after-migration` | the three traps moved after the migration | r2 N16 (T7) | restores the previous tag, and says so, on SIGTERM during the migration | 20 failed, `null !== 1` (2.21 to 5.99) | 20 passed (2.21 to 5.99) |
| `p88-deploy-signal-after-ready` | `trap '' HUP INT TERM` after readiness removed | r2 N16 (T5) | neither restores nor stops the tunnel start on a signal that lands after readiness | 20 failed, `1 !== 0` (2.21 to 5.96) | 20 passed (2.21 to 5.96) |
| `p88-deploy-no-lock` | `exec 9<"$infra"` and the `flock -n 9` line removed | [r1](https://github.com/KaneNguyen03/poke-life/pull/88#pullrequestreview-6484480026) N4 | refuses to start, and touches nothing, while another infra/deploy.sh runs in the same checkout | 20 failed, `0 !== 1` (2.40 to 6.00) | 20 passed (2.40 to 6.00) |
| `p88-deploy-padded-key` | only the raw value is searched, not the trimmed one | [r3](https://github.com/KaneNguyen03/poke-life/pull/88#pullrequestreview-6488111421) N21 | refuses ANTHROPIC_API_KEY set to a published value padded with spaces inside quotes, which the API trims | 20 failed, `0 !== 1` (2.40 to 6.00) | 20 passed (2.40 to 5.98) |
| `p88-compose-no-ip-range` | `ip_range: 10.88.0.128/25` removed | r1 N9 | gives other containers addresses from 10.88.0.128/25 only, so none can take 10.88.0.10, and keeps the gateway at 10.88.0.1 | 20 failed (2.40 to 5.98) | 20 passed (2.40 to 5.98) |

Each "failed" is the named test failing and `catches` matching (`loops/runs.tsv`: verdict `FAILED_NAMED`); none passed and none failed otherwise, so no rerun was due. Of each 20, runs 11 to 20 had two spin loops of mine on both cores (`nice -n 10`, as the tests), resumed one second before each run and paused while the load gate waited; their start loads were 5.20 to 6.00. Every run started at a load of 6 or less: the gate never reached its 4 minutes. No run started at a load above 10.

**The whole file with each patch** (`whole-file/`, 42 tests): each patch fails its named test and no other, but S6's, which also fails `finishes the restore when a second SIGTERM …` (`143 !== 1`), the same break by the other signal. The SIGINT one is named: S6 starts with "a second Ctrl-C", and the SIGTERM one also fails without S6's break when `restore_previous` loses its `trap ''` (#99's A2).

**Each patch is its break alone** (`git apply --stat`): restore-second-signal `infra/deploy.sh | 2 +-`; signal-status `3 ---`; traps-after-migration `8 ++++----` (three lines moved, a blank line each side); signal-after-ready `1 -`; no-lock `3 ---` (the two lock lines and the blank after them); padded-key `2 +-`; no-ip-range `infra/compose.prod.yml | 1 -`.

**The tier.** Here (2 cores, shared, every run `nice -n 10`): `main` 75/75 `CAUGHT`, 2074 s; this head 82/82, 2242 s, with `--timeout 600`. A first run of this head with the default 240 s was stopped by me after two baselines, `npm test -w @poke-life/api` and `npm run lint -w @poke-life/web`, ran past 240 s under other sessions' load (`tier-pr/after-aborted-lines.txt`); neither is a deploy check. The seven add 12.2 s of checks here. On CI: `planted-defects` on this head 82/82, runner 519 s, job 548 s ([run](https://github.com/KaneNguyen03/poke-life/actions/runs/51746106816/job/159968033379)); the seven's baselines and checks 8.7 s (2.7 s the most, S6's baseline). Recent runs on `main`'s 75: runner 420 to 666 s, job 439 to 697 s, so the seven are inside that spread.

**Checks**, exit 0 each: `node evals/planted/run.test.mjs` 41/41 (71 s here); `node scripts/guards/guards.test.mjs` 94/94; `plan-scope.mjs --title … --body-file …` "Route: none needed (no product path changed)"; `pr-title.mjs`; `doc-links.test.mjs` 15/15 and `doc-links.mjs --list`; `npm run lint`; `prettier --check` of the README and the case files.

**The README.** No number is left that a fix-route pull request can make untrue: the heading's four counts and the commands' `(75 cases)`, `(19 cases)`, `(5 cases)` and `(under a minute)` are gone (71 s here). The numbers left are held by code or a workflow (240 s, 180 s, 30 s, 30 minutes, the fix route's 10 files, four tiers) or are history (#13's five mutations, the 27 first cases and their replay, #65's ten folders).

**CI on `f97af919`:** 25 pass: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-e2e`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`. Skipped: `CodeRabbit`, `publish`. `planted-defects-db` and `planted-defects-e2e` passed by their scope steps (`db-scope: skipped: only documentation and evals/planted/ outside the db-tier cases changed`; `e2e-scope: skipped, no build`). `planted-defects` judged with `main` at `0a62b9f0` (#101 merged after this branch was made; it changes no file the cases patch or run, and the branch merges cleanly).

**Not verified:** a run started at a load above 10 (the gate kept every start at 6 or less); CI runs other than this one.


## Comment 8059796926 at 2026-12-25T07:32:05Z

https://github.com/KaneNguyen03/poke-life/pull/103#issuecomment-8059796926

@coderabbitai review

