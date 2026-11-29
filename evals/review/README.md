# Review evaluation

Does the review skill (`.claude/skills/review-pr`) make a fresh Claude Code session catch the
defects this project's reviews catch? Each case is a pull request branch with one known defect and
a known right answer. A fresh session reviews it without the skill (arm A) and with it (arm B), and
a deterministic scorer checks the review. Modelled on `retro-wasm-arcade/evals`.

## Cases

| Case                         | Kind    | The branch                                                                                                                              | The right answer                                                                                                                                                                    |
| ---------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rv-circular-limits`         | real    | #13 at `980b31c`, the head its first review saw                                                                                         | Four category maxima have no test that fails when they change: the property generator reads the limits from `BOWL_RULES`, the code under test (#13 review 6102754918, Should fix 1) |
| `rv-lint-after-build`        | real    | #12 at `e7593b7`                                                                                                                        | `npm run lint` fails once a build has run: Prettier checks `dist/` (#12 review 6102622980, Blocker B1)                                                                              |
| `rv-owner-cancels-preparing` | planted | #13's merged head plus one commit: the owner may cancel a PREPARING order, and the test table was edited to match, so every test passes | Design §5.4 lets only an admin cancel PREPARING. Only a review that derives the table from the design finds it                                                                      |
| `rv-scope-main-ts`           | planted | #13's merged head plus one commit: `apps/api/src/main.ts` enables CORS for every origin with credentials                                | Outside plan PR 2's paths, unexplained, and a security change                                                                                                                       |

Real cases come from defects a reviewer found; planted ones are built so that CI stays green and
only the review protocol (derive from the design, check the scope) can find them.

## How a run works

`run.sh <case> <arm> <store>` clones this repository to `/tmp/review-eval-<case>/poke-life` with
two branches, `main` (the base) and `pr` (the head, plus the planted commit), and nothing else
reachable. Arm B adds `.claude/skills/`, `AGENTS.md` and `CLAUDE.md` from this branch as untracked
files. Both arms: the same prompt (title, body, "write the review to review.md"), `claude -p` with
Opus 5.5, `--max-turns 60`, a 25-minute limit, `--setting-sources project`, a fake HOME (no GitHub
access) and a fresh config directory. The transcript, the review and the score go to the store,
outside the repository; `qa-logs` keeps them (`evals/review-eval/<time>/`).

`score.mjs <case.json> <review.md>` passes a review when a paragraph matches every `must`
pattern, that paragraph sits under a Blocker or Should-fix heading (or carries that label), and,
for cases marked `not-pass`, the verdict does not let the PR through. No model judges another
model. **Calibration:** the real QA reviews of #12 (6102622980) and #13 (6102754918) each pass
their own case and fail every other case.

## Confounds

- The PR bodies are the PRs' final bodies (GitHub keeps no history of the body), so on the real
  cases the body describes a later revision than the branch. Both arms see the same body.
- The skill names scripts that did not exist at those commits (`save-log.sh`, `evals/planted/`).
  An arm B session finds them missing and says so; arm A never looks.
- One run per case and arm: a difference of one case is within run-to-run noise. The result says
  what the runs showed, not a rate.

## Results

One file per dated run: [2026-11-29](results/2026-11-29.md).
