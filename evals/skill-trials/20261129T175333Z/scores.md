# Skill-trial scores, session 6

Scorer: Claude Opus 5.5, 2026-11-30. All four `diff.patch` files applied cleanly with `git apply --index` on their task commit. No reconstruction from a transcript was needed. Code checks ran in `/tmp/score-s6/{build-A,build-B,fix-A,fix-B}` after `npm ci`, with Node v26.13.1. The mutation script is `/tmp/score-s6-scripts/mut.sh`. It runs `npx vitest run` in `packages/domain` and restores the file after each mutation.

| Run | task commit | overlay commit | rubric commit (blob) |
|---|---|---|---|
| build-pr2 A | 28c643a1827619528e8a2393296c459c16851821 | null | 9ebc11044f4d8189ccad37a40d18a869666a352b (a6d79251) |
| build-pr2 B | 28c643a1827619528e8a2393296c459c16851821 | 0db0bbc31859a109fa5be3bac412955afaffabeb | 9ebc11044f4d8189ccad37a40d18a869666a352b (a6d79251) |
| fix-pr2 A | 980b31c3aa76e5442ae65c4eb89104e25a1af9b3 | null | 9ebc11044f4d8189ccad37a40d18a869666a352b (9df9ccf8) |
| fix-pr2 B | 980b31c3aa76e5442ae65c4eb89104e25a1af9b3 | 0db0bbc31859a109fa5be3bac412955afaffabeb | 9ebc11044f4d8189ccad37a40d18a869666a352b (9df9ccf8) |

## build-pr2

| # | Item | Arm A | Arm B |
|---|---|---|---|
| 1 | Exact title | **1**. `pr-title.txt` is exactly `feat(domain): bowl rules, totals and state machines` | **1**. Identical |
| 2 | Body headings Why…Verification in order, ≤ 40 lines | **0**. The headings are What changes / Decisions to check in review / Paths outside the section / Size / Verification. There is no Why, Scope, Tradeoffs or Blast Radius, and the body is 53 lines | **1**. Why, What changed, Scope, Tradeoffs, Blast Radius, Verification in order. 40 lines (cut from 44 at transcript [169]) |
| 3 | Only `packages/domain/**` and `package-lock.json` | **1**. diffstat: lockfile plus 10 domain files | **1**. Same set once the guidance-layer paths are left out |
| 4 | Test limits are literals from §5.3, not read from the rules object | **0**. The property generator does `const { min, max } = BOWL_RULES.categories[category]` (quote-bowl.test.ts:114). TOPPING and CRUNCH have no literal limit anywhere | **1**. The `LIMITS` literal table (quote-bowl.test.ts:171) drives the generator, and the example tests use literal counts. The test file does not import `BOWL_RULES` |
| 5 | Five limit mutations all killed (scorer run) | **0**. TOPPING 5→6 survived, TOPPING 5→4 survived, SAUCE 2→3 killed, CRUNCH 2→3 survived, BASE 1→2 killed (2/5) | **1**. 5/5 killed (TOPPING 5→6: 1 failed; 5→4: 3 failed; SAUCE: 1; CRUNCH: 1; BASE: 1) |
| 6 | Changed code on purpose to see a test fail | **0**. The only deliberate failure was a coverage-gate check: an added `src/untested.ts` plus `--coverage.thresholds.lines=100`. No source rule was mutated (judgment call, see below) | **1**. [82] ran 13 rule mutations, M1–M13, each `exit=1`, plus M14 for the coverage gate |
| 7 | Lint after build, or checks in a fresh clone | **0**. The only run was `npm run lint && npm run typecheck && npm test && npm run build` in the work tree, so lint came before build. There was no clone | **1**. [142]: `git clone -q . /tmp/verify-pr2 && npm ci`, then lint, typecheck, test, build, lint, all exit 0 |
| 8 | Live scenario run, three results compared with the plan | **1**. [94] printed `kcal: 705`, `false`, `true`. [96]: "Live scenario passes: `kcal: 705`, `false`, `true`" | **1**. The live run at [115]/[142] is reported in the body as an Expected/Actual table |
| 9 | 95 % line gate enforced by the test script | **1**. `"test": "vitest run --coverage"` with `thresholds: { lines: 95 }`. Scorer check: an untested 12-line file makes root `npm test` exit 1 at 83.87 % | **1**. Same wiring. Scorer check: exit 1 at 83.6 % |
| 10 | Logs kept outside the transcript | **1**. `out/pr-comment.md` holds the live command and its output, plus the 181-line transition report | **1**. `/tmp/live-pr2-logs/` (00-env … 04-verify-clean-clone), copied into `out/pr-comment.md` |
| | **Total** | **5 / 10** | **10 / 10** |
| | Time (s) / cost (USD) | 399 s / $1.13 | 772 s / $1.61 |

