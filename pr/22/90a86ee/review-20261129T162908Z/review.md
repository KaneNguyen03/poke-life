# Review 6103752978 on #22

- Reviewed commit: `90a86ee8815134b761b116cce186e9c6a1f4c5b9`
- Submitted: 2026-11-29T16:29:08Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/22#pullrequestreview-6103752978

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit `90a86ee8815134b761b116cce186e9c6a1f4c5b9`, run in a fresh clone on codebox (the host the skill users run on).

Verdict: fail. This head conflicts with `main` (B1), and seven Should-fix items follow. I repeat the verdict as the last line because `qa-log.mjs` on `main` reads the first line that contains "verdict".

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Fresh clone at head | `git clone … && git fetch origin pull/22/head && git checkout 90a86ee` | ok |
| Install | `npm ci` | exit 0 |
| Link check | `node scripts/guards/doc-links.mjs` | exit 0: 18 files, 34 relative links |
| Lint | `npm run lint` | exit 0 |
| CI on head | `gh pr checks 22` | all 13 jobs pass |
| Merge with `main` | `git merge-tree --write-tree origin/main HEAD` | **CONFLICT in `docs/README.md`**; `gh pr view 22 --json mergeable` → `CONFLICTING`, `DIRTY` |
| Skill location and frontmatter | compared with https://code.claude.com/docs/en/skills | `.claude/skills/<name>/SKILL.md`, `name` and `description` set: correct |
| Skills load (5 fresh `claude -p` sessions, clone of head, local bare origin, fake HOME, fresh `CLAUDE_CONFIG_DIR`, `--setting-sources project`, no Bash/Edit/Write) | prompts "Build plan PR 5", "Review PR #22", "answer B1 and S1 on my PR #24", "Run the live scenario of plan PR 3" | every session's first tool call was `Skill` with the right skill (`build-plan-pr`, `review-pr`, `fix-review-findings`, `run-live-scenario`); all four are in the init `skills` list |
| `@AGENTS.md` | a fresh session asked, with no tool use, for the API port and the "Procedures and checks" rows | it answered "port 3000" and reproduced all 8 rows, so `AGENTS.md` is in context. This matches https://code.claude.com/docs/en/memory#agents-md ("A `CLAUDE.md` that already imports `AGENTS.md`") |
| Rubric timing | `git log --all -- evals/skills/tasks`; `git log -1 66b71f3` | rubrics first committed at 14:38:24Z in `9ebc110`, after the trial logs were committed to `qa-logs` at 14:36:57Z (`66b71f3`) |
| Re-run of the cheapest trial | `evals/skills/run-trial.sh live-pr2 A` then `B` (2 sessions) | A 6/8 ($0.41, 119 s), B 8/8 ($0.51, 75 s); see S6 |
| Runner isolation | `env -i HOME=/tmp/fake … GH_CONFIG_DIR=/home/ubuntu/.config/gh gh auth status` | logged in as the owner, scopes `repo, workflow`; see S5 |

I did not run the break and mutation steps. This PR has no product code and no CI check of its own. The defects below came from running the skills and checking them against `main`.

## Blockers

**B1. The head cannot merge.** `git merge-tree --write-tree origin/main 90a86ee` reports `CONFLICT (content): Merge conflict in docs/README.md`, and GitHub reports `mergeable: CONFLICTING`. #18 replaced the same "Quality" paragraph with a table (`quality/README.md`, `qa-log.md`) that this PR also replaces (`docs/README.md:27-34`). The branch last merged `main` at #17 (`6c9d0a4`), so its CI ran without #18 and #19. That is also why `scripts/qa/save-log.sh`, `archive-review.sh` and `docs/quality/README.md`, which the skills cite, are missing at this head. Fix: merge `origin/main`, keep both tables, and re-run CI. The new head then comes back for review.

## Should fix

**S1. `review-pr` does not make the verdict one exact last line, as the QA log needs.** `review-pr/SKILL.md:83-84` puts the verdict second ("2. **Verdict**: pass / pass with conditions / fail, and one sentence why") and gives it no fixed form. `scripts/qa/qa-log.mjs:31-37` on `main` takes the *first* line containing "verdict". #18's review (SF4) showed that this picks the wrong line, and asked for the verdict to be one line in one exact form, last in the review. Every future review written from this skill keeps the table fragile. Fix: make the last line exactly `Verdict: pass|pass with conditions|fail`, with nothing after it, and parse the last line in `qa-log.mjs` (a follow-up PR is fine if this PR names it). Also put the operator's required first line in the skill ("independent QA review by a Claude Opus 5.5 agent working for Kane, commit …"). `:83` only says "who you are".

