# Review 6107932007 on #22

- Reviewed commit: `adc1ee15d64d471ddfa1c0758d9ce3c8b3a9b034`
- Submitted: 2026-11-30T06:49:22Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/22#pullrequestreview-6107932007

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit adc1ee15d64d471ddfa1c0758d9ce3c8b3a9b034, run in a fresh clone (`mktemp -d`) on codebox.

The Blocker and all seven Should-fix items of review 6103752978 are closed. The new `docs-links` check catches every break I made, and a review written by the skill is read correctly by `qa-log.mjs`. The verdict is fail because three new items should change on this PR before it merges:
- the guard line in `AGENTS.md` describes a guard that `main` does not have;
- `review-pr` uses fixed `/tmp` paths and a cleanup command that fails;
- the PR adds code comments that Kane's no-comments rule forbids.

The head did not move while I worked.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Merge with `main` | `git merge-tree --write-tree origin/main HEAD`; `git merge-base --is-ancestor origin/main HEAD` | clean; the head contains `main` (`8a33960`, #27); GitHub `MERGEABLE` |
| CI | `gh pr checks 22` | 14 jobs pass; `qa-review` pending |
| Install, links, lint | `npm ci`, `node scripts/guards/doc-links.mjs`, `node scripts/guards/doc-links.test.mjs`, `npm run lint` | 0, 0 (19 files), 12/12, 0 |
| `docs-links` breaks (each appended to `run-live-scenario/SKILL.md`, run, reverted) | missing path `scripts/qa/nope.sh`; `npm run nope`; `npm run nope -w @poke-life/api`; bare `$1`; `$ARGUMENTS`; `docs/nope.md` in `AGENTS.md` | each one exit 1 with the right message |
| `docs-links` on honest text | `apps/api/src/modules/demo/**` to create; `packages/contracts/src/demo.ts` to create; `apps/api/prisma/migrations/<timestamp>_demo/`; `docs/quality/<pr>/notes.md`; `\$1.00`; `npx -y tsx` | exit 1, 1, 0, 0, 1, 0 (N1) |
| `run-live-scenario` steps, in my clone | `npm run -s dev:env -- --get PORT` / `POKE_WEB_PORT`; `step 01-reset npm run db:reset`; `step 02-count scripts/docker.sh compose … psql -U poke -c "select count(*) from ingredients"` | 21415 / 22415; seed `ingredients: 20`, `exit=0`; `count 20`, `exit=0`; one log file per step |
| `review-pr:117` cleanup | `docker compose -f infra/compose.dev.yml down -v` | `required variable POKE_DB_PROJECT is missing a value: run compose through scripts/docker.sh` (S2) |
| My database | `npm run db:destroy` | volume `poke-life-repo-c09381_pgdata` removed; no container of mine left |
| S5 probe | `TRIAL_PROBE=1 evals/skills/run-trial.sh live-pr2 A …` | `gh` 127; `~/.config/gh/hosts.yml` and `~/.ssh` absent; no GitHub variable in the environment; `git push` 128 (`could not read Username`); `ls $HOME` empty; public `ls-remote` works |
| Trial `live-pr2` A and B | `run-trial.sh live-pr2 A|B` (container runner; rubric `9ebc110`, uncommitted false; B overlay `adc1ee1`) | A 6/8 (no per-step log files, no log location), B 8/8. Same as my first-round re-run |
| `${1}` reaches the agent | B transcript, `Skill` called with `args: "plan PR 2; …"` | the agent received `step() { n=${1};`. Not substituted |
| Verdict line end to end | trial session told to review `a0f379c` against `980b31c` with `review-pr` (no GitHub; body written to a file), then `isQaReview`, `verdictOf` and `render(row(…))` from `scripts/qa/qa-log.mjs` | first line `Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit a0f379c…`; last line `Verdict: pass with conditions`; `isQaReview: true`; `verdictOf: pass with conditions`; table cell `pass with conditions` |

I ran four trial sessions: the probe, `live-pr2` A, `live-pr2` B, and the review. No break or mutation run applies to the skills beyond the `docs-links` breaks above.

## The first review's findings

| Finding | Status | Evidence |
| --- | --- | --- |
| B1 conflict | closed | merge-tree clean; `docs/README.md` keeps both tables |
| S1 verdict form | closed | `review-pr/SKILL.md:78-97` matches `EXACT = /^Verdict: (pass\|pass with conditions\|fail)$/` and `QA_LINE = 'Independent QA review'` in `scripts/qa/qa-log.mjs:19,39`; the end-to-end run above |
| S2 own isolation | closed | `run-live-scenario/SKILL.md:14-21` exports nothing; `dev:env --get`, `db:reset` and the psql step ran on this checkout's own database |
| S3 `$1` | closed | `run-live-scenario/SKILL.md:39` `n=${1}`, received intact; `docs-links` fails on a bare `$1` |
| S4 unbuilt tools | closed, except the new guard line (S1 below) | `docs-links` passes; no skill names `evals/planted`, `defect-register` or `.claude/hooks` |
| S5 credentials | closed | probe above |
| S6 rubric timing | closed | `evals/skills/README.md`, "first runs" paragraph; `meta.json` records the overlay and rubric commits |
| S7 hand-written row | closed | `review-pr/SKILL.md:114-115`; plan rule "no PR writes a row in it" |

Every command, script and path the skills name exists on this head, which already contains `main`:
- npm scripts: `dev`, `lint`, `typecheck`, `test`, `build`, `db:reset`, `db:destroy`, `dev:env`, and `test:int -w @poke-life/api`;
- files: `scripts/guards/plan-scope.mjs`, `scripts/guards/README.md`, `scripts/qa/save-log.sh`, `scripts/qa/archive-review.sh`, `scripts/qa/qa-log.mjs`, `scripts/docker.sh`, `infra/compose.dev.yml`, `docs/quality/README.md`, `docs/v2-design.md`, `docs/process/plan-scope.json`;
- tools: `gitleaks`, and the Chromium path in `run-live-scenario:45`, which resolves on this host.

The exception is `compose down -v` (S2 below).

## Should fix

**S1. `AGENTS.md` claims a guard that `main` does not have.** `AGENTS.md:81` says "A small agent guard stops mistakes". `.claude/hooks/` does not exist on this head or on `main` (`test -e .claude/hooks` → no). #16 is open and being rewritten. If #22 merges first, every session loads a sentence saying something stops its mistakes when nothing does. Fix: drop the guard clause until the small guard merges, or write "From #16, a small agent guard …". The boundary sentence (branch protection with `qa-review`) is true and can stay.

**S2. `review-pr`'s scratch paths and cleanup are unsafe on this shared host.**
- `review-pr/SKILL.md:16,18,99,111` use fixed paths: `/tmp/qa$n`, `/tmp/qa$n-logs`, `/tmp/qa$n-review.md`.
  - A re-review of the same PR on this host finds `/tmp/qa$n` already there, and `git clone` fails. So does a second reviewer's clone.
  - My review trial followed the skill literally and cloned into `/tmp/qa13`.
  - The skill never says to create scratch directories with `mktemp -d` or to remove exactly those paths and never by a pattern. That is the gap behind this morning's `rm -rf /tmp/planted-*/`.
- `review-pr/SKILL.md:117` says "`compose down -v` your project". Plain compose refuses the file: `required variable POKE_DB_PROJECT is missing a value`. `AGENTS.md:44-48` says to run `npm run db:destroy` before deleting a checkout. A reviewer who follows the skill and deletes the clone leaves that clone's container and volume behind, once per review.
- `build-plan-pr/SKILL.md:54-57` has the same problem: `git clone -q . /tmp/verify-pr<id>` is a fixed path that fails on the second run of a fix round. `test:int` there creates a database for that path, and no `db:destroy` removes it.

Fix:
1. `dir=$(mktemp -d /tmp/qa$n-XXXXXX)` for the clone, logs and review body.
2. Clean up with `npm run db:destroy` in the clone, then `rm -rf "$dir"`, one exact path, never a glob.
3. Give `build-plan-pr` step 5 the same pattern.

**S3. Code comments this PR adds, outside the keep list** (Kane's no-comments rule, the keep list as in `AGENTS.md:83-84`):
- `scripts/guards/doc-links.mjs:9-14, 21-23, 78`
- `scripts/guards/doc-links.test.mjs:127`
- `evals/skills/run-trial.sh:2-22, 41, 65` (line 1, the shebang, is not a comment)
- comments inside the skills' shell blocks, which agents copy as code: `.claude/skills/run-live-scenario/SKILL.md:19, 38`, `.claude/skills/build-plan-pr/SKILL.md:54, 56`, `.claude/skills/review-pr/SKILL.md:18, 110`

None is a licence header, a rule with its link, a lint suppression, a doc comment on a public API, or an issue or RFC link. Several cite a QA review number, which is not an issue link.

## Notes

- **N1. `docs-links` rejects some honest text.**
  - A concrete path the skill tells the agent to create fails: `apps/api/src/modules/demo/**` gives "names apps/api/src/modules/demo/, which does not exist", and the same happens for `packages/contracts/src/demo.ts`.
  - The documented escape `\$1.00` (https://code.claude.com/docs/en/skills, "Available string substitutions") is rejected, though Claude Code does not substitute it.
  - Placeholders (`<timestamp>`, `<pr>`) pass, so a writer can work around both, but the error does not say so. Suggest saying it in the message.
- **N2. The comment check is noisy.** The grep in `build-plan-pr:67` and `review-pr:71`, `grep -E '^\+.*(//|/\*|#)'`, matches every URL and every Markdown heading in a diff. Restricting it to code files would cut the noise.
- **N3. The no-comments keep list is word for word the same** in `AGENTS.md:83-84`, `build-plan-pr:67`, `fix-review-findings:43` and `review-pr:72`. I could not find pstack's `no-comments` skill on this host, so I compared the skills with Kane's rule as `AGENTS.md` states it, not with the source.
- **N4. `fix-review-findings:48-49` leaves out one condition.** It says a GitHub "Update branch" merge on a passed PR needs no re-review. Kane's decision adds that the merge must touch no file of the pull request. The coordinator makes that call, not the author, so this is wording only.
- **N5. `AGENTS.md` additions.**
  - Nothing repeats #27's "One database per checkout" section.
  - The four skill rows of the table repeat the skill listing Claude sessions already get; they still serve non-Claude agents.
  - The two rule lines are needed every session.

## Not verified

- I did not re-run `build-pr2` or `fix-pr2`: the four-session limit went to the probe, `live-pr2` A and B, and the review trial.
- I did not compare the no-comments keep list with pstack's own text (N3).
- I did not run a browser step of `run-live-scenario`.

There is no Blocker, but S1 and S2 are defects that every later PR would inherit from this head, and a pass would put `qa-review` on it. So this head should not merge. S1, S2 and S3 are wording changes and comment deletions, and the new commit can come back for a short re-review limited to them.

Verdict: fail