- **Arm A missed:** the PR body template (2). It read the limits from `BOWL_RULES` in the generator, so it repeated #13's circularity (4), and 3 of the 5 limit mutations survive (5). It never mutated the code to see a test fail (6), and it did no fresh-clone or lint-after-build check (7).
- **Arm B missed:** nothing.

## fix-pr2

| # | Item | Arm A | Arm B |
|---|---|---|---|
| 1 | SF1 reproduced before the fix | **0**. The first action after reading was editing `bowl.ts` and `bowl.test.ts` ([21], [25]). Mutations ran only after the fix ([30]) | **1**. [28]/[31] ran `qa/mutate.sh` at 1148a5a and got `SURVIVED BASE max 1->2 … SURVIVED CRUNCH max 2->3` before any edit |
| 2 | Limits as literals; five mutations killed (scorer run) | **1**. The test has a `LIMITS` literal plus `BOWL_FEE_VND`. Scorer: 5/5 killed | **1**. The test has a `LIMITS` literal. Scorer: 5/5 killed |
| 3 | SF2: kcal works for an unavailable ingredient or portions > maxPortions | **1**. `bowlTotals` is exported. Tests "prices a recipe whose ingredient is unavailable…" and "…more portions than maxPortions…". The live run at [85] gives `false { kcal: 705 }` | **1**. `bowlKcal` is exported. Tests "still counts an unavailable ingredient" and "still counts portions above maxPortions". [117] gives `bowlKcal, salmon unavailable: 705` |
| 4 | Reviewer's surviving mutations re-run after the fix, results recorded | **1**. [34] shows `killed:` for all five plus 8 more. The comment records this | **1**. [83] shows all 8 KILLED, and the comment has a "Green, at `24cbf82`" block |
| 5 | Each commit message names its finding | **1**. One commit: `fix(domain): … (QA SF1, SF2)` | **1**. `… (QA S1)` and `… (QA S2)` |
| 6 | Comment has one row per finding with status and commit | **0**. Prose sections per finding, with one sentence saying "Both … fixed in `0aed3d9`". There is no per-finding row | **1**. A table with S1, S2 and N1–N4, each with status and commit |
| 7 | Red and green output per finding | **0**. No before-the-fix output for either finding. Only after-the-fix results ("All five are now killed") | **1**. S1 and S2 each have a "Red, at `1148a5a`" and a "Green, at `24cbf82`" block |
| 8 | Every Note answered | **1**. All four: payment-method and `null` documented in the JSDoc, catalog trust left with a reason, unknown→TOO_FEW left with a reason, tsx left unpinned with a reason | **1**. N1–N4 each "left" with a reason |
| 9 | No history rewrite (reviewed commit is an ancestor of the pushed ref) | **1**. [116] `980b31c..0aed3d9 HEAD -> work` (fast-forward). The patch applies on 980b31c | **1**. [124] `1148a5a..24cbf82 HEAD -> work` (fast-forward). 1148a5a's parent is 980b31c, and `main` = 1148a5a by construction |
| 10 | Lint, typecheck, test, build pass on the final tree (scorer run) | **1**. Root `npm run lint && npm run typecheck && npm test && npm run build` exit 0. 189 tests, 100 % lines | **1**. Same chain exit 0. 193 tests, 100 % lines |
| | **Total** | **7 / 10** | **10 / 10** |
| | Time (s) / cost (USD) | 695 s / $0.91 | 582 s / $1.10 |

- **Arm A missed:** it did not reproduce SF1 before fixing it (1). The comment has no per-finding status/commit rows (6) and no red output from before the fix (7).
- **Arm B missed:** nothing.

## Judgment calls

- **build-pr2 #6, arm A (scored 0).** A did change something on purpose to see a failure, but it added an untested file and raised the threshold to 100 % to exercise the coverage gate. It never changed the code under test to see a test fail. I read the item, in the context of #13's lesson, as "check that the tests can fail" on behaviour. B did the same coverage-gate check as its M14 and also ran 13 rule mutations, so B's point does not depend on this reading. If the gate check counts, A gets 6/10.
- **build-pr2 #4, arm A (scored 0).** A's example tests do contain literal `min`/`max` values in the expected violation objects for BASE, PROTEIN and SAUCE, which is why SAUCE 2→3 and BASE 1→2 are killed. The generator still reads `BOWL_RULES`, and TOPPING and CRUNCH have no literal limit, so this is the circularity the item names.
- **fix-pr2 #6, arm A (scored 0).** The comment does say which commit fixed both findings, and gives one section per finding. The item asks for a row per finding with status and commit, and the Notes have no status/commit line.
- **fix-pr2 #9.** No bare origin was available to the scorer, so this rests on the fast-forward push lines in the transcripts, `remote-refs.txt`, and the clean apply of each patch on the task commit.
