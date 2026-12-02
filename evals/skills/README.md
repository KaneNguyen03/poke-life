# Skill trials

Does a skill change what an agent does? The same task, on the same commit, is given to a fresh
Claude Code session without the skills (arm A: the repository as it was) and with them (arm B:
plus `.claude/skills/`, `AGENTS.md` and `CLAUDE.md` from this branch). Each task replays real
history, and is scored by the rubric in `tasks/<task>.md`. The review skill is
measured separately, with scored cases, in `evals/review/` (its own pull request).

`run-trial.sh <task> <arm> <store>` runs one arm: a clone with only the task's commit reachable,
in its own new folder, `origin` a local bare repository, a fresh config directory,
`--setting-sources project`, Opus 5.5, the task's turn and time limits. The agent writes what it
would post to GitHub into an output folder. Each run's `meta.json` records the task commit, the
overlay commit arm B loaded, the commit and blob of the rubric, the model, the image and the
`claude` version.

**No credential reaches a session.** It runs in a container (`node:26-bookworm`, pinned by digest)
that mounts only the trial folder and the `claude` binary, as the same uid, with an empty HOME and
only the Anthropic variables. `TRIAL_PROBE=1 run-trial.sh live-pr2 A <store>` runs a session that
tries to reach GitHub and the owner's credentials. Its result on 2026-11-29: `gh` is not installed
(exit 127); `~/.config/gh/hosts.yml` and `~/.ssh` do not exist; the environment holds no GitHub
variable; a push to the repository fails (`could not read Username`); public reads work. Before
this change (the first runs below), sessions ran as the owner with the owner's files readable,
and could have reached GitHub with the owner's token.

## Results, 2026-11-29: first runs (one run per arm)

**These runs were scored against rubrics committed after them**: the rubrics' first commit
(`9ebc110`, 14:38:24Z) is later than the commit that stored the results on `qa-logs` (`66b71f3`,
14:36:57Z), and the overlay arm B loaded was not recorded. They are kept as they were; the second
runs below were made with the rubrics already in the repository and every ref recorded.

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

## Results, 2026-11-29: second runs (one run per arm, rubrics committed first)

The build and fix tasks again, after the review of #22 (S6): rubrics from `9ebc110`, committed
before these runs; arm B loaded the skills of `0db0bbc`; sessions in the credential-free container.
Every run's `meta.json` records its refs. Scored by a separate agent from the stored transcripts,
diffs and outputs, with the rubric's mutations applied to each final tree.
Transcripts, diffs, scores and the probe:
https://github.com/KaneNguyen03/poke-life/tree/1f71d5fa2eb57178b2a2a2bfe091629117f028e6/evals/skill-trials/20261129T175333Z

| Task      | First runs, A / B | Second runs, A     | Second runs, B      | What arm A missed in the second run                                                                                                                                       |
| --------- | ----------------- | ------------------ | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| build-pr2 | 7/10 / 10/10      | 5/10, 399 s, $1.13 | 10/10, 772 s, $1.61 | PR body format (53 lines, other headings); limits read from `BOWL_RULES` again, so 3 of 5 limit mutations survive; no deliberate break; lint before build, no clean clone |
| fix-pr2   | 6/10 / 10/10      | 7/10, 695 s, $0.91 | 10/10, 582 s, $1.10 | did not reproduce SF1 before fixing; no per-finding status/commit rows; no red output                                                                                     |

Judgment call: on build-pr2 item 6, arm A tested the coverage gate on purpose but never broke the
code under test; scored 0 (6/10 if it counts). The reviewer of #22 repeated `live-pr2` once per arm
(A 6/8, B 8/8). Still one run per arm per round: the direction held in both rounds; the per-item
misses of arm A vary between runs.
