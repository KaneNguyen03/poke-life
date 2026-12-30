## Comment 8216332716 at 2026-12-30T09:23:39Z

https://github.com/KaneNguyen03/poke-life/pull/113#issuecomment-8216332716

<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- review_stack_entry_start -->

<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/113?scope=masked&amp;cs_source=review_comment"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg" alt="Explain Change →" height="32"></picture></a>

<!-- review_stack_entry_end -->
<!-- recent_review_status_start -->

No actionable comments were generated in the recent review.

<!-- recent_review_status_end -->
<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/113/commits/eed2fa288266bab27cf74d7aba823fe5289ce70f/runs/06f05fa3-08f5-426c-9dc9-8bf85a3955a2/overview?scope=masked&amp;cs_focus=merge-risk"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/merge-pair-v1/1-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/merge-pair-v1/1.svg" width="300" alt="Minimal merge risk · Level 1 of 5 · Why this level? Open details in Change Stack"></picture></a> <a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/113/commits/eed2fa288266bab27cf74d7aba823fe5289ce70f/runs/06f05fa3-08f5-426c-9dc9-8bf85a3955a2/overview?scope=masked&amp;cs_focus=security-architecture.549fb41b-6cf3-4d68-9c25-a9758404dc16"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/security-risk-v1/2-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/security-risk-v1/2.svg" width="300" alt="Low security architecture risk · Level 2 of 5 · View findings in Change Stack"></picture></a>

<!-- final_review_risk_start -->
<!-- final_review_risk_label
**Merge Risk:** **Minimal** · up to `eed2fa288266bab27cf74d7aba823fe5289ce70f`
-->
<!-- final_review_risk_coverage:{"sourceCommitId":"eed2fa288266bab27cf74d7aba823fe5289ce70f","coveredCommitId":"eed2fa288266bab27cf74d7aba823fe5289ce70f","kind":"reviewed"} -->
<!-- final_review_security_pass:06f05fa3-08f5-426c-9dc9-8bf85a3955a2:549fb41b-6cf3-4d68-9c25-a9758404dc16:low -->

The change makes the QA review archiver keep a review's save outcome and leave out oversized logs; it is ready to merge.

<!-- final_review_risk_target https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/113/commits/eed2fa288266bab27cf74d7aba823fe5289ce70f/runs/06f05fa3-08f5-426c-9dc9-8bf85a3955a2/overview?scope=masked&cs_focus=merge-risk -->
<!-- final_review_risk_end -->
<!-- walkthrough_start -->

<details>
<summary><strong>Summary</strong></summary>
<dl>
<dd>
<br>

<!-- This is an auto-generated comment: release notes by coderabbit.ai -->

## Summary by CodeRabbit

* **Bug Fixes**
  * Review archiving now excludes run logs larger than 100 MiB and records the log size and limit in the saved review. Logs exactly 100 MiB remain included.
  * Archiving now reports when review output cannot be saved and preserves the scan’s exit status when output handling fails.

* **Documentation**
  * Clarified how review archiving handles saved-log output and size limits, including that the limit does not apply to manual log saves or rebuilds.

<!-- end of auto-generated comment: release notes by coderabbit.ai -->
The archive script now preserves the save command’s exit status when handling its output. It also replaces run logs larger than 104,857,600 bytes with a notice and saves the review without the oversized log.

**Changes: QA review archive handling**

|Layer / File(s)|Summary|
|:---|:---|
|**Omit run logs above the size limit** <br> `scripts/qa/archive-review.sh`, `scripts/qa/qa.test.sh`, `docs/quality/README.md`|The script replaces logs larger than 104,857,600 bytes with a notice. Tests check that an exactly-at-limit log is retained and that the review is saved. The README documents the limit and its scope.|
|**Preserve the save command’s outcome** <br> `scripts/qa/archive-review.sh`, `scripts/qa/qa.test.sh`, `docs/quality/README.md`|The script captures `save-log.sh` output and exit status. It reports output write failures while preserving the save command’s status. Tests cover refusal and output-write failures. The README describes the output handling and review recheck.|

<!-- change_assessment_start -->
**Estimated code review effort:** 3 (Moderate) | ~20 minutes

<!-- change_assessment_commit:"eed2fa288266bab27cf74d7aba823fe5289ce70f" -->
<!-- change_assessment_priority:{"version":1,"urgency":"p2","manual":false} -->
**Change:** Bug fix · **Severity of issue fixed:** Low
<!-- change_assessment_end -->

<!-- This is an auto-generated comment: fix attribution related PRs by coderabbit.ai -->

**Possibly related PRs**

