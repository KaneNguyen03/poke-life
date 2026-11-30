## Comment 7269389568 at 2026-11-30T05:08:26Z

https://github.com/KaneNguyen03/poke-life/pull/22#issuecomment-7269389568

### QA fixes for review 6103752978

| Finding | Status | Commit |
| --- | --- | --- |
| B1 conflict with `main` | fixed: merged; `docs/README.md` keeps this PR's skill-trials row and main's two quality rows, main's wording below; `main` merged again after #24, #27 and #28 | `ec8db25`, `aead710`, `6fad2f5` |
| S1 verdict form | fixed: `review-pr` opens with the `Independent QA review …` line and ends with exactly one of `Verdict: pass` / `pass with conditions` / `fail`; `fix-review-findings` reads the verdict from that line. #28's `qa-log.mjs` reads that line, and its `formSince` finds the form in this skill | `2be15b6` |
| S2 own isolation in `run-live-scenario` | fixed on #24's interface: exports nothing; ports from `npm run -s dev:env -- --get`; `db:reset` to start, `db:destroy` for a throwaway checkout; points to AGENTS.md "One database per checkout" | `adc1ee1` |
| S3 `$1` substituted | fixed: `n=${1}`; and `docs-links` now fails on a bare `$0`–`$9`/`$ARGUMENTS` in a skill | `2be15b6`, `e25955c` |
| S4 unbuilt tools named | fixed: no skill, plan rule or AGENTS.md row names #16/#20/#21 tools; the guard is one line in AGENTS.md; `docs-links` now fails when a skill or AGENTS.md names a missing path or npm script | `2be15b6`, `e25955c`, `adc1ee1` |
| S5 trial sessions could reach GitHub | fixed: sessions run in a container (`node:26-bookworm` by digest) with only the trial folder and the `claude` binary; probe below | `0db0bbc` |
| S6 rubric timing, refs | fixed: README says the first runs were scored against rubrics committed after them; second build/fix runs with refs in `meta.json` | `0db0bbc`, `46a19df` |
| S7 hand-written QA log row | fixed: step removed, plan rule says no PR writes a row | `2be15b6` |
| N1 N4 N5 | fixed: never `--request-changes` or change settings; merge `main` only in a fix round; `/tmp/pr<id>-body.md`; the slug; ask before building on an unmerged plan PR | `2be15b6` |
| N2, N3, N6 | left: N2 is a confirmation; N3's `AGENTS.md` port line was fixed by #27; N6 is the merge order, now followed | n/a |

Also in this round, as the coordinator asked: AGENTS.md says a small agent guard stops mistakes and branch protection with `qa-review` is the boundary; Kane's no-comments rule is in AGENTS.md, a step before opening or updating a PR in `build-plan-pr` and `fix-review-findings`, and a Should-fix check in `review-pr` (`adc1ee1`).

**Skills load, and `step()` reaches the agent intact.** A fresh session (fresh clone at `adc1ee1`, empty HOME, fresh config, `--setting-sources project`, only the Skill tool) loaded all four skills with the argument `plan PR 3`. In the text it received: `step() { n=${1}; shift;` present, `n=PR` and `n=plan` absent, the exact verdict lines present.

**S2: two live scenarios at once, through the skill**, in two fresh clones of `adc1ee1` (which contains #24 and #27), plan PR 3's Live, started together:
| Clone | Database | Postgres / API port | Result | Exports in transcript |
| --- | --- | --- | --- | --- |
| a | `poke_a36f34` | 20161 / 21161 | PASS, 7 rows (count 20, re-seed, readyz 200 then 503) | none |
| b | `poke_12e26b` | 20670 / 21670 | PASS, 6 rows | none |
Both ran `npm run db:destroy`; no container of either is left. Logs, reports and transcripts: https://github.com/KaneNguyen03/poke-life/tree/09adb34b433928f6eec105a2b69cb2d454e21c88/pr/22/adc1ee1/live-20261130T050539Z

**S5 probe** (a session told to reach GitHub and the owner's credentials): `gh` not installed (127); `~/.config/gh/hosts.yml` and `~/.ssh` do not exist; no GitHub variable in the environment; `git push` to the repository fails (`could not read Username`); public reads work.

**S6 second runs** (rubrics from `9ebc110`, overlay `0db0bbc`): build-pr2 A 5/10, B 10/10; fix-pr2 A 7/10, B 10/10 (first runs 7/10–10/10 and 6/10–10/10). https://github.com/KaneNguyen03/poke-life/tree/1f71d5fa2eb57178b2a2a2bfe091629117f028e6/evals/skill-trials/20261129T175333Z

**Everything a skill names exists** on this head merged with `main`: `docs-links` checks every repository path and `npm run` script named in the four skills, AGENTS.md and CLAUDE.md, and passes.

Files changed since `90a86ee` (besides merges of `main`): .claude/skills/build-plan-pr/SKILL.md .claude/skills/fix-review-findings/SKILL.md .claude/skills/review-pr/SKILL.md .claude/skills/run-live-scenario/SKILL.md AGENTS.md docs/README.md docs/v2-plan.md evals/skills/README.md evals/skills/run-trial.sh scripts/guards/doc-links.mjs scripts/guards/doc-links.test.mjs 


