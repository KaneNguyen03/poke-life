---
name: build-plan-pr
description: Build one pull request of the poke-life v2 plan (docs/v2-plan.md), from branch to green CI, with the evidence QA needs. Use when asked to build, implement or open "plan PR <n>" or a section of the plan.
---

# Build one plan PR

The coordinator's brief gives the plan PR number and anything unusual. Everything else is here.
You build exactly one section of `docs/v2-plan.md` and open one pull request. You never merge,
deploy, approve, set a commit status or change repository settings (`AGENTS.md`, Rules).

## 1. Read before writing code

- `AGENTS.md`, the plan's "Rules for every PR", and your section: **May touch**, **Change**,
  **Verification** (unit and live). Read every design § it cites, in `docs/v2-design.md`.
- Earlier reviews of the PRs you build on (`gh pr view <n> --comments`): their Notes often say
  what your PR must do (for example #13's review: "PR 6 must include archived ingredients").

## 2. Branch

```sh
git fetch origin && git worktree add ../pr<id>-<slug> -b KaneNguyen03/pr<id>-<slug> origin/main
```

`<id>` is the plan's PR id (`4b`, `5`); `<slug>` is two to four words of its title in kebab case
(`demo-sandboxes`). If your section depends on a plan PR that has not merged yet, ask the
coordinator whether to wait or to branch from that PR's branch; do not guess.

The PR title is **exactly** the plan's title for your section. CI maps the PR to its section by
that title (`plan-scope`); a near-miss title takes no route and fails.

## 3. Build inside the section

- Make one scratch folder with `scripts/qa/scratch.sh new` and note the `folder` it prints;
  `<scratch>` below is that path, written out in full in each command. Agents share `/tmp` on this
  host: make and remove scratch folders and clones only with that script.
- Touch only the section's paths. A test beside a listed file (`x.test.ts` next to `x.ts`)
  counts as listed. Anything else needs its reason, with the path in backticks, under `## Scope`
  in the PR body. Check before you push:
  `node scripts/guards/plan-scope.mjs --title "<title>" --body-file <scratch>/body.md --base origin/main`.
- Tests take their expected values from the plan and the design, written as literals. **Never read
  limits, tables or fees from the code under test** (#13's first head did, and five wrong limits
  passed every test).
- Each test the plan names exists, with a name a reader can match to the plan's sentence.
- Packages resolve from source (`@poke-life/source`); nothing may need a build before lint,
  typecheck or test (#12 B2).

## 4. Prove the tests can fail

For each new rule, change the code once in a way the rule forbids, run the test, see it fail, and
revert. Keep the commands and exit codes for the PR comment. The reviewer will do the same; a
survivor costs a review round.

## 5. Verify like CI, on a clean tree

Commit first; `scratch.sh new "$(git rev-parse HEAD)"` clones this exact local commit, merged with
the current `origin/main`.

```sh
scripts/qa/scratch.sh new "$(git rev-parse HEAD)"
cd <clone> && npm ci
npm run lint && npm run typecheck && npm test && npm run build
npm run lint
npm run test:int -w @poke-life/api
```

`<clone>` is the `clone` path it prints. Check that `head` equals `$(git rev-parse HEAD)` before
running tests; if it does not, stop. If the merge conflicts, the script stops and removes what it
made: merge `main` into your branch (step 7) and run this again. The clean clone has no `dist/`
and no stale files. Lint runs again after the build, because build output must not fail lint
(#12 B1). `test:int` runs from PR 3 on, with this clone's own database (`npm run db:reset` first).
Then `scripts/qa/scratch.sh clean <scratch>` from your worktree: it runs `npm run db:destroy` in the
clone, confirms its project has no containers or volumes (retrying destroy once if needed), and
removes the folder. If any resource remains, it keeps the folder and names the resource. Make a new
folder for each run of this step.

## 6. Run the live scenario

Follow the skill `run-live-scenario`. Its log goes to `qa-logs` and its result into the PR body.

## 7. Open the PR

- No code comments (`AGENTS.md`, Rules). Read every comment your diff adds
  (`git diff origin/main... | grep -E '^\+.*(//|/\*|#)'`) and delete each one that is not a licence header; a dependency, platform, vendor or protocol rule with its link; a justified lint suppression; a doc comment on a public API; an issue or RFC link.
- `git fetch origin && git merge origin/main` first; re-run step 5 if `main` moved. After the PR is
  open, merge `main` in only during a fix round (`fix-review-findings`): a PR that passed review and
  is only behind `main` is updated by the coordinator through GitHub.
- Size: aim for 600 changed lines (lockfile and generated migration SQL excluded). Over that, say
  why under `## Tradeoffs`.
- Body: at most 40 lines, these headings in this order, empty ones dropped: `## Why`,
  `## What changed`, `## Scope`, `## Tradeoffs`, `## Blast Radius`, `## Verification`.
  Verification names each plan check and its result, and the live scenario's pass condition and
  what you saw. End with the attribution line the session gives you.
- `gh pr create --title "<plan title>" --body-file <scratch>/body.md`, ready for review, not a draft.
  Then `scripts/qa/scratch.sh clean <scratch>`.
- Put long logs in a PR comment, and save them:
  `scripts/qa/save-log.sh <dir> "pr/<n>/<sha7>/build-$(date -u +%Y%m%dT%H%M%SZ)"`.

## 8. Own it until it is ready to merge

`gh pr checks <n> --watch`. Fix what is red. When the review comes, follow `fix-review-findings`.
Any commit you push after the reviewed one goes back to the reviewer.

The PR merges only with green CI and the `qa-review` commit status, which the coordinator sets
after the independent reviewer's last line reads `Verdict: pass` or `Verdict: pass with conditions`
for your head (decision 11). Never set a commit status or a check run yourself.

## Report to the coordinator

Three sentences: what you built (PR URL, head commit), what the checks and the live scenario
showed, what is left or unverified.