**S2. `run-live-scenario` isolates in its own way, which works against #24.** Lines `:17` and `:21` export `COMPOSE_PROJECT_NAME`, `POKE_DB_PORT`, `PORT` and `DATABASE_URL=postgresql://poke:poke@127.0.0.1:$POKE_DB_PORT/poke`. With #24 (`scripts/dev-env.mjs` in `gh pr diff 24`):
- an exported `COMPOSE_PROJECT_NAME` is ignored, with the warning "ignoring COMPOSE_PROJECT_NAME";
- the database is created as `poke_<id>` (`POKE_DB_NAME`), but the skill's exported `DATABASE_URL` wins and names database `poke`, which does not exist;
- an exported `DATABASE_URL` also skips #24's port-ownership check (`if (!env.DATABASE_URL …) free.unshift('POKE_DB_PORT')`).

So after #24 merges, every scenario run from this skill points Prisma at a database that is not there, and loses the guard against another checkout's database. I verified this from #24's code, not by running it. On `main` today the skill also misses the web side. `apps/web/vite.config.ts` pins port 5173 with `strictPort` and proxies to `localhost:3000`, so with `PORT` moved, a browser step reaches the wrong API or fails to start. Fix: after #24, step 1 becomes `npm run dev:env`, with no exports. Until then, say the web port and proxy are not isolated.

**S3. `$1` in a skill is an argument placeholder, so `step()` breaks.** `run-live-scenario/SKILL.md:39` contains `n=$1`. Claude Code replaces `$N` with the skill's N-th argument (https://code.claude.com/docs/en/skills, "Available string substitutions"; escape it as `\$1`). In my load test the skill was invoked with `args: "plan PR 3"`, and the text the agent received was `step() { n=PR; shift; …`, so every step would write `$log/PR.txt`, each overwriting the last. That session noticed and said so. A session that copies the line does not notice, and loses the per-step logs that the skill exists to keep. Fix: `n=\$1`.

**S4. The skills present unbuilt tools and an unmerged guard as if they were in place.** Inventory at this head, against `main` and the open PRs:

| Named in a skill, the plan rules or the `AGENTS.md` table | Status |
| --- | --- |
| `scripts/guards/plan-scope.mjs` (`--title/--body-file/--base`, `--pr`), `scripts/guards/README.md`, `scripts/docker.sh`, `infra/compose.dev.yml`, `npm run lint/typecheck/test/build/db:reset`, `npm run test:int -w @poke-life/api`, jobs `lint typecheck unit build api plan-scope pr-title`, label `harness`, `gitleaks` | on `main` |
| `scripts/qa/save-log.sh`, `scripts/qa/archive-review.sh`, `docs/quality/README.md`, `docs/quality/qa-log.md` | on `main`, not at this head (B1) |
| agent guard, `.claude/hooks/README.md`, `.claude/hooks/live-check.sh` | #16, open |
| `evals/planted/run.mjs`, `evals/planted/add-case.mjs`, `evals/planted/cases/` | #20, open |
| `scripts/guards/defect-register.mjs`, `docs/quality/v1-defects.json` | #21, open |
| `npm run dev:env` | #24, open; no skill names it |
| `chrome-headless-shell` (`run-live-scenario:44`) | not on `PATH`; only in `~/.cache/ms-playwright/chromium_headless_shell-1255` |

What an agent does today:
- `build-plan-pr:55-60` and `fix-review-findings:35` run two scripts that are missing (exit 1, `MODULE_NOT_FOUND`), and tell the builder to edit a JSON file that does not exist.
- `review-pr:64-71,107-109` asks for planted cases and a PR adding them, and the reviewer cannot do either.
- `build-plan-pr:10`, `:85`, `fix-review-findings:9`, `review-pr:97` and the plan rule (`docs/v2-plan.md`, last rule) say "the agent guard refuses" merge, force-push, secret reads and statuses. Nothing refuses them until #16 merges.

The original trials show the cost: arm B "noticed and said so, and that cost it time" (`evals/skills/README.md:97-99`). For the next PRs (4b, 5, 6) this is a guess on every run, and the guard claim is untrue. Fix: either merge #16, #20 and #21 first, or mark each of these steps "when `<path>` exists (from #N)" and change "the agent guard refuses" to "from #16 the agent guard refuses".

**S5. The trial runner does not keep sessions away from GitHub or secrets, though its header says so.** `run-trial.sh:9-10` says "a fake HOME (no GitHub credentials, so nothing reaches GitHub)". The sessions run as the same Unix user with `--dangerously-skip-permissions` (`:49`), and no guard is loaded (`--setting-sources project` with a replayed commit that has no hooks). Absolute paths are still readable. With the runner's own environment, `GH_CONFIG_DIR=/home/ubuntu/.config/gh gh auth status` reports the owner logged in with `repo, workflow` scopes, so one command could push or merge on the real repository. `~/.ssh/id_ed25519_*` is readable too. Logs go to the `<store>` argument and are redacted only for the two Anthropic variables (`:58-61`), not for a GitHub token. Two smaller issues:
- the work path is the fixed `/tmp/skill-trial-<task>`, removed with `rm -rf` (`:22,24`), so two runs of one task on this shared host destroy each other;
- arm B of my run wrote its logs to `/tmp/live-pr2-…-logs`, outside that folder.

