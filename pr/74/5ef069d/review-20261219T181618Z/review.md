# Review 6425535833 on #74

- Reviewed commit: `5ef069d05b97243fc94e36461afec8f03f16bd83`
- Submitted: 2026-12-19T18:16:18Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/74#pullrequestreview-6425535833

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 5ef069d05b97243fc94e36461afec8f03f16bd83, run in one scratch clone (the head merged with `main` 905cfc5, a fast-forward) on the shared build host, with git 2.43.0.

**Pass with conditions.** The refresh fixes N1 at its cause and does not change what a planted run judges. I ran 13 scenarios on `main` and on the head, and the only verdict that changes is the stat-only one, which goes from `Command failed: git stash create` to CAUGHT. The new test fails for the right reason without the fix. One new sentence is false (S1). `scripts/guards/README.md:178` says a `v1-*` case comes from its plan PR. But the register sends three pending v1 cases to a harness PR, and 19 of the 21 on `main` came from PRs that are not plan PRs.

Logs: [qa-logs `pr/74/5ef069d/review-20261219T181300Z`](https://github.com/KaneNguyen03/poke-life/tree/792a88350706ad69bc5153053dad2afd7711c6bc/pr/74/5ef069d/review-20261219T181300Z). Its `README.md` indexes them, and `scripts/` holds the script that ran each step.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| N1, red on `main` | [`scripts/n1.sh`](https://github.com/KaneNguyen03/poke-life/blob/792a88350706ad69bc5153053dad2afd7711c6bc/pr/74/5ef069d/review-20261219T181300Z/scripts/n1.sh), 6 runs at 905cfc5: make `p13-fee-25000`'s defect, record it with `add-case.mjs` | 5 of 6: `Error: Command failed: git stash create`, then "was not caught as described", exit 1. Run 3 was CAUGHT because my own cleanup's refresh left a stat in the same second, which git reads as racily clean. Runs 4 to 6 wait 2.2 s first, and all three fail ([log](https://github.com/KaneNguyen03/poke-life/blob/792a88350706ad69bc5153053dad2afd7711c6bc/pr/74/5ef069d/review-20261219T181300Z/logs/10-n1-main.log)) |
| N1, green on the head | the same, 3 runs at 5ef069d | 3 of 3: `CAUGHT`, `saved …`, exit 0 ([log](https://github.com/KaneNguyen03/poke-life/blob/792a88350706ad69bc5153053dad2afd7711c6bc/pr/74/5ef069d/review-20261219T181300Z/logs/11-n1-head.log)) |
| Planted self-test | `node evals/planted/run.test.mjs` | 30/30, exit 0 ([log](https://github.com/KaneNguyen03/poke-life/blob/792a88350706ad69bc5153053dad2afd7711c6bc/pr/74/5ef069d/review-20261219T181300Z/logs/20-selftest-head.log)) |
| The same with `main`'s `lib.mjs` | `git show 905cfc5:evals/planted/lib.mjs > evals/planted/lib.mjs`, then the self-test | 29/30, `FAIL #73 N1` with `Error: Command failed: git stash create`, exit 1 ([log](https://github.com/KaneNguyen03/poke-life/blob/792a88350706ad69bc5153053dad2afd7711c6bc/pr/74/5ef069d/review-20261219T181300Z/logs/21-selftest-mainlib.log)) |
| Lint | `npm run lint` | exit 0 ([log](https://github.com/KaneNguyen03/poke-life/blob/792a88350706ad69bc5153053dad2afd7711c6bc/pr/74/5ef069d/review-20261219T181300Z/logs/41-lint.log)) |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 90/90 ([log](https://github.com/KaneNguyen03/poke-life/blob/792a88350706ad69bc5153053dad2afd7711c6bc/pr/74/5ef069d/review-20261219T181300Z/logs/40-guards.log), as for the next five rows) |
| Doc links | `node scripts/guards/doc-links.test.mjs`; `node scripts/guards/doc-links.mjs --list` | 15/15; 38 files, 224 relative links, exit 0 |
| Module table | `node scripts/guards/module-table.test.mjs`; `node scripts/guards/module-table.mjs` | OK, 15 rows |
| Title guard, base's copy | `pr-title.mjs` with the PR's title | `PR title ok`, exit 0 |
| Scope guard, base's copy | `plan-scope.mjs` with the PR's title, body and number | `Route: none needed (no product path changed).`, exit 0 |
| `harness-change`, base's copy | `harness-change.mjs` | lists the 5 files, exit 0; the PR is labelled `harness` |
| Secrets | `gitleaks git . --log-opts=905cfc5..5ef069d` (8.30.1) | 1 commit, no leaks; no `.env` tracked |
| Merge result | `git merge-tree --write-tree 905cfc5 5ef069d` | `d79e680`, which is the head's own tree |
| CI on 5ef069d | `gh pr checks 74`; the check-runs API | 22 of 22 pass: agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects (`57/57 caught`), planted-defects-db, planted-defects-v1, planted-runner-selftest (git 2.56.1, 30/30, `ok #73 N1`), pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit. CodeRabbit: completed, success |

### Item 2: the refresh cannot change a verdict

First, git's source. `git stash create` checks for changes once without refreshing the index (`check_changes_tracked_files`). It then refreshes and writes the index itself (`repo_refresh_and_write_index`) and checks again (`check_changes`). It exits 1 with no message when the two checks disagree. The lines are in `builtin/stash.c`: at v2.43.0, 1096, 1366, 1382 and 1483; at v2.56.1, 1241, 1524, 1540 and 1646 ([log](https://github.com/KaneNguyen03/poke-life/blob/792a88350706ad69bc5153053dad2afd7711c6bc/pr/74/5ef069d/review-20261219T181300Z/logs/05-git-stash-source.txt)). The PR runs that same refresh one step earlier. A content change therefore survives it, just as it survived `stash create`'s own refresh. Only the stat-only case changes.

I ran each scenario at `main`, then at the head, with `node evals/planted/run.mjs --only p13-fee-25000` ([`scripts/exp2.sh`](https://github.com/KaneNguyen03/poke-life/blob/792a88350706ad69bc5153053dad2afd7711c6bc/pr/74/5ef069d/review-20261219T181300Z/scripts/exp2.sh), [log](https://github.com/KaneNguyen03/poke-life/blob/792a88350706ad69bc5153053dad2afd7711c6bc/pr/74/5ef069d/review-20261219T181300Z/logs/50-item2-scenarios.log)). The "content change" turns `bowlFeeVnd: 30_000` into `3_0000` in `packages/domain/src/bowl.ts`. That is the same value at the same size, so the baseline passes. When the run sees the change, the defect no longer applies (STALE); when it doesn't see it, the case is CAUGHT.

| Scenario | `main` | head |
| --- | --- | --- |
| S0: clean tree | CAUGHT | CAUGHT |
| S1: uncommitted content change | STALE (the change is in the run) | STALE |
| S1b: content change plus a stat-only file | STALE | STALE |
| S2: stat-only (`touch -d` on `bowl.ts`) | `Error: Command failed: git stash create`, exit 1 | CAUGHT |
| S2b: `git apply` then `git apply -R` of the defect | CAUGHT in this batch (the same second as the last index write, so racily clean); `stash create` failed in the superseded batch 50b | CAUGHT |
| S3a: content change, `touch -r` back to the aged mtime, same size and inode | STALE (the ctime still shows the change) | STALE |
| S3b: the same with `core.trustctime false` | CAUGHT: the change is hidden from git itself, and `git status` is clean | CAUGHT, the same |
| S4: unmerged index (`UU bowl.ts`) | `stash create` fails: `bowl.ts: needs merge` | the same: the refresh fails and is ignored, then `stash create` fails as before |
| S5: the test file deleted | BASELINE_FAILS (the deletion is in the run) | BASELINE_FAILS |
| S6: an untracked failing test | CAUGHT (untracked files are not in the run) | CAUGHT |
| S7: `--regenerate p13-fee-25000 --from-worktree` (makeRun's `rev`) plus a stat-only file | CAUGHT | CAUGHT |
| S8: `index.lock` held, clean tree | CAUGHT | CAUGHT (the refresh fails silently) |
| S8b: `index.lock` held, plus a stat-only file | `stash create` fails | `stash create` fails |

In every run, the checkout's files hash the same before and after, and `git status` is the same. An uncommitted change is still taken into the run and left in place byte for byte. `git ls-files -s` is identical before and after on both refs, so the refresh writes stat data only. It writes the index of the worktree it runs in. Run in a linked worktree, it changed that worktree's index and not the main checkout's ([log](https://github.com/KaneNguyen03/poke-life/blob/792a88350706ad69bc5153053dad2afd7711c6bc/pr/74/5ef069d/review-20261219T181300Z/logs/43-linked-worktree-index.log)).

One difference a caller can see in a shared worktree: on a clean tree, the head now takes that worktree's `index.lock` on every run and rewrites `.git/index` with the same bytes (S0: same sha, new mtime). `main` left the index alone. A git command that needs the lock at that same moment gets `index.lock exists`. `git status` behaves the same way, except that it honours `GIT_OPTIONAL_LOCKS=0` and `update-index` does not. Nothing needs to change for that.

I kept two earlier batches but did not use them. Batch 50a ran `git status` before each run, and `git status` itself refreshes the index, so S2 on `main` passed. Batch 50b left stats in the same second as the index write.

### Item 3: the new test, and the mutation run

Each mutant went through `node evals/planted/run.test.mjs` ([`scripts/mutate.mjs`](https://github.com/KaneNguyen03/poke-life/blob/792a88350706ad69bc5153053dad2afd7711c6bc/pr/74/5ef069d/review-20261219T181300Z/scripts/mutate.mjs), [log](https://github.com/KaneNguyen03/poke-life/blob/792a88350706ad69bc5153053dad2afd7711c6bc/pr/74/5ef069d/review-20261219T181300Z/logs/31-mutants.log)):

| Mutant (`evals/planted/lib.mjs:294` unless named) | Result |
| --- | --- |
| refresh deleted | killed: 29/30, `FAIL #73 N1` |
| refresh moved after `stash create` | killed: `FAIL #73 N1` |
| `if (at)`, so a normal run skips the refresh | killed: `FAIL #73 N1` |
| refresh run in the run's scratch folder instead of the checkout | killed: `FAIL #73 N1` |
| refresh also run with a `rev` (`--from-worktree`) | survived (N3) |
| `git(` instead of `tryGit(`, so a failed refresh throws | survived (N3) |
| `-q` dropped | survived, equivalent: when there is a content change, `stash create` succeeds anyway |
| `--really-refresh` | survived, equivalent |
| `git status --porcelain` instead | survived, equivalent: `git status` refreshes the index |
| `git diff --quiet` instead | survived, equivalent: the porcelain `git diff` refreshes the index |
| `run.test.mjs:256` (`utimesSync`) removed, with `main`'s `lib.mjs` | 30/30: the planted stat is what makes the test fail, so the test is not circular |

So `#73 N1` fails for the right reason (`Command failed: git stash create`), and it catches the refresh being skipped or moved after the stash. I also made one break per job the PR touches ([log](https://github.com/KaneNguyen03/poke-life/blob/792a88350706ad69bc5153053dad2afd7711c6bc/pr/74/5ef069d/review-20261219T181300Z/logs/42-breaks.log)), and each one failed with exit 1: `planted-runner-selftest` with the refresh removed, `lint` with a changed file mis-formatted (Prettier), and `docs-links` with a dead link in a changed README.

### Item 4: the texts

- `scripts/guards/README.md:174-180`. Plan sections 16, 17, 19 and 21b (`docs/v2-plan.md:553, 577, 618, 683`) list `evals/planted/cases/p72-lint-module-edge-<folder>/{case.json,defect.patch}`, and `docs/process/plan-scope.json` has those two files under each section. Three claims in this bullet:
  - "the plan PR without it fails `planted-runner-selftest`": true. A `stats` folder without a case gives `FAIL #65 S1, #72 S1`, 29/30 ([log](https://github.com/KaneNguyen03/poke-life/blob/792a88350706ad69bc5153053dad2afd7711c6bc/pr/74/5ef069d/review-20261219T181300Z/logs/70-stale-claims.log), part B).
  - "the case alone in a harness PR is `STALE`": true for a patch that edits a file of the folder, as #73's review made it, but not for every patch (N1).
  - "A `v1-*` case comes from its plan PR": false (S1).
- `evals/planted/README.md:63-65` (#73's N3) matches `docs/v2-plan.md:558`: `<PR>` is the PR whose review asked for the case, here #72 S1.
- `evals/planted/README.md:111-113`: the four folders and their sections match the plan.
- `add-case.mjs:38` and `:84-86`: true. `add-case.mjs` takes only `p<PR>-` ids (`:33`), so its "or else in a harness PR" never has to cover a `v1-*` case.
- The two edits beyond the brief are true and needed, and neither widens scope. Dropping "names it under `## Scope`" was in #73's S1 fix list, and it is true now that `plan-scope.json` lists the two files. The `--pr` message follows N3.

### Item 5: scope and hygiene

- Scope: five harness files (`evals/planted/` and `scripts/guards/README.md`), labelled `harness`, with no product path.
- Body: 33 lines, with Why, What changed, Scope, Tradeoffs, Blast Radius and Verification in that order. Its figures match: 5 files, +29 −9; 30/30 and 29/30; 90/90; 38 files and 224 links; 22 of 22; 57/57.
- Comments: none added. `git diff 905cfc5 5ef069d | grep -E '^\+.*(//|/\*|#)'` hits three lines: two Markdown lines with `#72` and `#65`, and the test title `#73 N1`.
- No private detail appears in the diff or the body.

CodeRabbit reviewed this head on request at 17:24 UTC. It reported "No actionable comments were generated", and its 5 pre-merge checks passed. Its one "borderline point" repeats the author's claim that the new test passes on CI either way (see N4). There is nothing else to class.

## Should fix

**S1. `scripts/guards/README.md:178` says "A `v1-*` case comes from its plan PR (the next bullet)". That is false.**

- `docs/quality/v1-defects.md:17`, `:18` and `:39` (S6, S7 and M4, all pending) say that after a fix PR tags the test, "a harness PR then adds the planted case".
- 19 of the 21 `v1-*` cases on `main` were added by #21 and #37, neither of which carries a plan title. Only 2 came from plan PRs (#44 and #47). I found this with `git log --diff-filter=A` on each case, then `gh api repos/KaneNguyen03/poke-life/commits/<sha>/pulls` and a search of `docs/v2-plan.md` for each title:

  ```text
  #21 (no plan title): 17 cases   #37 (no plan title): 2   #44 (plan PR 8): 1   #47 (plan PR 11): 1
  ```

- The same bullet ends "a fix PR that tags a test leaves the case to a harness PR", which is exactly that route, so the bullet now contradicts itself. The text before this PR ("a planted case comes from a harness PR … The one exception is the next bullet") allowed both routes. The harness PRs that add the cases for S6, S7 and M4 will run into this.
- Fix: "A `v1-*` case comes from the plan PR that closes its defect (the next bullet), or from a harness PR after a fix PR tags its test (`docs/quality/v1-defects.md`)."

## Notes

**N1. `scripts/guards/README.md:177` says "the case alone in a harness PR is `STALE`, since the folder does not exist yet". That holds only when the patch edits a file of the folder.**

- I made a `stats` case whose `defect.patch` only adds `apps/api/src/modules/stats/qa-edge.ts` (`import '../orders/orders.module.js';`). It applies without the folder and is `CAUGHT`: `1:8 error Module "stats" may not import module "orders" (design §6.6) poke/module-boundaries`, exit 0 ([log](https://github.com/KaneNguyen03/poke-life/blob/792a88350706ad69bc5153053dad2afd7711c6bc/pr/74/5ef069d/review-20261219T181300Z/logs/70-stale-claims.log), part A).
- I narrowed the check to `eslint src/modules` in `apps/api`. That does not affect whether the patch applies.
- The bullet sends a builder to the route the sections list, so it sends no one to a refused route.
- If the line is touched: "a case whose patch edits the folder's files is `STALE` there".

**N2. The body's Tradeoffs section says the refresh "is skipped with `--rev`", but `run.mjs` has no `--rev` option.** makeRun's `rev` is set only by `--from-worktree` (`evals/planted/run.mjs:175`). The body should say "skipped with `--from-worktree`".

**N3. Two behaviours the body states are not pinned by any test: the skip when a `rev` is given, and the ignored refresh failure.** The mutants "refresh also run with a `rev`" and "`git(` instead of `tryGit(`" both survive at 30/30. Neither changes a verdict. S7 is CAUGHT on both refs. With an unmerged index (S4), the run fails at `stash create` on both refs with the same `needs merge`. A test is optional.

**N4. The author's verification comment says "On CI the new test passes either way, because CI never runs `add-case.mjs`". That is wrong: the test guards CI as well.**

- The test plants the stat itself (`evals/planted/run.test.mjs:256`), so it does not depend on `add-case.mjs`.
- CI's git is 2.56.1 (job log). Its `stash create` has the same two checks (`builtin/stash.c` lines 1646, 1241, 1524 and 1540 at v2.56.1).
- So without the fix, `#73 N1` would fail on CI too. This closes that "Not verified", and nothing needs to change in the PR.

## Not verified

- A run of git 2.56.1 itself. I read its source, not a binary, because installing git was not asked for.
- `npm run typecheck`, `npm test`, `npm run build`, `test:int` and e2e locally. The PR changes no file those commands compile or test, and CI's `typecheck`, `unit`, `build`, `api` and `e2e` jobs passed on the head. No live scenario applies to a harness PR; item 2's runs stand in for one.
- `npm install --package-lock-only` and `npm audit`. No package file changed, and CI's `audit` job passed.

## Verdict record

```json
{
  "verdict": "pass with conditions",
  "commit": "5ef069d05b97243fc94e36461afec8f03f16bd83",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "scripts/guards/README.md:178 says a v1-* case comes from its plan PR; the register sends S6, S7 and M4's cases to a harness PR, and 19 of 21 v1 cases came from harness PRs",
      "evidence": [
        { "file": "scripts/guards/README.md", "line": 178 },
        { "file": "docs/quality/v1-defects.md", "line": 18 },
        {
          "command": "git log --diff-filter=A per evals/planted/cases/v1-*/case.json, then gh api repos/KaneNguyen03/poke-life/commits/<sha>/pulls",
          "output": "#21 (no plan title): 17 cases, #37 (no plan title): 2, #44 (plan PR): 1, #47 (plan PR): 1"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "the STALE clause at scripts/guards/README.md:177 holds only for a patch that edits the folder's files; a new-file-only stats case is CAUGHT",
      "evidence": [
        { "file": "scripts/guards/README.md", "line": 177 },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/blob/792a88350706ad69bc5153053dad2afd7711c6bc/pr/74/5ef069d/review-20261219T181300Z/logs/70-stale-claims.log"
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "the body says the refresh is skipped with --rev; run.mjs has no --rev, makeRun's rev comes from --from-worktree",
      "evidence": [{ "file": "evals/planted/run.mjs", "line": 175 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "the skip with a rev and the ignored refresh failure are pinned by no test (two mutants survive); neither changes a verdict",
      "evidence": [{ "file": "evals/planted/lib.mjs", "line": 294 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "the author's comment says the new test passes on CI either way; git 2.56.1 has the same two checks, so it guards CI",
      "evidence": [{ "file": "evals/planted/run.test.mjs", "line": 256 }]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "five harness files labelled harness, no product path; the base's scope guard says Route: none needed; the two edits beyond the brief were asked by #73's S1 and N3"
    },
    "tests_added": {
      "result": "pass",
      "reason": "#73 N1 (evals/planted/run.test.mjs:253) pins the stat-only stash; the other changes are text"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's log and my run: with main's lib.mjs the self-test is 29/30, FAIL #73 N1, Command failed: git stash create, exit 1; 30/30 at the head"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the grep of added lines hits two Markdown issue numbers and a test title, no code comment"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks 8.30.1 on 905cfc5..5ef069d: no leaks; no .env tracked; nothing private in the diff or the body"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "item 2 stands in: 13 scenarios on main and the head, the same verdicts except stat-only (stash create error on main, CAUGHT on the head), the checkout's files and status unchanged"
    }
  }
}
```

Verdict: pass with conditions

