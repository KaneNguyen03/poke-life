## Comment 7867281823 at 2026-12-19T12:46:17Z

https://github.com/KaneNguyen03/poke-life/pull/72#issuecomment-7867281823

<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- This is an auto-generated comment: rate limited by coderabbit.ai -->

> [!WARNING]
> ## Review limit reached
> 
> You've used all free OSS reviews for now. Wait for the free limit to reset to keep reviewing this public repository.
> 
> **Next included review available in 29 minutes.**
> 
> [Check out review usage here](https://app.coderabbit.ai/dashboard/review-capacity?orgId=6cf402a2-3e8e-4422-96f3-9ed39d823d7f).
> 
> <details>
> <summary><strong>View limit details</strong></summary>
> <dl>
> <dd>
> <br>
> 
> **Limit details:** You’ve used the included review currently available.
> 
> [Learn how review limits work](https://docs.coderabbit.ai/management/rate-limits).
> 
> **Review configuration:**
> 
> <details>
> <summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/cog-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/cog.svg" width="16" height="16" align="absmiddle" alt=""></picture> Run configuration</strong></summary>
> <dl>
> <dd>
> <br>
> 
> - **Source mode**: Auto
> - **Repository**: [KaneNguyen03/poke-life](<https://github.com/KaneNguyen03/poke-life>)
> - **Branch**: [KaneNguyen03/harness-module-folders](<https://github.com/KaneNguyen03/poke-life/tree/KaneNguyen03%2Fharness-module-folders>)
> - **File**: [.coderabbit.yaml](<https://github.com/KaneNguyen03/poke-life/blob/f8681f9864e921a07a788ff669186016a17d072c/.coderabbit.yaml>)
> - **Commit**: [f8681f9](<https://github.com/KaneNguyen03/poke-life/commit/f8681f9864e921a07a788ff669186016a17d072c>)
> - **Layers**: Repository YAML
> - **Review profile**: CHILL
> - **Plan**: Advanced
> - **Run ID**: `41cd1e2a-192b-4e2d-b8da-b77f49f9a4bf`
> 
> </dd>
> </dl>
> </details>
> 
> <details>
> <summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture> Commits</strong></summary>
> <dl>
> <dd>
> <br>
> 
> Reviewing files that changed from the base of the PR and between ef6b8a9e11f0bc110aaf253198132bf75969d20d and f8681f9864e921a07a788ff669186016a17d072c.
> 
> </dd>
> </dl>
> </details>
> 
> <details>
> <summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files selected for processing: 5</strong></summary>
> <dl>
> <dd>
> <br>
> 
> * `docs/architecture.md`
> * `evals/planted/README.md`
> * `evals/planted/cases/p65-lint-module-edges-every-folder/case.json`
> * `evals/planted/run.test.mjs`
> * `evals/review/README.md`
> 
> </dd>
> </dl>
> </details>
> 
> </dd>
> </dl>
> </details>

<!-- end of auto-generated comment: rate limited by coderabbit.ai -->

<!-- pre_merge_checks_walkthrough_start -->

<details>
<summary><strong>Pre-merge checks: <sup><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-counter-passed-14-v2.svg" width="14" height="14" align="middle" alt="Passed" title="Passed"></picture></sup> 1</strong></summary>
<dl>
<dd>
<br>

| Check | Explanation |
| :- | :- |
| ![Passed](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-passed.svg)&nbsp;Technical Debt Is Declared | The check passes. The pull request body names each debt item this change adds, with its location. Scope: the PR's own commits (c7adce4, d7f4e75, a7fd1cd, f8681f9) touch five files: `evals/planted/run.… |

<details>
<summary><strong>Full details: Technical Debt Is Declared</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The check passes. The pull request body names each debt item this change adds, with its location. Scope: the PR's own commits (c7adce4, d7f4e75, a7fd1cd, f8681f9) touch five files: `evals/planted/run.test.mjs`, `evals/planted/cases/p65-lint-module-edges-every-folder/case.json`, `evals/planted/README.md`, `docs/architecture.md` and `evals/review/README.md`. This matches the body. The branch also carries earlier commits from other work, which are outside this PR. `origin/main` is an ancestor of HEAD, so the local base may be stale. I assessed the PR's own commits only. Debt items the change adds, and where the body names them: 1. **p65 weakened.** `catches` in `p65-lint-module-edges-every-folder/case.json` gains a second alternative. It matches a lint output that is exactly the `src/common` line. A lint run that refuses only `src/common` therefore passes p65. The body names this under "What changed" and in Tradeoffs ("The evidence branch accepts lint output that is exactly the `src/common` line and nothing else"). 2. **Presence-only test.** The new test in `run.test.mjs` checks that a case exists for each folder. It does not check that the case is `CAUGHT`. The body names this and points to `planted-defects` ("The check asks for a case, not that the case is `CAUGHT`; `planted-defects` proves that"). 3. **Later obligation.** Each later PR that adds a module folder must add a planted lint case. This applies to plan PR 16 and later. The body names it under "Blast Radius", with the `## Scope` entry and the `harness` label. 4. **Placement against the brief.** The check sits in the planted self-test, not `scripts/guards/guards.test.mjs` as the brief said. The body names this with its reason and location. 5. **Known gap restated.** A `lint` script that prints expected lines without running the rule is a gap. The body calls it "already a named gap". The gap is documented in the `docs/architecture.md` edges row, which the PR changes. This gap predates the PR. The body does not give the file path for it in that sentence, but the "What changed" section names that row. No TODO, FIXME, skip, `.only` or disabled-rule marker appears in the added lines. The change does not depart from `docs/v2-design.md` in any way I could find. The `docs/architecture.md` register rule says debt that outlives its PR gets a row. The check's criterion only requires the body to name the debt, so I have not treated the missing row as a failure.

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



Thanks for using [CodeRabbit](https://coderabbit.ai?utm_source=oss&utm_medium=github&utm_campaign=KaneNguyen03/poke-life&utm_content=72)! It's free for OSS, and your support helps us grow. If you like it, consider giving us a shout-out.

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

## Comment 7867350149 at 2026-12-19T12:51:28Z

https://github.com/KaneNguyen03/poke-life/pull/72#issuecomment-7867350149

## Verification at f8681f9

### The module-folder check, red then green (`node evals/planted/run.test.mjs`)

**Red**: a scratch `apps/api/src/modules/stats/stats.module.ts` that imports `../users/users.module.js`, with `poke/module-boundaries` switched off for `src/modules/stats/**` in `apps/api/eslint.config.js` (the review's N2-6b). `eslint src/modules/stats` exits 0 with the switch-off, and 1 with it removed (`2:29  error  Module "stats" may not import module "users" (design §6.6)  poke/module-boundaries`). The self-test, exit 1:

```
FAIL #65 S1: every module folder of apps/api has a lint case that plants an import its rule refuses there
AssertionError [ERR_ASSERTION]: apps/api/src/modules/stats: no planted lint case. A rule switched off for such a folder leaves every case caught. Add a case whose defect.patch adds an import under the folder that poke/module-boundaries refuses and whose catches names 'Module "<folder>" may not import' (evals/planted/README.md, "Every module folder has a lint case")
27/28 passed, scratch removed
```

**The remedy**: the same folder plus a scratch case (`job` `lint`, a patch adding `stats.module.ts`, `catches` naming `Module "stats" may not import module "users"`): exit 0, 28/28.

**Green on the head** (scratch removed): exit 0, `ok   #65 S1: …`, 28/28.

### p65's evidence line

Through `main`'s runner, the way CI calls it (`run.mjs --root . --head-cases evals/planted/cases --base ef6b8a9 --only p65-lint-module-edges-every-folder`), runner exit 0:

```
REDEFINED p65-lint-module-edges-every-folder: defect, check changed; this change touches only evals/planted/ and Markdown, so its own definition runs
baseline pass (96.3 s): npm run lint
CAUGHT   p65-lint-module-edges-every-folder (lint, exit 1, 104.9 s) 2:8  error  src/common may not import a module ("orders")  poke/module-boundaries
```

CI's `planted-defects` ([run 50489093825](https://github.com/KaneNguyen03/poke-life/actions/runs/50489093825)) prints the same line, `57/57 caught, 0 problems`. The p65 row of `results.md` in its artifact:

```
| p65-lint-module-edges-every-folder | 65 | `npm run lint` | CAUGHT | 18.5 | 2:8  error  src/common may not import a module ("orders")  poke/module-boundaries |
```

The new `catches` still needs all eleven lines. On that real lint log it matches; with any one of the eleven `poke/module-boundaries` lines removed, 0 of 11 cut logs match. The src/common line alone matches only as a whole line, never as a line inside lint's output.

### Local checks, at f8681f9

| Check | Exit |
| --- | --- |
| `npm run lint` | 0 |
| `node scripts/guards/guards.test.mjs` | 0 (90/90) |
| `node evals/planted/run.test.mjs` | 0 (28/28) |
| `node scripts/guards/doc-links.mjs` | 0 |
| `node scripts/guards/plan-scope.mjs --title … --body-file …` | 0 (no route: no product path) |
| `node scripts/guards/pr-title.mjs --title …` | 0 |
| `gitleaks git . --log-opts=origin/main..HEAD` | no leaks |

### CI at f8681f9: all 22 jobs pass

- [50489093776](https://github.com/KaneNguyen03/poke-life/actions/runs/50489093776): `api`, `audit`, `build`, `e2e`, `lint`, `migrate-diff`, `typecheck`, `unit`
- [50489093825](https://github.com/KaneNguyen03/poke-life/actions/runs/50489093825): `planted-defects`, `planted-defects-db`, `planted-defects-v1`, `planted-runner-selftest` (`ok   #65 S1`, 28/28), `review-scorer-selftest`
- [50489093897](https://github.com/KaneNguyen03/poke-life/actions/runs/50489093897): `guards-selftest`, `harness-change`, `plan-scope`, `pr-title`, `secret-scan`
- [50489093885](https://github.com/KaneNguyen03/poke-life/actions/runs/50489093885): `docs-links`; [50489093880](https://github.com/KaneNguyen03/poke-life/actions/runs/50489093880): `defect-register`; [50489093871](https://github.com/KaneNguyen03/poke-life/actions/runs/50489093871): `agent-guard`; [50489093853](https://github.com/KaneNguyen03/poke-life/actions/runs/50489093853): `qa-scripts`

CodeRabbit: skipped. `qa-review`: the coordinator sets it after the review.

### Not verified

- A real plan PR 16 adding `stats` with its own case. The scratch case above shows only that the check accepts one.
- I did not repeat the #65 review's N2-1 to N2-4 switch-off runs against the new `catches`. The cut-log test above covers the same effect: losing any one of the eleven lines.


## Comment 7867383642 at 2026-12-19T12:54:03Z

https://github.com/KaneNguyen03/poke-life/pull/72#issuecomment-7867383642

@coderabbitai review