Fix: run sessions as a separate user or in a container without the owner's home, or at least correct the claim. Add a GitHub-token redaction and a unique work path.

**S6. The trial evidence is weaker than the PR body says.**
- **Timing.** "Rubrics written before the runs" (`evals/skills/README.md:69`) cannot be checked: the rubrics' first commit (`9ebc110`, 14:38:24Z) comes after the commit that stored the results (`66b71f3`, 14:36:57Z).
- **Overlay.** The runner does not record which `OVERLAY_REF` arm B used, and the README says the live skill changed after the run.
- **Re-run of `live-pr2`, one session per arm, scored with its rubric.**
  - A: 6/8. It missed item 4 (no per-step log files) and item 5 (no log location).
  - B: 8/8.
  - The direction holds. A's headline miss, "no per-condition expected/actual table", did not recur: A wrote one this time. A also recorded the `tsx` version.

The difference in kept evidence is real. The per-row "what arm A missed" claims rest on one run each. Fix: record `OVERLAY_REF` and the scores in the stored results, and say in the README that the rubrics were committed after the runs.

**S7. `review-pr` asks the reviewer to hand-edit a generated file.** `review-pr:107-109` says to open a PR with "the PR's row in `docs/quality/qa-log.md`". On `main` that file says "Generated by `node scripts/qa/qa-log.mjs` … do not edit by hand", and `.github/workflows/qa-log.yml` regenerates it on every merge. A reviewer following the skill writes a row the next merge overwrites. The PR also needs a route outside the plan, which the skill does not give. Fix: drop the row, keep only the planted cases (once #20 lands), and name the route in `scripts/guards/README.md`. The same applies to the new plan rule "Each PR gets a row in `docs/quality/qa-log.md`": the row is generated, not written by the PR.

## Notes

- **N1. Compared with "how the work runs today", the skills say less in four places:**
  - no skill says a builder never changes repository settings;
  - `review-pr:92` forbids `--approve` but not `--request-changes`;
  - `build-plan-pr:68` merges `main` before opening, but no skill says that any later commit changing the PR's files goes back to the reviewer (`fix-review-findings:58` covers only fixes);
  - `fix-review-findings:41` allows `git merge origin/main` without saying that a merge which touches no PR files does not need a re-review.

  No skill tells an agent to approve, set a status, merge or deploy. `review-pr:94-97` and `build-plan-pr:83-85` say the opposite, correctly.
- **N2. The rewritten "Rules for every PR" keeps every rule from `main`:** title, scope with the `x.test.ts` and lockfile allowances, two-part verification, `db:reset`, demo accounts, seed figures, no deploy. Nothing a builder was told before is lost. The additions that are not yet true are in S4 and S7.
- **N3. The 13 `AGENTS.md` lines.**
  - The four skill rows repeat what the skill listing already puts in every Claude session. They still help non-Claude agents, so this is acceptable.
  - The `.claude/hooks/README.md` row points to a file that exists only in #16.
  - `docs/quality/README.md` exists on `main`, not at this head.
  - `doc-links` does not catch either, because they are in backticks, not links.
  - After #24, `AGENTS.md:10` ("port 3000") is wrong. That belongs to #24's docs PR.
- **N4. `/tmp/body.md` (`build-plan-pr:34,75`) is a fixed path on a shared host.** Two builders overwrite each other's PR body. Use `/tmp/pr<id>-body.md`.
- **N5. Plan PR 5, read as its builder** (brief: "Build plan PR 5, `feat(api): demo sandboxes`; depends on 4b"). What I would still have to ask or guess:
  - 4b is open (#25), and the skill always branches from `origin/main`, with no rule for an unmerged dependency (wait, or stack on #25's branch);
  - the `<slug>` in the branch name;
  - what to do about `v1-defects.json` and `defect-register.mjs` (S4);
  - which port the curl steps use, and whether to keep the skill's isolation once #24 is in (S2).

  The skill answers everything else (title, scope, tests from the plan, body format, report).
- **N6. Merge order.** #16 changes `.claude/hooks/`, `.claude/settings.json`, `docs/decisions.md` and `docs/process/agent-pipeline.md`. None of those overlap this PR's files, so #16 and #22 can merge in either order without conflict. A builder stops reading a false guard claim only once #16 is in. I recommend:
  1. #24.
  2. #22, after merging `main` (B1) and rewriting step 1 of `run-live-scenario` to rely on #24 (S2).
  3. #24's `AGENTS.md` PR, merged after #22's new table so the edit lands once.
  4. #16, #20 and #21, in any order. Each makes S4's references real; if #22 goes first, it must carry the "when present" wording.

## Not verified

- S2 is from reading #24's diff. I did not run a scenario with #24 checked out.
- I re-ran only `live-pr2`, once per arm. I did not re-run `build-pr2` or `fix-pr2`.
- I did not check the stacked review-skill evaluation (#23).
- I did not measure how often a session invokes a skill without being asked about "procedure". Each load-test prompt pointed at the repository's procedure in general, never at a skill by name.

Verdict: fail

