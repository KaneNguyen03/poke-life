## Comment 8075142785 at 2026-12-25T19:57:41Z

https://github.com/KaneNguyen03/poke-life/pull/104#issuecomment-8075142785

<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- review_stack_entry_start -->

<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/104?scope=masked&amp;cs_source=review_comment"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg" alt="Explain Change →" height="32"></picture></a>

<!-- review_stack_entry_end -->
<!-- recent_review_status_start -->

No actionable comments were generated in the recent review.

<!-- recent_review_status_end -->
<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/104/commits/ad8f6fd4188dea1e8c15e25537aeb2000d922335/runs/1197577f-d06d-4c3a-bef3-2c6e4b5ef733/overview?scope=masked&amp;cs_focus=merge-risk"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/risk-link-v1/1-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/risk-link-v1/1.svg" width="300" alt="Minimal merge risk · Level 1 of 5 · Why this level? Open details in Change Stack"></picture></a>

<!-- final_review_risk_start -->
<!-- final_review_risk_label
**Merge Risk:** **⚪ Minimal** · up to `ad8f6`
-->
<!-- final_review_risk_coverage:{"sourceCommitId":"ad8f6fd4188dea1e8c15e25537aeb2000d922335","coveredCommitId":"ad8f6fd4188dea1e8c15e25537aeb2000d922335","kind":"reviewed"} -->

This change adds regression-check fixtures and guidance without changing production behaviour. No concrete issue remains that should block merging after normal checks.

<!-- final_review_risk_target https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/104/commits/ad8f6fd4188dea1e8c15e25537aeb2000d922335/runs/1197577f-d06d-4c3a-bef3-2c6e4b5ef733/overview?scope=masked&cs_focus=merge-risk -->
<!-- final_review_risk_end -->
<details>
<summary><strong>Architecture risk:</strong> <strong><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/risk-low-16.svg" width="16" height="16" align="absmiddle" alt=""></picture> Low</strong> · up to <code>ad8f6</code></summary>
<dl>
<dd>
<br>

<!-- architecture_review_start -->
<!-- architecture_review_label
### Architecture Summary

**Architecture risk:** **🔵 Low** · up to `ad8f6`
-->

The planted-defect catalogue now tests additional operational and reporting regressions without changing production behaviour or the runner’s case-record contract.

**Changed areas:** `evals`

<details>
<summary><strong>Review details</strong></summary>
<dl>
<dd>
<br>

**Systems and components**
- _observed_ — 31 changed files mapped to evals.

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

* **Documentation**
  * Expanded guidance for running planted deploy, restore, backup and nightly-job evaluations, including test selection, runner requirements and timing limits.
  * Updated the case list to include additional review findings.

* **Tests**
  * Added evaluation cases covering deployment, database readiness, backup and restore safeguards, job failure reporting, and Sentry redirect handling.
  * Each case includes a targeted test command and expected failure pattern.

<!-- end of auto-generated comment: release notes by coderabbit.ai -->
The change adds 15 planted evaluation cases for deploy, restore, backup, nightly-job and Sentry-report findings. It also updates the planted-case README with test guidance, runner requirements, timing limits and case catalogue entries.

**Changes: Planted evaluation cases**

|Layer / File(s)|Summary|
|:---|:---|
|**Deploy case coverage** <br> `evals/planted/README.md`, `evals/planted/cases/p88-*`, `evals/planted/cases/p99-*`|Adds seven deploy-related case records and defect patches. The README expands test guidance and lists the cases.|
|**Restore case coverage** <br> `evals/planted/cases/p91-restore-*`|Adds three cases and defect patches for open sessions, an existing incoming database, and signal handling during reporting.|
|**Backup case coverage** <br> `evals/planted/cases/p91-backup-*`|Adds two cases and defect patches for database readiness and impossible dates in backup filenames.|
|**Nightly-job case coverage** <br> `evals/planted/cases/p91-job-*`|Adds two cases and defect patches for database readiness and failure reporting in nightly jobs.|
|**Sentry redirect case** <br> `evals/planted/cases/p91-sentry-follows-redirect`|Adds a case record and defect patch for redirect handling in Sentry report requests.|

