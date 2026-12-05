=== 7421594434 coderabbitai[bot] 2026-12-04T19:14:52Z
<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- review_stack_entry_start -->

<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/48?scope=<redacted>&amp;cs_source=review_comment"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg" alt="Explain Change →" height="32"></picture></a>

<!-- review_stack_entry_end -->
<!-- walkthrough_start -->

<details>
<summary><strong>Walkthrough</strong></summary>
<dl>
<dd>
<br>

The change adds scoring and validation for planted-defect runner results. The CI archive script saves scored evaluation files alongside archived runs. Documentation and tests describe and verify the result format and archiving flow.

**Changes: Planted Evaluation Results**

|Layer / File(s)|Summary|
|:---|:---|
|**Scoring and result validation** <br> `scripts/qa/eval-results.mjs`, `scripts/qa/eval-results.test.mjs`, `docs/quality/README.md`|The scorer converts planted-defect result rows into schema 1 outcomes and counts. Validation checks the schema, counts, fields, and event-specific metadata. Tests cover scoring and validation cases.|
|**CI archiving and CLI integration** <br> `scripts/qa/eval-results.mjs`, `scripts/qa/eval-results.test.mjs`, `scripts/qa/archive-ci-run.sh`, `scripts/qa/qa.test.sh`, `docs/quality/README.md`, `docs/README.md`|The CLI processes supported planted-defect runs and writes scored results. `archive-ci-run.sh` saves each returned destination. Tests cover the CLI and archive behavior; documentation describes the archive location and result format.|

<!-- change_assessment_start -->


**Estimated code review effort:** 3 (Moderate) | ~20 minutes

<!-- change_assessment_commit:"2fa81ea8779fc03f4fcf0c2308631d7063dddacb" -->
<!-- change_assessment_priority:{"version":1,"urgency":"p2","manual":false} -->
**Change:** Feature
<!-- change_assessment_end -->

### Sequence Diagram(s)

```mermaid
sequenceDiagram
  participant ArchiveCI as archive-ci-run.sh
  participant EvalResults as eval-results.mjs
  participant SaveLog as save-log.sh
  ArchiveCI->>EvalResults: archived run path and evaluation destination
  EvalResults-->>ArchiveCI: scored evaluation destination paths
  ArchiveCI->>SaveLog: save each scored evaluation destination
```

**Possibly related PRs**

- [KaneNguyen03/poke-life#20](https://github.com/KaneNguyen03/poke-life/pull/20): Defines the planted-defect runner and result files that this change scores.
- [KaneNguyen03/poke-life#31](https://github.com/KaneNguyen03/poke-life/pull/31): Changes `save-log.sh`, which the archive script uses to save the scored evaluation files.

</dd>
</dl>
</details>

<!-- walkthrough_end -->
<details>
<summary><strong>Merge Risk:</strong> <strong><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/risk-low-16.svg" width="16" height="16" align="absmiddle" alt=""></picture> Low</strong> · up to <code>2fa81</code></summary>
<dl>
<dd>
<br>

<!-- final_review_risk_start -->
<!-- final_review_risk_label
**Merge Risk:** **🔵 Low** · up to `2fa81`
-->
<!-- final_review_risk_coverage:{"sourceCommitId":"2fa81ea8779fc03f4fcf0c2308631d7063dddacb","coveredCommitId":"2fa81ea8779fc03f4fcf0c2308631d7063dddacb","kind":"reviewed"} -->

Scored planted-defect results are now archived with each CI run. If one eval upload fails after the raw archive is saved, the missing scored tiers for that attempt cannot be filled by rerunning the archive and need a manual save. The raw logs stay intact and the job fails visibly. This is mergeable, with the resume gap tracked as a follow-up.
<!-- final_review_risk_end -->

</dd>
</dl>
</details>

<details>
<summary><strong>Security architecture risk:</strong> <strong><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/risk-low-16.svg" width="16" height="16" align="absmiddle" alt=""></picture> Low</strong> · up to <code>2fa81</code></summary>
<dl>
<dd>
<br>

<!-- architecture_review_start -->
<!-- architecture_review_label
### Security Architecture Review

**Security architecture risk:** **🔵 Low** · up to `2fa81`
-->

The raw CI archive remains intact if evaluation publishing fails. The new evaluation archive can nevertheless be left incomplete: once the raw archive exists, retrying the same attempt stops before it can publish any missing results.

**Retained concerns**
- **Trivial · reliability · observed:** Keeping raw evidence when the scorer refuses a run is intentional. The remaining exposure is that even a transient failure publishing a valid tier can leave the run with no scored results or only a prefix of its tiers. A retry of the same attempt stops at the already-published raw folder, and the documented archive-only writer has no resume path for the missing tiers.

[View findings in the submitted review](https://github.com/KaneNguyen03/poke-life/pull/48#pullrequestreview-6195299966)

<details>
<summary><strong>Security review details</strong></summary>
<dl>
<dd>
<br>

**Security Blast Radius**
- _observed_ — The new durable writes target up to three planted-tier folders for the run attempt in the repository's qa-logs branch. Publication uses the existing test-logs workflow token; the PR does not grant the artifact producer write access.

**Trust Boundaries and Controls**
- _observed_ — Pull-request artifacts cross into the privileged archive as filtered data. Fixed artifact names select the tiers, run metadata determines destination identity, and save-log.sh checks the resulting path, file type, token values, and secret scan before pushing.

**Dependencies**
- _observed_ — The generated eval directory names fit the existing save-log.sh allowlist. Attempt metadata is fetched for a specific attempt, but the artifact download identifies only the run. The scorer does not independently establish that the downloaded artifact came from the recorded attempt; that guarantee depends on GitHub's selection behavior.

**Data and control flow**
- _observed_ — keep-reports.sh filters the downloaded files before the raw archive is saved. The scorer reads the retained tree, validates every present recognized tier before emitting destinations, and then the archiver publishes each destination separately.

**Resilience and Maintainability Implications**
- _observed_ — A scorer refusal leaves the raw evidence already published and emits no eval destinations. Once publishing begins, successful tier pushes survive a later failure. Push-race retries cover only the current save, and an existing raw folder blocks a same-attempt restart before it can distinguish a finished archive from an incomplete one. The retained reports can be rescored from a copy of ci/, but the documented workflow has no way to publish that recovery.

**Hardening Proposals**
- _proposed_ — Give test-logs an append-only resume path: verify the existing raw archive belongs to the requested attempt, rescore from that retained snapshot, and publish only missing tiers while keeping the existing content checks.

**Rollout and rollback**
- _observed_ — The existing test-logs job remains the publication owner. The scorer now decides eligibility after the raw save; save-log.sh checks each tier's destination and content before pushing it. After an interruption, the operator must check which tier folders landed: retrying the archive cannot fill gaps, and reverting the PR stops future scored writes without removing published records.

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
|         Title check        | ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg) | The title "ci(logs): keep each eval run under evals with a scored results file" matches the main change. The PR adds a scored eval-results layer for planted-defect runs. The archive job now scores eac… |
|     Linked Issues check    | ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg) | Check skipped because no linked issues were found for this pull request.                                                                                                                                  |
| Out of Scope Changes check | ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg) | Check skipped because no linked issues were found for this pull request.                                                                                                                                  |
|      Description Check     | ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg) | Check skipped - CodeRabbit’s high-level summary is enabled.                                                                                                                                               |

