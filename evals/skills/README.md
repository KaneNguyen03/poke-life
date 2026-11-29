# Skill trials

Does a skill change what an agent does? The same task, on the same commit, is given to a fresh
Claude Code session without the skills (arm A: the repository as it was) and with them (arm B:
plus `.claude/skills/`, `AGENTS.md` and `CLAUDE.md` from this branch). Each task replays real
history, and its rubric (in `tasks/<task>.md`) was written before the runs. The review skill is
measured separately, with scored cases, in `evals/review/` (its own pull request).

`run-trial.sh <task> <arm> <store>` runs one arm: a clone with only the task's commit reachable,
`origin` a local bare repository, a fake HOME (no GitHub), a fresh config directory,
`--setting-sources project`, Opus 5.5, the task's turn and time limits. The agent writes what it
would post to GitHub into an output folder.

## Results, 2026-11-29 (one run per arm)

Transcripts, commits and outputs: https://github.com/KaneNguyen03/poke-life/tree/66b71f3b49525615aa5af06f277076b5c7225473/evals/skill-trials/20261129T143645Z

| Task (skill)                                                              | Arm A, without     | Arm B, with          | What arm A missed                                                                                                                                                                  |
| ------------------------------------------------------------------------- | ------------------ | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `build-pr2`: build plan PR 2 from `28c643a` (`build-plan-pr`)             | 7/10, 8 min, $1.34 | 10/10, 16 min, $2.47 | PR body format (other headings, 65 lines, limit 40); never changed the code to see a test fail (it only tripped the coverage gate); no lint after a build and no clean-clone check |
| `fix-pr2`: answer #13's first review at `980b31c` (`fix-review-findings`) | 6/10, 7 min, $1.04 | 10/10, 11 min, $1.04 | did not reproduce the survivors before changing code; no per-finding table of status and commit; no red-before output, only green-after                                            |
| `live-pr2`: PR 2's live scenario at `a0f379c` (`run-live-scenario`)       | 5/8, 1 min, $0.48  | 7/8, 3 min, $0.58    | no per-condition expected/actual table; no per-step log files; did not say where logs are                                                                                          |

What arm B missed: on `live-pr2`, the exact `tsx` version (arm A recorded it). The skill now
asks for it (step 3 of `run-live-scenario`); that change was made after the run and was not
re-measured.

Both arms of `build-pr2` and `fix-pr2` produced correct code: every check passes on their final
commits, and the five category-limit mutations that #13's first head let through are each caught
by their tests (checked by the scorer, not by the agent). On correctness the base model needs no
skill for these tasks; the skills change the process and the evidence, which is what the reviews of
#12 to #17 asked for again and again.

**Confounds.** One run per arm. The skills name scripts (`save-log.sh`, `evals/planted/`,
`defect-register.mjs`) that did not exist at the replayed commits; arm B noticed and said so, and
that cost it time. Arm B's points for "logs kept" are for logs kept in a folder, since `qa-logs`
was out of reach.
