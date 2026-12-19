# Review 6425629218 on #74

- Reviewed commit: `46fa1c611f0a73c3d20e27e094650547d3842d82`
- Submitted: 2026-12-19T18:35:21Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/74#pullrequestreview-6425629218

Independent QA review (closing confirmation) by a Claude Opus 5.5 agent working for Kane, of commit 46fa1c611f0a73c3d20e27e094650547d3842d82, run in one scratch clone (the head merged with `main` 905cfc5, a fast-forward) on the shared build host.

**Pass.** S1 of [my review at `5ef069d`](https://github.com/KaneNguyen03/poke-life/pull/74#pullrequestreview-6425535833) is fixed in the wording I gave. Nothing else changed, and CI is green on every job. One new gap is a Note (N1), and it is a gap in my own wording: the sentence now names two routes for a `v1-*` case. 10 of the 21 cases on `main` came by a third route. CodeRabbit found a pending case that needs it too: M4's CORS case.

Logs: [qa-logs `pr/74/46fa1c6/review-20261219T183346Z`](https://github.com/KaneNguyen03/poke-life/tree/b32f6f72efa97a17c6379460bfe57bc1e10fca64/pr/74/46fa1c6/review-20261219T183346Z). Its `README.md` indexes them.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| What changed since `5ef069d` | `git diff --numstat 5ef069d 46fa1c6`; `git diff --word-diff=plain` | one file, `scripts/guards/README.md`, +4 −3. The word diff changes only the `v1-*` sentence, and the rest of the bullet is rewrapped ([log](https://github.com/KaneNguyen03/poke-life/blob/b32f6f72efa97a17c6379460bfe57bc1e10fca64/pr/74/46fa1c6/review-20261219T183346Z/logs/10-checks.log), as for the rows below up to "Added comments") |
| The remedy | `scripts/guards/README.md:178-179` | word for word S1's fix: "A `v1-*` case comes from the plan PR that closes its defect (the next bullet), or from a harness PR after a fix PR tags its test (`docs/quality/v1-defects.md`)." |
| Prettier | `npx --no-install prettier --check scripts/guards/README.md` | exit 0 |
| Doc links | `node scripts/guards/doc-links.mjs --list` | 38 files, 224 relative links, exit 0 |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 90/90, exit 0 |
| Title, scope and harness guards, base's copies | `pr-title.mjs`; `plan-scope.mjs` with the current body; `harness-change.mjs` | `PR title ok`; `Route: none needed (no product path changed).`; the 5 files; each exit 0 |
| Secrets | `gitleaks git . --log-opts=905cfc5..46fa1c6` (8.30.1) | 2 commits, no leaks; no `.env` tracked |
| Merge result | `git merge-tree --write-tree 905cfc5 46fa1c6` | `8458a38`, the head's own tree |
| Added comments | `git diff 5ef069d 46fa1c6 \| grep -E '^\+.*(//\|/\*\|#)'` | none |
| CI on 46fa1c6 | the check-runs API ([log](https://github.com/KaneNguyen03/poke-life/blob/b32f6f72efa97a17c6379460bfe57bc1e10fca64/pr/74/46fa1c6/review-20261219T183346Z/logs/02-check-runs-46fa1c6.tsv)) | 22 of 22 pass: agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit. The five `pr-guards` jobs also show as cancelled in run 50522886555, which run 50522897425 superseded 6 s later, and every job in that later run passed. CodeRabbit: completed, success |
| Body | `gh pr view 74 --json body` | 34 lines, with Why, What changed, Scope, Tradeoffs, Blast Radius and Verification in that order; the S1 line states the new rule |

### The sentence against the register and the history

Against `docs/quality/v1-defects.md`, which has 14 pending rows:

- S6, S7 and M4's signing part name a fix PR, then a harness PR: this matches the new sentence.
- The other 11 rows name their plan section: this matches.
- M4's CORS part fits neither route (N1).

Against the 21 `v1-*` cases on `main` ([log](https://github.com/KaneNguyen03/poke-life/blob/b32f6f72efa97a17c6379460bfe57bc1e10fca64/pr/74/46fa1c6/review-20261219T183346Z/logs/21-v1-case-history.log)):

- 2 came from plan PRs that closed their defect (#44 and #47): this matches.
- 9 came from harness PR #21 after fix PR #29 tagged their tests. #29 merged on 30 Nov and #21 on 2 Dec, and #29 first added the tags C1, D5, M3, S2, S4 and S5. This matches.
- 10 came from harness PRs #21 and #37 whose check is a harness script, added together with the case: `scripts/guards/v1-checks.mjs` for C5, C6, D3, D7, M5, M6 and S8 (two cases), and `no-exists-only-tests.mjs` for M1 (two cases) ([log](https://github.com/KaneNguyen03/poke-life/blob/b32f6f72efa97a17c6379460bfe57bc1e10fca64/pr/74/46fa1c6/review-20261219T183346Z/logs/20-v1-static-cases.log)). These fit neither route (N1).

### CodeRabbit

CodeRabbit reviewed this head at 18:30 UTC. Its 5 pre-merge checks passed, and it left one inline comment on `scripts/guards/README.md:178-179`: "Permit cases for tests already tagged by a plan PR". I class it as valid, and as a Note, part of N1:

- `[v1:M4]` was first added by plan PR 9a (#32, merged 2026-11-30) in `apps/api/src/app.setup.int.test.ts:57`.
- There is no `v1-m4` case on the head.
- `docs/quality/v1-defects.md:39` says the CORS part "still needs its db-tier case".

## Notes

**N1. `scripts/guards/README.md:178-179` names two routes for a `v1-*` case, and a third route exists, both in the history and for one pending case. This gap is in the wording I proposed for S1.**

- In the history, 10 of the 21 cases on `main` came from a harness PR that added the case together with its harness check (`v1-checks.mjs`, or the M1 guard).
- M4's CORS case is pending, and its test was already tagged by plan PR 9a, which has merged. So that case will come from a harness PR that follows no fix PR.

No guard enforces the sentence. A harness PR that adds only case files gets `Route: none needed`, so no route is refused, and `docs/quality/v1-defects.md:39` tells that builder what the case needs.

Fix, if the line is touched again: "A `v1-*` case comes from the plan PR that closes its defect (the next bullet), or else from a harness PR (`docs/quality/v1-defects.md`)". The bullet's last clause already explains the fix-PR case.

**N2. The body's Verification line 30 still says "CodeRabbit skipped".** CodeRabbit reviewed `5ef069d` on request, with no actionable comments, and reviewed `46fa1c6` with one comment (N1). The line should say that.

My Notes N1 to N4 at `5ef069d` stay as the author left them. None of them holds the merge.

## Not verified

- I did not repeat the N1 red and green runs, item 2's scenarios or the mutation run. `git diff 5ef069d 46fa1c6 -- evals` is empty, so the code these covered is the same, and CI's `planted-runner-selftest` and `planted-defects` passed on this head.

## Verdict record

```json
{
  "verdict": "pass",
  "commit": "46fa1c611f0a73c3d20e27e094650547d3842d82",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "the v1-* sentence names two routes; 10 of 21 cases on main came with a harness check, and M4's CORS case (tagged by plan PR 9a) will come from a harness PR with no fix PR",
      "evidence": [
        { "file": "scripts/guards/README.md", "line": 178 },
        { "file": "docs/quality/v1-defects.md", "line": 39 },
        { "file": "apps/api/src/app.setup.int.test.ts", "line": 57 }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "the body's Verification still says CodeRabbit skipped; it reviewed both heads on request",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "since 5ef069d only scripts/guards/README.md changed, in the S1 sentence; the base's scope guard says Route: none needed"
    },
    "tests_added": {
      "result": "pass",
      "reason": "#73 N1 is unchanged since 5ef069d and passed in CI's planted-runner-selftest on 46fa1c6; the new commit changes only Markdown"
    },
    "failing_first": {
      "result": "pass",
      "reason": "shown at 5ef069d (29/30 FAIL #73 N1 with main's lib.mjs, 30/30 with the fix); the code is the same at 46fa1c6"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the grep of the lines added since 5ef069d finds nothing"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks 8.30.1 on 905cfc5..46fa1c6: 2 commits, no leaks; no .env tracked"
    },
    "live_scenario": {
      "result": "n/a",
      "reason": "no code changed since 5ef069d, where 13 planted-run scenarios on main and the head stood in for it"
    }
  }
}
```

Verdict: pass