- [KaneNguyen03/poke-life#105](https://github.com/KaneNguyen03/poke-life/pull/105): The PR that landed c5ade97, which introduced the \`\| tee\` pipeline whose exit status masked save-log.sh's refusal; this PR corrects that behavior.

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
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Title check | The title names the two changes in this PR: the archive outcome now follows save-log.sh's own exit code, and a run log over GitHub's size limit is left out. The raw summary of archive-review.sh and th… |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Description check | The description explains why the change is needed (two weak points in archive-review.sh found in independent reviews), what changed (exit code taken from save-log.sh, oversized logs replaced by a one-… |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Linked Issues check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Out of Scope Changes check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Technical Debt Is Declared | The check applies to this change. The rule in docs/architecture.md ("Technical-debt register") requires debt that a later change must pay to be named in the pull request body, with where it is. I revi… |

<details>
<summary><strong>Full details: Title check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The title names the two changes in this PR: the archive outcome now follows save-log.sh's own exit code, and a run log over GitHub's size limit is left out. The raw summary of archive-review.sh and the test file match both changes. The title is a single line, though it is long (100 characters) and uses the 'fix(qa):' prefix.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Description check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The description explains why the change is needed (two weak points in archive-review.sh found in independent reviews), what changed (exit code taken from save-log.sh, oversized logs replaced by a one-line record), the scope of files touched, tradeoffs, and verification. It matches the raw summary of the README, script and test changes.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Technical Debt Is Declared</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The check applies to this change. The rule in docs/architecture.md ("Technical-debt register") requires debt that a later change must pay to be named in the pull request body, with where it is. I reviewed the three changed files (scripts/qa/archive-review.sh, scripts/qa/qa.test.sh, docs/quality/README.md) and the PR body. The change adds debt-like items, and the body names each one with its location: 1. A left-out log (over 104,857,600 bytes) is not secret-scanned and nothing of it is published. The body's Tradeoffs names this and points to the left-out log in archive-review.sh. 2. save-log.sh run by hand, or through rebuild-run-logs.sh, still pushes files over the limit. The body names this under "Left:", and README.md names it under "Limits of the archive". 3. save-log.sh's 120 s secret-scan limit is unchanged. A 100 MiB single-line log can fail it. The body names this under "Left:" with save-log.sh. 4. When archive-review.sh's own output cannot be written, a kept review still ends with exit 1. The body names this, and the README describes it. 5. Save messages now appear only when the save ends. The body names this as a tradeoff. The diff adds no TODO, FIXME or skipped test. It removes no test and weakens no check: qa.test.sh changes are additions only (+24/-0). No change to docs/v2-design.md is involved. One point is not named in the body. The script sets `trap '' PIPE XFSZ` and leaves it in place for the rest of the run. The diff summary says "temporarily", but the code does not restore the previous dispositions. This is a side effect and a minor shortcut. It does not match a listed debt category clearly enough to fail the check, so I have recorded it as an observation. The register's own row is not required by the check text, which passes when the body names the debt.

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

- [ ] <!-- {"checkboxId": "6ba7b810-9dad-11d1-80b4-00c04fd430c8", "radioGroupId": "utg-output-choice-group-8224711508"} --> Commit to this branch
- [ ] <!-- {"checkboxId": "f47ac10b-58cc-4372-a567-0e02b2c3d479", "radioGroupId": "utg-output-choice-group-8224711508"} --> Create a new PR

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



Thanks for using [CodeRabbit](https://coderabbit.ai?utm_source=oss&utm_medium=github&utm_campaign=KaneNguyen03/poke-life&utm_content=113)! It's free for OSS, and your support helps us grow. If you like it, consider giving us a shout-out.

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
- **Branch**: [KaneNguyen03/harness-archive-rules](<https://github.com/KaneNguyen03/poke-life/tree/KaneNguyen03%2Fharness-archive-rules>)
- **File**: [.coderabbit.yaml](<https://github.com/KaneNguyen03/poke-life/blob/eed2fa288266bab27cf74d7aba823fe5289ce70f/.coderabbit.yaml>)
- **Commit**: [eed2fa2](<https://github.com/KaneNguyen03/poke-life/commit/eed2fa288266bab27cf74d7aba823fe5289ce70f>)
- **Layers**: Repository YAML
- **Review profile**: CHILL
- **Plan**: Advanced
- **Run ID**: `06f05fa3-08f5-426c-9dc9-8bf85a3955a2`

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture> Commits</strong></summary>
<dl>
<dd>
<br>

Reviewing files that changed from the base of the PR and between 3d159e96720511cec851cc503966e0406a75741f and eed2fa288266bab27cf74d7aba823fe5289ce70f.

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files selected for processing: 3</strong></summary>
<dl>
<dd>
<br>

* `docs/quality/README.md`
* `scripts/qa/archive-review.sh`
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

## Comment 8224560976 at 2026-12-30T14:47:25Z

https://github.com/KaneNguyen03/poke-life/pull/113#issuecomment-8224560976

Verification of `eed2fa288266bab27cf74d7aba823fe5289ce70f`, by the author. Logs: [driver, results, wrong changes and runs](https://github.com/KaneNguyen03/poke-life/tree/e6d664feaf7dee8c2e41e07713e46ccbe5e7dfee/pr/113/eed2fa2/build-20261230T144554Z) (`README.md` lists each file).

**Callers of `archive-review.sh`** (every hit of a search of the repository)

| Caller | Passes | Reads back | Rule 1 | Rule 2 |
| --- | --- | --- | --- | --- |
| `archive-pr.sh:34` (run by `qa-log.yml` on every merge, and by hand) | `<pr> <review id>`, both streams to one file | exit 0 with a line `saved:` or `url:`: saved. Exit 3: `withheld.txt`, from the lines `RuleID`, `File`, `Line`, `Fingerprint`, `save-log:`. Anything else: skipped, quoting the last three lines | Wanted: a refusal stays exit 3 whatever `tee` does, so the review is withheld | Wanted: exit 0 with `saved:`, so the review counts as saved, not skipped at every merge |
| The reviewer, step 7 of the `review-pr` skill | the same, by hand | the exit code, by eye | The same. The output comes at the end, all on stdout | The same |

`rebuild-run-logs.sh` does not call it: it shares `run-log.sh`, which is unchanged. The two lines in the agent guard's corpus are text, not calls. The script reads no new variable.

**Rule 1, the outcome table**

| `save-log.sh` ends with | its output is printed | its output cannot be printed |
| --- | --- | --- |
| 0, with `saved:` | exit 0 | exit 0, and stderr says the output was lost; `archive-pr.sh` finds no `saved:` line, so it reports the review skipped, and the next run finds it kept |
| 0, without `saved:` | asks `qa-logs`: this review is there, `url:` and exit 0; else exit 1 | nothing printed: the same. Output lost: the `url:` line cannot be written either, so exit 1, also when `qa-logs` holds the review; the next run finds it kept |
| 1 | asks `qa-logs`: this review is there, `url:` and exit 0; else exit 1 | exit 1, also when `qa-logs` holds the review, for the same reason; stderr says the output was lost |
| 2 | exit 2 | exit 2, and stderr says so |
| 3 | exit 3 | exit 3, and stderr says so |
| anything else (128, a signal) | that code | that code, and stderr says so |

Reading the exit code past the `tee` is not enough: when `tee` ends early, `save-log.sh` itself is ended by the closed pipe (exit 141 in place of 3, the second wrong change below). So nothing stands between the script and the save: both streams are held in memory.

**Rule 2, the record.** A log GitHub no longer has already leaves one line, `log expired`, in its `run-<id>.log`. A log over the limit gets the same form: `log left out: the log of run <id> is <size> bytes, over GitHub's limit of 104857600 bytes for one file`. The size is that of the file handed to `save-log.sh`, after NUL bytes are dropped and `scope=` is masked. The number is from GitHub's page: "GitHub blocks files larger than 100 MiB"; Git warns above 50 MiB.

**`main` against this head.** 676 cases, each run with both scripts against a stub `gh`, a scratch bare remote and a stand-in `save-log.sh`: 7 states of the log (small, exactly the limit, one byte over, two logs with one over, expired, 404, a zip cut short) x 7 states of `tee` (works, missing, not executable, fails before reading, fails after reading, cannot write its file, `ulimit -f 0`) x 11 endings of the save (0 with its lines, 0 landed but silent, 0 nothing changed, 1 with and without a line, 1 although it landed, 2 and 3 with and without lines, 128) x 3 states of the folder (new, archived already, there without `review.md`).

| Cases | What differs | Rule |
| --- | --- | --- |
| 211 | nothing | |
| 416 | exit code or lines, only where `tee` does not work | 1 |
| 18 | what the remote holds: the record instead of the log over the limit | 2 |
| 24 | both of the above | 1 and 2 |
| 7 | the order of the same lines, with a working `tee`. `main` prints them in either order: `tee` races stderr (7 of its 10 runs one way, 3 the other). Here they come in the order the save printed them | the save's output is held and printed in order |

With a save that ends 3, `main` exits 1, 126, 127, 153 or 3, by the state of `tee`; this head exits 3 in every case.

Of the full product, 1,617, the other 941 are not separate cases: 532 because a review archived already ends before its logs are read, 304 because a log that cannot be read (404, a cut zip) ends the script before `tee` and the save (the rows show no call of either), and 105 because a save cannot land in a folder that is there without `review.md`. The big logs were read by each head's own `run-log.sh`; for 1-byte-over and two-log cases run late, once per head and then reused, as the machine was starved.

**Red, then green.** With `main`'s script the three new checks fail; with this head's they pass.

**27 wrong changes, one at a time.** 26 fail:

| Fails | Wrong change |
| --- | --- |
| the refusal under a failing `tee`, and the lost output | the pipe through `tee` put back; the same with `PIPESTATUS`; the save's exit code ignored; its output not printed (this one also fails the cancelled-run check) |
| the lost output only | output to a file, then `cat`; the exit code taken from the printing; the printing unguarded; no `trap`; the `trap` without `PIPE`; without `XFSZ`; the loss not said; `saved:` believed whatever the exit code |
| the three run logs | no limit; "at least" for "larger"; the limit one byte more; one less; 100,000,000; 50 MiB; the size of the log before it is masked; the size of the zip; only the last run looked at; record and log both kept, in one file and in two; no record; the script stops instead; the start of the log quoted in the record |
| none | stderr left live, stdout alone held: only the order and the stream of the lines change |

**Where this test world is kinder than the real one**

| Kinder | Closed by |
| --- | --- |
| GitHub's refusal of a large file is never provoked; a bare folder takes any size | Not closed. The number and its unit are GitHub's page. No file over the limit was pushed to GitHub |
| The stub `gh` answers with words I wrote | Partly: this head archived review 6556042560 from GitHub's real answers with the real `gh` (only the lookup of the existing archive refused, by a wrapper) into a scratch remote. `main`'s script did the same after it: both `pr/` trees are `b66d0704`. (The archive made this morning holds longer logs: GitHub's zips no longer hold the per-step files.) A real 410 and a real 404 were not asked for |
| The driver's `save-log.sh` is a stand-in that gives each exit code on demand | The checks in `qa.test.sh` use the real one for a refusal (exit 3) and for the review with a log left out |
| The remote is a bare folder on this machine | Not closed: GitHub's own timing and answers to a push are not tested here |

**Found on the way, not changed.** `save-log.sh` stops its secret scan after 120 s. On this machine, a log of exactly 100 MiB made of ordinary lines was saved, twice; one of 100 MiB on a single line was not (`gitleaks did not finish in 120 s`), twice, with `main`'s script. Such a log is under GitHub's limit and still never kept. The largest run log on `qa-logs` today is 1,579,599 bytes.

**Cost.** The three new checks: 46 s and at most 211,656,704 bytes on the shared host at load 12.7 (8 s, 7 s, 31 s), and 5.7 s in CI. The big logs start as sparse files and are removed by exact path.

**Runs.**

| Run | Load at the start | Seconds | Result |
| --- | --- | --- | --- |
| the new checks 1 | 32.26 | 176 | 5/5 |
| the new checks 2 | 25.15 | 303 | 5/5 |
| the new checks 3 | 26.64 | 237 | 5/5 |
| the new checks 4 | 16.79 | 219 | 5/5 |
| the new checks 5 | 26.80 | 414 | 5/5 |
| the new checks 6 | 25.70 | 429 | 5/5 |
| the new checks 7 | 22.00 | 470 | 5/5 |
| the new checks 8 | 17.08 | 274 | 5/5 |
| the new checks 9 | 50.51 | 541 | 5/5 |
| the new checks 10 | 41.47 | 294 | 5/5 |
| the whole `qa.test.sh` 1 | 22.47 | 2084 | 451/451 |
| the whole `qa.test.sh` 2 | 31.52 | 4723 | 451/451 |

A run of the new checks is five: the three, one existing check that sets them up, and the one that makes the remote.

**CI on this head:** every job passed; `publish` and CodeRabbit skipped. [`qa-scripts`](https://github.com/KaneNguyen03/poke-life/actions/runs/52720538570/job/163164907570): 451/451. #111's log on `qa-logs` has 448/448, and its check lines and this one's differ by the three new checks and nothing else.

**Guards here, each exit 0:** guards self-test 132/132, `plan-scope --pr 113` ("none needed"), `pr-title`, `harness-change`, `doc-links` and its self-test 15/15, `no-env-files`, `gitleaks` over the range, `prettier --check` on the changed folder and page. The full `npm run lint` is CI's `lint`.


## Comment 8224711508 at 2026-12-30T14:52:34Z

https://github.com/KaneNguyen03/poke-life/pull/113#issuecomment-8224711508

@coderabbitai review

