## Comment 8247197112 at 2026-12-31T07:07:09Z

https://github.com/KaneNguyen03/poke-life/pull/114#issuecomment-8247197112

<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- review_stack_entry_start -->

<a href="https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/114?scope=masked&amp;cs_source=review_comment"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-stack-buttons-v1/explain-change.svg" alt="Explain Change →" height="32"></picture></a>

<!-- review_stack_entry_end -->
<!-- recent_review_status_start -->

No actionable comments were generated in the recent review.

<!-- recent_review_status_end -->
<picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/risk-v1/2-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-finding-badges-v1/risk-v1/2.svg" width="300" alt="Low merge risk · Level 2 of 5"></picture>

<!-- final_review_risk_start -->
<!-- final_review_risk_label
**Merge Risk:** **Low** · up to `db1973bc9be513d86cfaa166c8d433d59785e8bc`
-->
<!-- final_review_risk_coverage:{"sourceCommitId":"db1973bc9be513d86cfaa166c8d433d59785e8bc","coveredCommitId":"db1973bc9be513d86cfaa166c8d433d59785e8bc","kind":"reviewed","pathFiltersExcludedFiles":true} -->

Path filters excluded changed files. This rating applies only to the assessed changes.

[View Merge Risk details in Change Stack](https://app.coderabbit.ai/change-stack/KaneNguyen03/poke-life/pull/114/overview?scope=masked)
<!-- final_review_risk_end -->
<!-- walkthrough_start -->

<details>
<summary><strong>Summary</strong></summary>
<dl>
<dd>
<br>

<!-- This is an auto-generated comment: release notes by coderabbit.ai -->

## Summary by CodeRabbit

* **Chores**
  * Applied a routine maintenance update to supporting components.
  * No changes to user-facing features or behaviour are included in this release.

<!-- end of auto-generated comment: release notes by coderabbit.ai -->
The root package configuration updates the `ws` overrides for `engine.io-client` and `miniflare` from 8.23.1 to 8.23.4.

**Changes: ws dependency pin**

|Layer / File(s)|Summary|
|:---|:---|
|**Update ws override pins** <br> `package.json`|The `ws` overrides for `engine.io-client` and `miniflare` change from 8.23.1 to 8.23.4.|

<!-- change_assessment_start -->
**Estimated code review effort:** 1 (Trivial) | ~5 minutes

<!-- change_assessment_commit:"db1973bc9be513d86cfaa166c8d433d59785e8bc" -->
<!-- change_assessment_priority:{"version":1,"urgency":"p2","manual":false} -->
**Change:** Other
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
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Title check | The title names the main change: raising the ws overrides to 8.23.4 so that npm audit passes. It uses the conventional fix(api) prefix. The title is specific and matches the package.json change, and t… |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Description check | The description explains why the change is needed (the failing high-severity audit for ws), what changed (ws 8.23.1 to 8.23.4 in both overrides and one lockfile entry), scope, tradeoffs, blast radius … |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Linked Issues check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Out of Scope Changes check | Check skipped because no linked issues were found for this pull request. |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Technical Debt Is Declared | The change touches only `package.json` (two `ws` overrides, 8.23.1 to 8.23.4) and one `node_modules/ws` entry in `package-lock.json`. It adds no TODO, no skipped or removed test, and no weakened check… |

<details>
<summary><strong>Full details: Title check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The title names the main change: raising the ws overrides to 8.23.4 so that npm audit passes. It uses the conventional fix(api) prefix. The title is specific and matches the package.json change, and the scope prefix is a minor point, not a mismatch.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Description check</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The description explains why the change is needed (the failing high-severity audit for ws), what changed (ws 8.23.1 to 8.23.4 in both overrides and one lockfile entry), scope, tradeoffs, blast radius and verification. It is directly related to the changeset.

</dd>
</dl>
</details>

<details>
<summary><strong>Full details: Technical Debt Is Declared</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The change touches only `package.json` (two `ws` overrides, 8.23.1 to 8.23.4) and one `node_modules/ws` entry in `package-lock.json`. It adds no TODO, no skipped or removed test, and no weakened check. It does add debt in the form of an override that sits outside the declared ranges of `engine.io-client` (`~8.21.0`) and `miniflare` (`8.21.0`). The pull request body names each item the check covers: - The override stays until both dependents use a patched version, and its location is "both `overrides` of the root `package.json`" (Tradeoffs and What changed). - `docs/architecture.md` still says "`ws` pinned to 8.23.1" in its debt table. The body names this stale row (Tradeoffs). - The moderate findings left in `minimatch` 11.0.9 and `@isaacs/nonrecursive-glob-match` are named by package (Tradeoffs). - The stricter `ws` 8.23.3 client behaviour is named as a tradeoff (Tradeoffs). The debt register row at `docs/architecture.md` line 339 is not updated in this change. The body says so, which meets the pass condition. Evidence: `git diff --name-status` for the range, the `package.json` and `package-lock.json` hunks, and the register text at lines 300–340.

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

- [ ] <!-- {"checkboxId": "6ba7b810-9dad-11d1-80b4-00c04fd430c8", "radioGroupId": "utg-output-choice-group-8247461226"} --> Commit to this branch
- [ ] <!-- {"checkboxId": "f47ac10b-58cc-4372-a567-0e02b2c3d479", "radioGroupId": "utg-output-choice-group-8247461226"} --> Create a new PR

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



Thanks for using [CodeRabbit](https://coderabbit.ai?utm_source=oss&utm_medium=github&utm_campaign=KaneNguyen03/poke-life&utm_content=114)! It's free for OSS, and your support helps us grow. If you like it, consider giving us a shout-out.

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
- **Branch**: [KaneNguyen03/deps-ws-pin](<https://github.com/KaneNguyen03/poke-life/tree/KaneNguyen03%2Fdeps-ws-pin>)
- **File**: [.coderabbit.yaml](<https://github.com/KaneNguyen03/poke-life/blob/db1973bc9be513d86cfaa166c8d433d59785e8bc/.coderabbit.yaml>)
- **Commit**: [db1973b](<https://github.com/KaneNguyen03/poke-life/commit/db1973bc9be513d86cfaa166c8d433d59785e8bc>)
- **Layers**: Repository YAML
- **Review profile**: CHILL
- **Plan**: Advanced
- **Run ID**: `35da323a-ad16-4249-870d-9cc553bf610b`

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture> Commits</strong></summary>
<dl>
<dd>
<br>

Reviewing files that changed from the base of the PR and between 3d159e96720511cec851cc503966e0406a75741f and db1973bc9be513d86cfaa166c8d433d59785e8bc.

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-minus-corner-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-minus-corner.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files ignored due to path filters: 1</strong></summary>
<dl>
<dd>
<br>

* `package-lock.json` is excluded by `!**/package-lock.json`, `!**/package-lock.json`

</dd>
</dl>
</details>

<details>
<summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files selected for processing: 1</strong></summary>
<dl>
<dd>
<br>

* `package.json`

</dd>
</dl>
</details>

**Included review availability:** This review used your included allowance. Your plan provides up to 1 included review per hour; 0 remain after this review.

</dd>
</dl>
</details>
</h6>

<!-- recent_review_end -->

## Comment 8247421636 at 2026-12-31T07:18:21Z

https://github.com/KaneNguyen03/poke-life/pull/114#issuecomment-8247421636

## Verification of db1973bc

Logs: [build-20261231T070809Z](https://github.com/KaneNguyen03/poke-life/tree/d3ab0ea63c4e97aee9aff908eef0765ed2865096/pr/114/db1973b/build-20261231T070809Z)

**Registry, `ws`.** 8.23.4 is npm's `latest`; there is no later 8.x. All four versions were published by `lpinca`, the package's only maintainer. None declares `preinstall`, `install` or `postinstall`, or a dependency.

| Version | Published (UTC) | `dist.integrity` |
| --- | --- | --- |
| 8.23.1 | 2026-11-27 18:19 | `sha512-1rzWDSN0NOi3tpwgHsQExjWRoKUGtjCkJ2gZRaaRtzhYLboMytOI9pj9PU7yCgY37auqdd4OyLofZDbkeuZmPA==` |
| 8.23.2 | 2026-12-09 20:45 | `sha512-k8Zc7HsqpROHbKpQHKLrwhmxCjtQjinQaM0+9KTmMvwl+kKvLKS3DZWvJYcBVcc1bRX0lo9T0zgVwmmclQ9V7g==` |
| 8.23.3 | 2026-12-16 10:50 | `sha512-ezVYJPCegmCKBHT601xMRCmEkPIfkpOPwDjbAtrqG2JTYl5BlJgC5EUDoHRCq81oSMoqA0Tr0S4pns1xtL+PSg==` |
| 8.23.4 | 2026-12-18 17:26 | `sha512-fCvBW950sCPQdxt9hnxMvBNfEuoVX+yoX47AfFV1lrNkH2UVa51ek9M44MbNYqJ8yL6akB3JNdzSYGjeDv3DMw==` |

**Release notes read** ([8.23.2](https://github.com/websockets/ws/releases/tag/8.23.2), [8.23.3](https://github.com/websockets/ws/releases/tag/8.23.3), [8.23.4](https://github.com/websockets/ws/releases/tag/8.23.4)). All list bug fixes only. 8.23.2 and 8.23.4 each fix two of the four advisories. 8.23.3 changes behaviour at the edges:
- The client aborts the handshake on an intermediate response, and on an invalid or repeated extension answer.
- The client honours `client_no_context_takeover` even when the server does not echo it.
- The server adds `Allow` to a 405 response and `Upgrade` to a 426 response.

**Diff.** `git diff --stat origin/main...HEAD`: `package.json` (4 lines) and `package-lock.json` (6 lines). Comparing every lockfile entry with `main`'s, 732 on each side, one differs: `node_modules/ws`, 8.23.1 to 8.23.4. Its integrity is the registry's, above.

**Audit**, `npm audit --omit=dev --audit-level=high`:
- `main` (3d159e96): exit 1. `ws 8.0.0 - 8.23.3`, high, with the four advisories; `engine.io-client`, high through it; two moderate. "4 vulnerabilities (2 moderate, 2 high)".
- This head: exit 0. "2 moderate severity vulnerabilities": `minimatch` 11.0.9 and `@isaacs/nonrecursive-glob-match`, both on `main` too.

**`npm ls ws`** after `npm ci` (both exit 0): one copy, 8.23.4, under `engine.io-client`, `engine.io`, `socket.io-adapter` and `miniflare`.

**Tests run locally**

| Run | Result | Opens a WebSocket |
| --- | --- | --- |
| `npm test -w @poke-life/web` | 648 passed | No: `realtime.test.ts` replaces `socket.io-client` with a fake |
| `npm test -w @poke-life/api` | 18 and 151 passed | No |
| `test:int`, `realtime.gateway.int.test.ts` and `chat.int.test.ts` only | 30 passed | Yes, 27 of the 30, with `ws` at both ends |
| A one-off probe of `miniflare` (in the logs) | exit 0 | Yes: a local worker echoed a short and a 200,000-character message |

No test in the repository covers `miniflare`, hence the probe.

**Guards**, each exit 0: `pr-title`, `plan-scope` ("Route: fix between plan PRs. 2 changed."), `harness-change` ("No harness files changed."), `no-env-files`, and gitleaks over the commit.

**CI on this head**, every job green:
- [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/52920888178): **[audit](https://github.com/KaneNguyen03/poke-life/actions/runs/52920888178/job/163840423731)**, api, build, e2e, lint, migrate-diff, typecheck, unit
- [planted defects](https://github.com/KaneNguyen03/poke-life/actions/runs/52920888175): planted-defects, planted-defects-db, planted-defects-e2e, planted-defects-v1, planted-runner-selftest, review-scorer-selftest
- [guards](https://github.com/KaneNguyen03/poke-life/actions/runs/52920888179): guards-selftest, harness-change, plan-scope, pr-title, secret-scan
- [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/52920888182), [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/52920888184), [agent-guard](https://github.com/KaneNguyen03/poke-life/actions/runs/52920888189), [docs-links](https://github.com/KaneNguyen03/poke-life/actions/runs/52920888196)
- [image, deploy-script](https://github.com/KaneNguyen03/poke-life/actions/runs/52920888187); `publish` is skipped on a pull request

**Not verified**
- I ran no real browser by hand on the live connection. CI's `e2e` job did in Chromium: 34 passed, with `tracking.spec.ts` and `chat.spec.ts` among them.
- `wrangler dev` and `wrangler deploy` were not run.
- npm's registry signatures were not checked.


## Comment 8247461226 at 2026-12-31T07:20:21Z

https://github.com/KaneNguyen03/poke-life/pull/114#issuecomment-8247461226

@coderabbitai review

