## Comment 8178634189 at 2026-12-29T07:53:05Z

https://github.com/KaneNguyen03/poke-life/pull/110#issuecomment-8178634189

<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- This is an auto-generated comment: rate limited by coderabbit.ai -->

> [!WARNING]
> ## Review limit reached
> 
> You've used all free OSS reviews for now. Wait for the free limit to reset to keep reviewing this public repository.
> 
> **Next included review available in 40 minutes.**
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
> - **Branch**: [KaneNguyen03/harness-workflows](<https://github.com/KaneNguyen03/poke-life/tree/KaneNguyen03%2Fharness-workflows>)
> - **File**: [.coderabbit.yaml](<https://github.com/KaneNguyen03/poke-life/blob/bed96433a3f5109e1f487f4c26d268dc546662aa/.coderabbit.yaml>)
> - **Commit**: [bed9643](<https://github.com/KaneNguyen03/poke-life/commit/bed96433a3f5109e1f487f4c26d268dc546662aa>)
> - **Layers**: Repository YAML
> - **Review profile**: CHILL
> - **Plan**: Advanced
> - **Run ID**: `ce597302-ea85-490a-8fe2-49b0e102c756`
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
> Reviewing files that changed from the base of the PR and between 01d86b60e550bc4f5307e2bd6a99870f56fb01b5 and bed96433a3f5109e1f487f4c26d268dc546662aa.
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
> * `.github/workflows/planted-defects.yml`
> * `.github/workflows/release.yml`
> * `.github/workflows/uptime.yml`
> * `evals/planted/README.md`
> * `scripts/guards/guards.test.mjs`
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
<summary><strong>Pre-merge checks: <sup><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-counter-failed-14-v2.svg" width="14" height="14" align="middle" alt="Failed" title="Failed"></picture></sup> 1</strong></summary>
<dl>
<dd>
<br>

<strong><sup><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-counter-failed-14-v2.svg" width="14" height="14" align="middle" alt="Failed" title="Failed"></picture></sup> Failed checks: 1 warning</strong>

| Check | Details |
| :- | :- |
| ![Warning](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-warning.svg)&nbsp;Technical Debt Is Declared | The pull request adds known limits that its body does not name. The body covers only its five own commits (bed9643 to 0e87424, relative to 01d86b6). The pull request head also carries 11 commits from …<br><br>**Resolution:** Choose one of two routes, then re-run the check. 1. Rebase or re-target the head branch so the pull request carries only its five commits (0e87424 to bed9643). The pull request would then change only `.github/workflows/planted-defects.yml`,… |

<details>
<summary><strong>Full details: Technical Debt Is Declared</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The pull request adds known limits that its body does not name. The body covers only its five own commits (bed9643 to 0e87424, relative to 01d86b6). The pull request head also carries 11 commits from 01d86b6 back to main (913215a) that are not on main: 29e9d49 to 01d86b6, covering `#107` and `#108`. Against main, the pull request changes 11 files (679 insertions, 43 deletions), including scripts/qa/*, docs/quality/README.md and evals/planted/README.md. The body's "Scope" section names only three workflows, one README sentence and the checks. It does not mention scripts/qa or docs/quality. The five commits' own debt is named in the body: the 200-issue limit, the unverified login form, the `--app` and `--search` trade-off, the pins that get no fix until changed, the 15 minutes a stuck job holds a runner, and the first live proof. I found no TODO, skip or weakened test in the five commits. The added docs/quality/README.md "Its limits" list (lines 82 to 98 at HEAD) records limits that a later change must pay for. None is named in the body: 1. A run killed outright leaves its temporary folder (about 46 MB, and about 440 MB in a save) for removal by hand (lines 84 to 85). 2. A re-run after its folder was saved stays empty (`pr/76/4153e81`, run 50539844264). Each `--all` asks again and exits 1 (lines 86 to 87). 3. A log holding a token value makes `save-log.sh` refuse the whole folder without naming the file (lines 88 to 90). 4. `--all` takes a folder saved since `#105` whose only empty log is a skipped run's, and commits a "never had a log" record (lines 91 to 92). 5. Two rebuilds at once are not safe (lines 93 to 94). 6. A commit with more than 100 runs fails its folder, because the run list is read as one page (line 95). 7. The rebuild reads `qa-logs` from the repository named by `GITHUB_REPOSITORY`, while `save-log.sh` pushes to `origin`. The two must be the same repository (lines 96 to 98). The criterion passes only when the body names each debt item with its location. Pointing to the docs does not satisfy it. Limits of this verdict: I did not read the `#107` and `#108` bodies or their review threads. I did not confirm whether the provider's diff base or file list matches this local history. The provider record gives the base as main, and git shows these commits are not on main.

**Resolution**

Choose one of two routes, then re-run the check. 1. Rebase or re-target the head branch so the pull request carries only its five commits (0e87424 to bed9643). The pull request would then change only `.github/workflows/planted-defects.yml`, `release.yml`, `uptime.yml`, `evals/planted/README.md` and `scripts/guards/guards.test.mjs`. Its body already names that debt, so the check would pass. The `#107` and `#108` commits would then go in their own pull requests. 2. Keep the eleven files in this pull request. Then add to the body's Tradeoffs or Scope a list of the seven limits above, each with its location (`docs/quality/README.md`, "Its limits", and the script it names). Also correct the "Scope" section so it covers `scripts/qa/*` and `docs/quality/README.md`.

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



Thanks for using [CodeRabbit](https://coderabbit.ai?utm_source=oss&utm_medium=github&utm_campaign=KaneNguyen03/poke-life&utm_content=110)! It's free for OSS, and your support helps us grow. If you like it, consider giving us a shout-out.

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

## Comment 8179134526 at 2026-12-29T08:14:12Z

https://github.com/KaneNguyen03/poke-life/pull/110#issuecomment-8179134526

Verification of `bed96433`, by the author. [Logs](https://github.com/KaneNguyen03/poke-life/tree/1843f7cb69036dd51adaeeff5a22c8c45189bbfc/pr/110/bed9643/build-20261229T081301Z).

**The uptime rule.** The step's own shell, on a second failure in a row, against a stand-in `gh` ([CI, 132 of 132](https://github.com/KaneNguyen03/poke-life/actions/runs/52476567722/job/162340665791), [the rules undone](https://github.com/KaneNguyen03/poke-life/blob/1843f7cb69036dd51adaeeff5a22c8c45189bbfc/pr/110/bed9643/build-20261229T081301Z/rules-undone.txt)):

| Open issues with the exact title | What the step did | With `main`'s line |
| --- | --- | --- |
| none | opened one | the same |
| a stranger's | opened one | **opened none** |
| a person's called `github-actions` (`is_bot` false) | opened one | **opened none** |
| another app's | opened one | **opened none** |
| its own, in each of the three login forms | took it, opened none | the same |
| its own and a stranger's older one | took its own | **named both** |
| its own and a stranger's newer one | took its own | **named both** |
| its own, closed | opened one | the same |
| its own under another title | opened one | the same |

The step adds to no issue and closes none, at this head as on `main`: while its issue is open it prints the number and fails the run, and a person closes it (`docs/runbook.md`).

**The author filter, on the real GitHub**, read only, `github/gh-aw`, whose own workflows open issues ([every number and author login](https://github.com/KaneNguyen03/poke-life/blob/1843f7cb69036dd51adaeeff5a22c8c45189bbfc/pr/110/bed9643/build-20261229T081301Z/author-filter.txt)):

| Command | Issues | By `app/github-actions` | By people |
| --- | --- | --- | --- |
| `gh issue list -R github/gh-aw --app github-actions --state open --limit 200` | 0 | 0 | 0 |
| `gh issue list -R github/gh-aw --state open --limit 200` | 200 | 187 | 13 |
| `gh issue list -R github/gh-aw --search 'author:app/github-actions' --state open --limit 200` | 200 | 200 | 0 |

A fourth call, `--state open --limit 5 --json number,author`, gave five issues of the app, each with `is_bot` true and the login `app/github-actions`. For people I read `is_bot` on this repository's pull requests instead: false on all 109.

**The tags** (27; [the runs](https://github.com/KaneNguyen03/poke-life/blob/1843f7cb69036dd51adaeeff5a22c8c45189bbfc/pr/110/bed9643/build-20261229T081301Z/ci-guards-selftest.txt)):

| Tags | `main` | This head |
| --- | --- | --- |
| `v1.2.3` `v0.0.1` `v10.20.30` `v0.0.0` `v1.0.10` | pass | pass |
| `v01.2.3` `v1.02.3` `v1.2.03` `v00.1.2` `v1.00.2` `v1.2.00` | **pass** | refused |
| the empty tag, `vnext` `v1` `v1.2` `v1.2.3.4` `v1.2.3-rc.1` `v1.2.3+1` `v1.x.3` `v1..3` `1.2.3` `V1.2.3` `version1.2.3` `v-1.2.3`, a space before, a space after, two lines | refused | refused |

**The pins** ([output](https://github.com/KaneNguyen03/poke-life/blob/1843f7cb69036dd51adaeeff5a22c8c45189bbfc/pr/110/bed9643/build-20261229T081301Z/pins.txt)):

| Action | Before | Version today | Commit id | Shown by |
| --- | --- | --- | --- | --- |
| `actions/checkout` | `v5` | `v5.1.0` | `fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09` | `gh api repos/actions/checkout/git/matching-refs/tags/v5` |
| `actions/setup-node` | `v5` | `v5.0.0` | `a0853c24544627f65ddf259abe73b1d18a591444` | `gh api repos/actions/setup-node/git/matching-refs/tags/v5` |

Each id is what a tag of the action's own repository names, and a fork cannot write that repository's tags. Both tags point at a commit directly (neither is annotated). The `typecheck` job of this same head, which still says `@v5`, downloaded the same two ids ([log](https://github.com/KaneNguyen03/poke-life/blob/1843f7cb69036dd51adaeeff5a22c8c45189bbfc/pr/110/bed9643/build-20261229T081301Z/ci-v5-in-another-workflow.txt)).

**The limit.** `planted-defects-e2e` ran its tier under the new limit: 2 min 44 s, 6 of 6 caught, the runner 106 s.

**CI.** Every job that ran is green ([list](https://github.com/KaneNguyen03/poke-life/blob/1843f7cb69036dd51adaeeff5a22c8c45189bbfc/pr/110/bed9643/build-20261229T081301Z/ci-jobs.tsv)); `publish` and CodeRabbit are skipped. Five `pr-guards` jobs also show a cancelled first run: the workflow cancels itself when the pull request is edited, and its second run is green.

**Local, exit 0:** the guards' self-test, the title, scope and harness-change guards, the docs' link check and its self-test, `v1-checks`, `infra/test`'s uptime and release tests (18 of 18), and Prettier on the five files, which parses the three workflows. **Local lint did not finish**: stopped at 590 s (exit 124) on a machine at load 25. CI's `lint` is green.

**Where the stand-ins are kinder than the real thing, and what closes each**

- The author's login and `is_bot`: read from the real `gh` 2.45, above. That this repository's job token acts as `github-actions[bot]`: read on the label events of #17, #40, #91 and #100. GitHub's GraphQL gives the bare `github-actions` on #91's.
- The order and the limit: the real `gh` sends `orderBy: CREATED_AT, DESC` and `states: OPEN` (read with `GH_DEBUG=api`). The stand-in does the same.
- `--app` and `--author app/…` return nothing in the stand-in, as `--app` did for real.
- The `jq` expression: the tests run it in `jq`. I also ran it once in `gh`'s own on seven made-up rows; it took the three it should.
- `git merge-base` always says yes in the tag table; `infra/test/release.test.mjs` covers the real one.

**Not verified:** which login form the runner's `gh` prints, and its version; that an issue this workflow opens is found by its next run (none was opened: the first real alert is the first live proof); a real tag through `publish`.


## Comment 8179208383 at 2026-12-29T08:17:16Z

https://github.com/KaneNguyen03/poke-life/pull/110#issuecomment-8179208383

@coderabbitai review

