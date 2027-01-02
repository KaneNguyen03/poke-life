---
name: review-pr
description: Independent QA review of one poke-life pull request - repeat the verification in a fresh clone, break the code on purpose to test the tests, rank findings Blocker / Should fix / Note, post one review ending in its verdict line, and keep the evidence. Use when asked to review, QA or re-review a PR.
---

# Review one PR

You did not write this PR and you do not change its branch. You find what is wrong before it
merges, and you leave evidence anyone can re-run. The bar is the plan, the design and what the PR
body claims; add no bar of your own.

## 0. Set up, independently

Agents share this host and its `/tmp`. Make your folder and clone only with
`scripts/qa/scratch.sh`, and remove them only with it (step 7):

```sh
n=<PR number>; gh pr view $n --json headRefOid --jq .headRefOid
scripts/qa/scratch.sh new <full head SHA>
```

It prints `folder <path>`, `clone <path>/clone`, the head, the merge and the clone's database
project. `<scratch>` below is that folder, written out in full in every command (a tool shell keeps
no variables between calls). The clone is the head **merged with `origin/main`**: you check what
would land, and `npm run dev:env` and `npm run db:destroy` exist even on a head older than #24. If
the merge conflicts, the script removes what it made and stops: the review is "merge `main` first",
with the conflicting files it printed. Add `--no-merge` only for a check about the head alone (for
example, whether CI's result on the head can be reproduced); a head older than #24 then has no
database of its own, so start none in it. `mkdir -p <scratch>/logs`; every command's output goes
there.

Never review in the author's worktree. Write the reviewed commit in full at the top of the review.
Re-read the head at the end; if it moved, say so and review the new head or stop.

## 1. Read

The PR body, its plan section, every design § it cites, the earlier reviews on this PR and the
author's answers (`gh pr view $n --comments`), and the reviews of the PRs it builds on. If the PR
has the `harness` label, note which checks it changes: step 4 applies to them.

## 2. Repeat the verification

- On the clean clone: `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`,
  then `npm run lint` again (build output must not fail lint, #12 B1). From PR 3 on,
  `npm run test:int -w @poke-life/api` with your own database.
- Every check the plan's Verification lists, with its exact inputs.
- The live scenario, with the skill `run-live-scenario` (checklist `live_scenario`).
- **Tests added** (checklist `tests_added`): each behaviour the PR adds or changes has a test in
  this PR that would fail without it. `n/a` only when the PR changes no code.
- **Failing first shown** (checklist `failing_first`): the author's log shows each new test failing
  on the code before the change, then passing (the change, the command, its exit code and the
  line of output). `n/a` only when no test was added.
- **A fix adds the case for its bug** (checklist `regression_case`): on a PR whose `plan-scope`
  log prints `Route: fix`, a new folder under `evals/planted/cases/` puts the bug back. A new case
  runs with its own definition, so read its `case.json`: `check.command` runs what the CI job it
  names runs, and `catches` names the fix's new test. The case is `CAUGHT` in this PR's own run of
  the job of its tier: `planted-defects` (no `tier`), `planted-defects-db` (`db`) or
  `planted-defects-v1` (`v1`). Name that run in words or by its GitHub URL, never by a `qa-logs`
  path. No new case and no reason for none in the PR body is a Blocker; with a reason, `n/a`
  quoting it. `n/a` on every PR that does not take the fix route.
- `gh pr checks $n`: CI ran on this head and every job passed. Read the logs of the jobs that
  matter, do not trust the green tick alone.

## 3. Check against the plan and the design, not against the code

Write down what the design says (the table, the limits, the rule) **before** reading the code, then
compare cell by cell. #13's review derived all 108 transition triples from §5.4 this way.
Check the scope: `node scripts/guards/plan-scope.mjs --pr $n`. Every path outside the section must
have a reason in `## Scope` that holds.

## 4. Break it on purpose

This is the step that found the real defects on #12, #13 and #14. Make each change in the clone,
one at a time, run the command CI runs, record the exit code, revert. Push nothing.

- **Each CI job the PR touches can fail**: one break per job (an unused variable for `lint`, a
  type error for `typecheck`, a failing assertion for `unit`, a broken import for `build`, a dropped
  constraint for `api`). A job that stays green on its own break is a Blocker.
- **Mutation run over the new logic**: at least 10 single changes (a limit ±1, a flipped condition,
  a dropped row of a table, a removed `await`, a widened CHECK). List each as killed or survived. A
  survivor means a rule no test pins: a Should fix, or a Blocker when it is a rule the plan names.
- **Circular tests**: does a test read its expected value from the code under test?
- **Harness PRs** (label `harness`): run the changed check's own self-test and break the check
  itself (make it pass something it must refuse). A change to a check path is not trusted until
  that path ran on this head.

Keep every break in your log: the change, the command, its exit code and the line of output that
shows the catch, so the author and the next reviewer can replay it.

**Record what CI caught.** Each break that a CI job's command caught and no case covers yet
becomes a planted case once this PR has merged: before that, the code it breaks is not on `main`,
so the case has nothing to apply to. Then, in one small harness PR from that day's `main`, make
each break again and record it (`evals/planted/README.md`, "Adding a case"), adding `--tier db`
when its check needs the database:

```sh
node evals/planted/add-case.mjs --id p<n>-<short-name> --pr <n> \
  --review <your review's link> --finding "<the finding or the break, as the review says>" \
  --defect "<what the break does>" --job <the CI job> --check "<the command that job runs>" \
  --catches "<the failing test or message, as the job prints it>"
```

## 5. Merge result and hygiene

- `git merge-tree --write-tree origin/main HEAD` equals the tree you tested, or say what differs.
- Secrets (checklist `no_secrets`): `gitleaks git . --log-opts="origin/main..HEAD"`; no `.env` tracked.
- Lockfile in sync (`npm install --package-lock-only` changes nothing); `npm audit --omit=dev`.
- Comments (checklist `no_comments`): `git diff origin/main...HEAD | grep -E '^\+.*(//|/\*|#)'`. Each added code comment that is
  not a licence header; a dependency, platform, vendor or protocol rule with its link; a justified lint suppression; a doc comment on a public API; an issue or RFC link is a Should fix, with its file and line (`AGENTS.md`, Rules).

## 6. Write the review

One review comment, in this order:

1. The first line, in this form (the QA log counts only a review that opens with
   `Independent QA review`, posted from the owner's account):
   `Independent QA review by a Claude <model> agent working for Kane, of commit <full SHA>, run in <where>.`
   A re-review opens with the same words: a review that opens `Independent QA re-review` is not
   counted, archived or checked.
2. The verdict and one sentence why, in prose.
3. **What I ran**: a table of check, command, result. The break table and the mutation list with
   killed/survived.
4. **Blockers**: must change before merge. **Should fix**: should change on this PR, or the PR it
   names. **Notes**. Each finding: what is wrong, `file:line`, the command that shows it with its
   output, and a fix. Number them (B1, S1, N1) so the author can answer each.
5. **Not verified**: what you could not check, and why.
6. **The verdict record**: one fenced `json` block, with only blank lines between it and the last
   line. A `json` block earlier in the review is evidence, not the record.
7. **The last line**, alone, with nothing after it (no signature, no attribution), exactly one of:

```text
Verdict: pass
Verdict: pass with conditions
Verdict: fail
```

That line is the verdict and nothing else is. The QA log (`scripts/qa/qa-log.mjs`) is built from
it, so a verdict given in any other form is not recorded as one.

The record states the same review for a machine, with these keys and no other:

```json
{
  "verdict": "pass with conditions",
  "commit": "<the full SHA of the first line>",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "one line",
      "evidence": [{ "file": "scripts/qa/qa-log.mjs", "line": 12 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "every path is in the plan section" },
    "tests_added": { "result": "pass", "reason": "..." },
    "failing_first": { "result": "pass", "reason": "..." },
    "no_comments": { "result": "pass", "reason": "..." },
    "no_secrets": { "result": "pass", "reason": "..." },
    "live_scenario": { "result": "n/a", "reason": "..." },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request" }
  }
}
```

- `verdict` is the last line's; `commit` is the first line's.
- One finding per numbered finding. `severity` is `blocker`, `should-fix` or `note`, and the id
  starts with `B`, `S` (or `SF`) or `N` to match. Each blocker and should-fix has evidence:
  `{ "file", "line" }`, `{ "link" }` (an `https` log link) or `{ "command", "output" }`. A note
  may have none (`[]`). A `file` is a path with no space and a `line` of 1 or more; a finding
  about a whole file, with no line to name, takes `{ "command", "output" }` instead.
- Each checklist item is `pass`, `fail` or `n/a` with a reason. `scope`, `no_comments` and
  `no_secrets` are never `n/a`: you run them on every PR. `regression_case` is `n/a` on a PR that
  does not take the fix route.
- `pass` has no blocker and no checklist `fail`; `pass with conditions` has a should-fix and no
  blocker; `fail` has a blocker.

Check it, and post only when it exits 0 with one `ok` line:

```sh
node scripts/qa/review-verdict.mjs <scratch>/review.md
```

`gh pr review $n --comment --body-file <scratch>/review.md`. Never `--approve`, never
`--request-changes`, never merge. The workflow `review-verdict` (`.github/workflows/review-verdict.yml`)
then checks the posted review with the base commit's validator. If it fails, post a corrected
review: it checks a review when it is submitted, not when it is edited.

**Your pass is the verdict line in your review, and nothing else.** `main` requires a commit status
named `qa-review` (decision 11). Only the coordinator sets it, from another machine, after reading
your verdict. You never set a commit status or a check run (`AGENTS.md`, Rules).

## 7. Keep the evidence

Wait until every workflow run on the reviewed commit has ended
(`gh run list --commit <sha> --limit 1000` shows none `in_progress` or `queued`): until then
`archive-review.sh` saves nothing and exits 1.
Your review's own `review-verdict` run appears some seconds after the post: look for it in that
list before you take the runs as ended.

```sh
n=<PR number>; head=<full head SHA>
id=$(gh api --paginate repos/KaneNguyen03/poke-life/pulls/$n/reviews \
  --jq '.[] | select(.user.login == "KaneNguyen03" and (.body | startswith("Independent QA review"))) | .id' | tail -n 1)
scripts/qa/archive-review.sh $n $id
scripts/qa/save-log.sh <scratch>/logs "pr/$n/${head:0:7}/review-$(date -u +%Y%m%dT%H%M%SZ)"
```

`archive-review.sh` keeps the review, the PR comments posted after the newest earlier review,
whoever wrote it, up to this one, and the log of every CI run on the reviewed commit, each read
from the run's log zip, on `qa-logs`. Two kinds of log are not kept: for one that would be saved as
more than 100 MiB, `run-<id>.log` holds one line with the run, the size and the limit; for one
GitHub no longer has (HTTP 410), it holds `log expired`. A run with no log, such as a skipped one,
leaves an empty file. Any other log that cannot be read, or a folder that `save-log.sh` refuses (a
secret found, a scan over 120 s), stops the whole archive: nothing is saved.

The QA log is regenerated from GitHub on every merge to `main`, from your review and its verdict
line; never write a row in it.

Clean up: stop every process you started, then `scripts/qa/scratch.sh clean <scratch>`. It runs
`npm run db:destroy` in each clone in that folder (only this clone's container and volume), then
removes the folder. It refuses a folder it did not make; never remove one yourself.

## Report to the coordinator

Three sentences: the verdict and the reviewed commit, the findings that block or condition the
merge, and what you could not verify. Link the review and the logs.