<!-- change_assessment_start -->
**Estimated code review effort:** 3 (Moderate) | ~25 minutes

<!-- change_assessment_commit:"ad8f6fd4188dea1e8c15e25537aeb2000d922335" -->
<!-- change_assessment_priority:{"version":1,"urgency":"p3","manual":false} -->
**Change:** Other
<!-- change_assessment_end -->

<!-- This is an auto-generated comment: fix attribution related PRs by coderabbit.ai -->

**Possibly related PRs**

- [KaneNguyen03/poke-life#101](https://github.com/KaneNguyen03/poke-life/pull/101): The eight cases named as planted cases in `#101`'s tradeoffs (restore, backup, nightly job and Sentry redirect mutants) are added here as case folders.
- [KaneNguyen03/poke-life#103](https://github.com/KaneNguyen03/poke-life/pull/103): Adds the seven deploy mutants of `#99` that `#103` deferred, extending `#103`'s deploy-script case recipe and its README rows.
- [KaneNguyen03/poke-life#99](https://github.com/KaneNguyen03/poke-life/pull/99): The seven deploy cases are mutants of the deploy-script changes made in `#99`; the cases check that `#99`'s guarded behaviour stays in place.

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
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Title check | The title names the main change: adding planted defect evaluation cases (test(evals)) for the breaks named in `#101` and the mutants of `#99` left out by `#103`. The changeset adds 15 planted case folders u… |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Description check | The description explains the motivation (`#101` named eight mutants and `#103` left out seven mutants of `#99`), lists the 15 new cases and their test commands, the README changes, the scope (evals/planted/… |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Linked Issues check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Out of Scope Changes check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Technical Debt Is Declared | The check passes. The pull request body names each debt item that this change adds, with its location. Scope checked: the diff adds 15 folders under `evals/planted/cases/` (case.json and defect.patch … |

<details>
<summary><strong>Full details: Title check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The title names the main change: adding planted defect evaluation cases (test(evals)) for the breaks named in `#101` and the mutants of `#99` left out by `#103`. The changeset adds 15 planted case folders under evals/planted/cases and updates the planted README, which matches the title. The title is long (98 characters) and uses the issue-reference shorthand, but it stays specific.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Description check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The description explains the motivation (`#101` named eight mutants and `#103` left out seven mutants of `#99`), lists the 15 new cases and their test commands, the README changes, the scope (evals/planted/cases and README only), the tradeoffs for the no-wait cases and twin-line patches, and the verification approach. All of this matches the changeset.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Technical Debt Is Declared</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The check passes. The pull request body names each debt item that this change adds, with its location. Scope checked: the diff adds 15 folders under `evals/planted/cases/` (case.json and defect.patch each) and edits `evals/planted/README.md`. No product, runner, workflow or test file changes. Items considered: - **TODO, FIXME, skip, `.only`, disabled lint or type checks:** none found in the added lines. - **Removed or weakened tests or checks:** none. The README edit adds rows and limits. It removes no test or check. - **Planted defect patches:** the `defect.patch` files break code on purpose, but they are fixtures applied to a scratch copy by the runner. They are not applied to the product code, so they are not debt this change leaves for a later change to pay. - **Known limits of the new cases, all named in the body:** - The two no-wait cases name the "tries the database 36 times" test. The body's Tradeoffs says the other test is caught only by its `&gt;= 5 s` assertion, which a slow run could pass. - Three patches target lines with twins in the same file (`deploy.sh:54`/`:89`, `restore.sh:94`/`:138`, `poke-life-job.sh:42`/`:46`). The body's Tradeoffs names these locations and the `SURVIVED` versus `STALE` outcome. - The signal timing margin of the three new signal cases is named in the body's "What changed" list, which points to the README section that gives the limit. Caveat: the objectives' comment summary says that Sentry itself and node-case runs above load 10 were not verified. The body does not state this. I judge it a verification-scope gap in the author's evidence, not a shortcut or limit that this change adds to the code. It does not change the verdict under the check's wording. Evidence: the `git diff` file list for `76b0c9a0..ad8f6fd4`, the README diff, a sample `case.json` and `defect.patch`, a grep of added lines for debt markers (none), and the register rules in `docs/architecture.md` and `.coderabbit.yaml`.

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

- [ ] <!-- {"checkboxId": "6ba7b810-9dad-11d1-80b4-00c04fd430c8", "radioGroupId": "utg-output-choice-group-8075399065"} --> Commit to this branch
- [ ] <!-- {"checkboxId": "f47ac10b-58cc-4372-a567-0e02b2c3d479", "radioGroupId": "utg-output-choice-group-8075399065"} --> Create a new PR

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



Thanks for using [CodeRabbit](https://coderabbit.ai?utm_source=oss&utm_medium=github&utm_campaign=KaneNguyen03/poke-life&utm_content=104)! It's free for OSS, and your support helps us grow. If you like it, consider giving us a shout-out.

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
- **Branch**: [KaneNguyen03/harness-planted-ops](<https://github.com/KaneNguyen03/poke-life/tree/KaneNguyen03%2Fharness-planted-ops>)
- **File**: [.coderabbit.yaml](<https://github.com/KaneNguyen03/poke-life/blob/ad8f6fd4188dea1e8c15e25537aeb2000d922335/.coderabbit.yaml>)
- **Commit**: [ad8f6fd](<https://github.com/KaneNguyen03/poke-life/commit/ad8f6fd4188dea1e8c15e25537aeb2000d922335>)
- **Layers**: Repository YAML
- **Review profile**: CHILL
- **Plan**: Advanced
- **Run ID**: `1197577f-d06d-4c3a-bef3-2c6e4b5ef733`

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture> Commits</strong></summary>
<dl>
<dd>
<br>

Reviewing files that changed from the base of the PR and between 76b0c9a0bc680778fcdf07678d827104e0a89ab5 and ad8f6fd4188dea1e8c15e25537aeb2000d922335.

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files selected for processing: 31</strong></summary>
<dl>
<dd>
<br>

* `evals/planted/README.md`
* `evals/planted/cases/p88-current-not-ignored/case.json`
* `evals/planted/cases/p88-current-not-ignored/defect.patch`
* `evals/planted/cases/p88-deploy-cannot-resolve-names-no-command/case.json`
* `evals/planted/cases/p88-deploy-cannot-resolve-names-no-command/defect.patch`
* `evals/planted/cases/p88-deploy-migration-status-unmapped/case.json`
* `evals/planted/cases/p88-deploy-migration-status-unmapped/defect.patch`
* `evals/planted/cases/p88-deploy-restore-signals-not-ignored/case.json`
* `evals/planted/cases/p88-deploy-restore-signals-not-ignored/defect.patch`
* `evals/planted/cases/p88-deploy-tunnel-start-in-terminal-group/case.json`
* `evals/planted/cases/p88-deploy-tunnel-start-in-terminal-group/defect.patch`
* `evals/planted/cases/p91-backup-impossible-date/case.json`
* `evals/planted/cases/p91-backup-impossible-date/defect.patch`
* `evals/planted/cases/p91-backup-no-db-wait/case.json`
* `evals/planted/cases/p91-backup-no-db-wait/defect.patch`
* `evals/planted/cases/p91-job-failure-not-reported/case.json`
* `evals/planted/cases/p91-job-failure-not-reported/defect.patch`
* `evals/planted/cases/p91-job-no-db-wait/case.json`
* `evals/planted/cases/p91-job-no-db-wait/defect.patch`
* `evals/planted/cases/p91-restore-incoming-without-force/case.json`
* `evals/planted/cases/p91-restore-incoming-without-force/defect.patch`
* `evals/planted/cases/p91-restore-open-session/case.json`
* `evals/planted/cases/p91-restore-open-session/defect.patch`
* `evals/planted/cases/p91-restore-report-interruptible/case.json`
* `evals/planted/cases/p91-restore-report-interruptible/defect.patch`
* `evals/planted/cases/p91-sentry-follows-redirect/case.json`
* `evals/planted/cases/p91-sentry-follows-redirect/defect.patch`
* `evals/planted/cases/p99-deploy-db-start-status-unmapped/case.json`
* `evals/planted/cases/p99-deploy-db-start-status-unmapped/defect.patch`
* `evals/planted/cases/p99-deploy-pull-status-unmapped/case.json`
* `evals/planted/cases/p99-deploy-pull-status-unmapped/defect.patch`

</dd>
</dl>
</details>

**Included review availability:** This review used your included allowance. Your plan provides up to 1 included review per hour; 0 remain after this review.

</dd>
</dl>
</details>
</h6>

<!-- recent_review_end -->

## Comment 8075354321 at 2026-12-25T20:08:55Z

https://github.com/KaneNguyen03/poke-life/pull/104#issuecomment-8075354321

### Verification of `ad8f6fd4`

Logs: [qa-logs `pr/104/ad8f6fd/build-20261225T195753Z`](https://github.com/KaneNguyen03/poke-life/tree/dead2abcf0393d455738d8f214a33c1840d8e0b2/pr/104/ad8f6fd/build-20261225T195753Z) (`precheck/`, `whole-file/`, `add-case/`, `loops/`, `probes/`, `tier-pr/`, `checks/`). Paths and ports are masked.

**Before building: the runner holds the eight `p91-*` cases as it is.** `deploy-script` (`.github/workflows/release.yml:27`, `node --test infra/test/`) already runs `restore.test.mjs`, `backup.test.mjs` and `job.test.mjs`, so a case of them is tier `pr`, job `deploy-script`, one test by `--test-name-pattern`, like a deploy case. They need no Docker: each file replaces `scripts/docker.sh` with a stand-in. Beyond bash: `setsid` (`infra/restore.sh:43`), `curl` and `openssl` (the backup's TLS stand-in for R2, `backup.test.mjs:76`-`:79`, used by the describe at `:190`; the job's report, `poke-life-job.sh:82`, `:103`), `ps` (one job test, run by no case). `ubuntu-latest`, the runner of `planted-defects` as of `deploy-script`, has all of them: CI judged the eight `CAUGHT` (below). `p91-sentry-follows-redirect` is a Vitest case of job `unit`, in the form `p14-*` already use (`npm test -w @poke-life/api -- <folder> -t "<title>"`). No runner or workflow change.

**The fifteen.** Each `add-case.mjs` run printed `CAUGHT` (`add-case/`). Each patched run failed on the named test with `catches` matching; each clean run passed with the named test's `✔` line and no other test (`loops/node-runs.tsv`, `named=` column). Loads are the 1-minute load at each run's start; each batch started at 7 or less (`loops/batches.txt`).

| Case | Mutant | Test (`infra/test/`, or the API) | Patched | Clean | Loads |
| --- | --- | --- | --- | --- | --- |
| `p88-deploy-restore-signals-not-ignored` | A2: `restore_previous` without `trap ''` (`deploy.sh:54`) | `deploy.test.mjs`: finishes the restore when a second SIGTERM reaches its process group during it | 30/30 | 30/30 | 2.99-5.19 |
| `p88-deploy-tunnel-start-in-terminal-group` | A4: the tunnel start with `compose`, not `compose_detached` (`:91`) | neither restores nor stops the tunnel start on a signal that lands after readiness | 30/30 | 30/30 | 4.03-6.80 |
| `p88-deploy-migration-status-unmapped` | A6: `\|\| stopped_by $?` off the migration (`:84`) | restores the previous tag, and says so, on a signal during the migration, also when it started with SIGINT ignored | 30/30 | 30/30 | 5.97-6.26 |
| `p88-deploy-cannot-resolve-names-no-command` | A11: the old `cannot resolve` line (`:35`) | refuses when compose cannot resolve the values | 20/20 | 20/20 | 6.37-8.08 |
| `p99-deploy-db-start-status-unmapped` | Q6: `\|\| stopped_by $?` off the database start (`:83`) | names SIGINT during the database start, and restores the previous tag, also when it started with SIGINT ignored | 30/30 | 30/30 | 6.34-7.39 |
| `p99-deploy-pull-status-unmapped` | Q7: the same off the pull (`:82`) | names SIGINT during the pull, and restores the previous tag, also when it started with SIGINT ignored | 30/30 | 30/30 | 5.31-6.34 |
| `p88-current-not-ignored` | Q10: `infra/.current` off `.gitignore` (`:11`) | keeps infra/.current out of git | 20/20 | 20/20 | 4.88-5.31 |
| `p91-restore-open-session` | the session check before writing removed (`restore.sh:94`) | `restore.test.mjs`: refuses, before it writes, while a session is open on the database it would replace | 20/20 | 20/20 | 4.35-4.88 |
| `p91-restore-incoming-without-force` | the leftover check removed (`:96`-`:99`) | refuses a scratch database left from an earlier run unless --force is passed | 20/20 | 20/20 | 4.06-4.35 |
| `p91-restore-report-interruptible` | the report's `trap '' HUP INT TERM` removed (`:103`) | ends on the line that says the dump is in, and exits 0, when an interrupt lands after the swap and a SIGINT follows | 30/30 | 30/30 | 3.47-9.32 |
| `p91-backup-no-db-wait` | `wait_for_db` removed (`backup.sh:101`) | `backup.test.mjs`: tries the database 36 times, 5 s apart, before it gives up, and dumps nothing | 30/30 | 30/30 | 3.65-5.97 |
| `p91-backup-impossible-date` | `\|\| continue` off the date in the rotation (`:33`) | leaves alone a file whose name holds an impossible date, and still backs up | 30/30 | 30/30 | 3.10-6.08 |
| `p91-job-no-db-wait` | the cleanup's `wait_for_db` removed (`poke-life-job.sh:42`) | `job.test.mjs`: tries the database 36 times, 5 s apart, before it gives up | 20/20 | 20/20 | 4.45-5.24 |
| `p91-job-failure-not-reported` | the report call in `finish` removed (`:127`) | a failed backup sends one report to the address SENTRY_DSN names: … when the job's own code wrote it | 30/30 | 30/30 | 3.92-5.37 |
| `p91-sentry-follows-redirect` | `redirect: 'error'` removed (`sentry-logger.ts:148`) | `ops.test.ts` > a slow or failing Sentry > sends nothing to the address a redirect names, and logs the failure | 30/30 `CAUGHT` | 30/30 baselines pass | 4.64-15.58 |

Every pattern is the title as written above in full; none has a regular-expression character but `.`, none is part of another title of its file, so none is escaped or anchored. The 30 Sentry runs are 30 runner runs (`--only`), each a baseline and the case (`loops/sentry-runner-runs.tsv`). Signal and timer margins, from the slowest named test of the clean runs: S6-type SIGTERM test 3.8 s in all against the 2.5 s pause it must signal within; the tunnel test 1.9 s against 1.5 s; the restore report 3.7 s against 2 s less 200 ms; the migration, database-start and pull tests 0.6 s against a 60 s pause; the job report 0.8 s against curl's 5 s. No timeout and no late signal in the 800 runs, so none was re-run.

**On the whole file with each patch** (`whole-file/`), the named test fails, and also: open-session two more restore tests (the session count failing once; the second session check); report-interruptible its SIGTERM twin; backup-no-db-wait "waits … as after a boot" (only by its `>= 5 s` assertion: "it ran 0.571 s", why it is not named); job-no-db-wait "cleanup waits …" (same); job-failure-not-reported 20 more report tests. The others fail their named test alone.

**Patches** (`probes/stale.txt`, a clone of `main` `76b0c9a0`): each applies 3-way. With its own removed line edited, 12 go `STALE`. Three remove a line with an identical twin in the file, and the runner then removes the twin by its lines with 0 context, where the named test passes, so the case reads `SURVIVED` (`probes/twin.txt`): `deploy.sh:54`/`:89`, `restore.sh:94`/`:138`, `poke-life-job.sh:42`/`:46`.

**README**, each new or changed sentence and what makes it true:
- "A case whose check is a test of the deploy, restore, backup or nightly-job script (…) is of tier `pr`, job `deploy-script`, and runs `node --test … infra/test/<file>`": `release.yml:27`; the 21 such cases' `case.json` (7 of #103, 14 here) have no `tier`, job `deploy-script` and that command.
- "(the titles of these cases have none; …)": checked over the 21 titles.
- "Each of these cases runs one test": the 14 here, `precheck/` (`ℹ tests 1` and the one `✔` line); the 7 of #103, the runs on `5deb2376`, files unchanged.
- "Their tests need bash, and among them git, `setsid`, `flock`, `curl`, `openssl` and the Docker CLI with Compose (`compose config`) …; only the deploy file's hang-up test, which no case runs, also needs `script`": git `deploy.test.mjs:65`, `:559`; `setsid` `deploy.sh:24`, `restore.sh:43`; `flock` `deploy.sh:71`; `curl` `backup.sh:75`, `poke-life-job.sh:103`; `openssl` `backup.test.mjs:79`, `poke-life-job.sh:82`; Compose `deploy.test.mjs:545` and the refusal's `config --environment`; `script` only at `deploy.test.mjs:250`, a title no case's pattern selects.
- The limit's cases and margins: 2,500 ms `deploy.test.mjs:390` (both twins of `:383`); the stand-in's default 1,500 ms `:43` (`:431` sets none); 2,000 ms `restore.test.mjs:39`, the 200 ms `:395`; a late signal throws `kill ESRCH` at `deploy.test.mjs:395`, `:434` and `restore.test.mjs:396` (`process.kill` of a group that is gone). The #103 sentence now names its two cases.
- The table's two rows: each case's `source`.

**Checks:** `run.test.mjs` 41/41 (load 12.0, after the 6-minute wait); tier `pr` at this head with `--timeout 600`: `planted defects (pr): 97/97 caught, 0 problems, 4452 s` (loads up to 23 from other sessions); `guards.test.mjs` 94/94; `plan-scope` "Route: none needed (no product path changed)"; `pr-title`; `harness-change` (31 files); `doc-links.mjs --list`; `npm run lint`: exit 0 each.

**CI on `ad8f6fd4`:** 25 pass: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-e2e`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`. Skipped: `CodeRabbit`, `publish`. `planted-defects` ([run](https://github.com/KaneNguyen03/poke-life/actions/runs/51839929361/job/160268111177)): `planted defects (pr): 97/97 caught, 0 problems, 547 s`, job 569 s; the fifteen `CAUGHT`. Their 15 checks and 14 new baselines (the tunnel case shares its command, and so its baseline, with `p88-deploy-signal-after-ready`) took 30.5 s, 8.0 s of it the Sentry case and 5.2 s A2's check. `main`'s runner took 420 to 666 s over the runs I read (#103 and the runs before it), so 30 s is inside that spread.

**Not verified:** a run started above load 10 for a node case (the batch gate kept them at 7 or less; single runs reached 9.32); Sentry itself; CI runs other than this one.


## Comment 8075399065 at 2026-12-25T20:11:20Z

https://github.com/KaneNguyen03/poke-life/pull/104#issuecomment-8075399065

@coderabbitai review

