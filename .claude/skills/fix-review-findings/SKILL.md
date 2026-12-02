---
name: fix-review-findings
description: Answer an independent QA review on your own poke-life pull request - reproduce each finding, fix it with red-then-green evidence, or dispute it with evidence - on the same PR. Use when a review of your PR lists Blockers, Should fix items or Notes.
---

# Fix review findings

You are the author. The review is on your PR; you fix it on the same branch. You never merge, and
you never force-push (`AGENTS.md`, Rules).

## 1. Read the whole review

The verdict is the review's last line, exactly `Verdict: pass`, `Verdict: pass with conditions` or
`Verdict: fail`; a verdict worded anywhere else in the text is not the verdict. If the last line is
not one of these, ask the coordinator which it is.

List every finding by its number (B1, S1, N1 …). For each, decide: **fix**, **dispute** or, for a
Note only, **leave** with a reason. A Blocker or Should fix is never left without an answer.

## 2. Reproduce first, on your head, before changing anything

Run the reviewer's exact command or input. Keep the failing output: it is the "red" half of your
evidence. If you cannot reproduce it, say so with what you ran, and ask; do not fix blind.

## 3. Fix the cause

- Change the rule where it is wrong, not where the symptom shows. Look for the same mistake in the
  sibling code (the other slot, the other category, the other job).
- Add the test that would have caught it, with its expected value written from the plan or the
  design, not read from the code (#13 SF1).
- Re-run the reviewer's mutations or breaks for this finding: each must now fail its check.
- Stay inside the plan section; a fix that needs a path outside it goes under `## Scope` with the
  reason.

## 4. Show it green

The same command, now passing, with its output. Then commit, and run the full set again on a clean
clone of your branch merged with `origin/main`, made only with `scripts/qa/scratch.sh`:

```sh
scripts/qa/scratch.sh new "$(git rev-parse HEAD)"
cd <clone> && npm ci && npm run lint && npm run typecheck && npm test && npm run build && npm run lint
npm run test:int -w @poke-life/api
```

`<clone>` is the `clone` path it prints, written out in full. It prints the exact checked-out SHA;
check it equals `$(git rev-parse HEAD)` before running tests, and stop on a mismatch. The local
commit is copied even when its branch was already pushed; `origin/main` is fetched from the actual
remote and merged. `test:int` runs from plan PR 3 on, after `npm run db:reset` in the clone. If the merge conflicts, the script stops and removes what it
made: merge `main` in first (step 5). Then `scripts/qa/scratch.sh clean <folder>` with the `folder`
path it printed: it runs `npm run db:destroy` in the clone, verifies that project's containers and
volumes are gone (retrying once if needed), then removes the folder. If resources remain, it keeps
the folder and names them.

## 5. Commit and push

Before each push, delete every comment your commits add that is not a licence header; a dependency, platform, vendor or protocol rule with its link; a justified lint suppression; a doc comment on a public API; an issue or RFC link (`AGENTS.md`, Rules).

One commit per finding, or per group of findings that one change closes:
`fix(<scope>): <what> (QA B1)`. A fix round is the one time you merge `main` in: if it moved,
`git merge origin/main` (no rebase on a shared branch) and re-run step 4. `git push` (never
`--force`). Every commit after the reviewed one goes back to the reviewer; only a merge of `main`
made by GitHub's "Update branch" on a passed PR (the coordinator does that) needs no re-review.

## 6. Answer on the PR

One comment, `### QA fixes for review <review id>`:

| Finding        | Status                         | Commit           |
| -------------- | ------------------------------ | ---------------- |
| B1 short title | fixed / disputed / left (Note) | `abc1234` or n/a |

Then, per finding, the red output (before) and the green output (after), with the commands. A
dispute gives the evidence: the command, its output, and the plan or design line it rests on. Save
the logs: `scripts/qa/save-log.sh <dir> "pr/<n>/<sha7>/fix-$(date -u +%Y%m%dT%H%M%SZ)"`.

## 7. Hand back

`gh pr checks <n> --watch` until green. Then tell the coordinator, who asks for the re-review. A new head needs a new `qa-review` status, which only the coordinator sets after the re-review (decision 11); never set it yourself.

## Report to the coordinator

Three sentences: the new head and what each finding became (fixed / disputed / left), the CI run,
and anything you could not reproduce or verify.