<details>
<summary><strong>Full details: Title check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The title "ci(logs): keep each eval run under evals with a scored results file" matches the main change. The PR adds a scored eval-results layer for planted-defect runs. The archive job now scores each tier's results.json and saves a schema 1 file under evals/planted-&lt;tier&gt;/. The title names the scope (ci/logs) and the output (a scored results file under evals). It is specific and does not list files. It does not mention the refusal rules, but the PR summary says that is expected.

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

=== 7421625268 KaneNguyen03 2026-12-04T19:16:07Z
### Build evidence

The break log, the real-input counts and the local verification for `2fa81ea` are saved on `qa-logs`: https://github.com/KaneNguyen03/poke-life/tree/qa-logs/pr/48/2fa81ea/build-20261204T191446Z

| # | Break (in a scratch clone, not pushed) | Command | Exit | Catch |
| --- | --- | --- | --- | --- |
| 1 | each row becomes its own case | `node scripts/qa/eval-results.test.mjs` | 1 | `FAIL a CHANGED case is one case with two rows: cases count ids, never rows` |
| 2 | id check removed | same | 1 | `FAIL refused: an id outside [a-z0-9-]+ (a \| in it)` |
| 3 | the call removed from `archive-ci-run.sh` | `bash scripts/qa/qa.test.sh` | 1 | `FAIL eval evals/planted-pr/<stamp>/results.json is saved, its commit is meta.json's sha` (180/185) |
| 4 | stored-file check accepts everything | unit tests | 1 | 18 `FAIL check rejects …` (35/53) |
| 5 | `SURVIVED` counts as passed | unit tests | 1 | `FAIL a case whose row is SURVIVED counts as failed` |
| 6a | `allure_report` form check removed | unit tests | 1 | `FAIL check rejects allure_report with text after the number (poke-life report 3/x)` |
| 6b | check restored without its start anchor | unit tests | 1 | `FAIL check rejects allure_report with text before the project (x/poke-life report 3)` |
| 7 | `commit` from the artifact | unit tests, `qa.test.sh` | 1, 1 | `FAIL commit is meta.json sha, the head, not the artifact commit`; the stub case (183/185) |

The refusal itself, from the unbroken self-test: the run whose `id` holds a `|` exits 1, its `ci/` folder is saved, and `cat-file -e` on its `evals/` folder exits 128.

🤖 Generated with [Claude Code](https://claude.com/claude-code)


