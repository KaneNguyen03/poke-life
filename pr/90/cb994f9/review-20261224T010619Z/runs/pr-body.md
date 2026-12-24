## Why

The AI suggestions panel (#85, #87) went through six independent reviews, and the reviewers broke it on purpose many times. Each break no test caught became a finding that a later commit closed, so a unit test on `main` catches it now. Only two of those breaks are cases (`p85-suggest-card-unknown-item`, `p85-suggest-status-hidden-when-closed`), so nothing keeps the other tests from being weakened later. This PR adds them the way `evals/planted/README.md` ("Adding a case") says for a break a review made: from today's `main` (`20148396`), with `--review` and `--finding`.

## What changed

Twelve new cases, tier `pr`, job `unit`, command `npm test -w @poke-life/web -- src/features/ai-suggest`, as the two `p85-*` cases have them. Each break was made alone, as the review describes it, and saved by `add-case.mjs`, which keeps a case only when its run is `CAUGHT`. The table of cases (break, review and finding, test, result) is in [the verification comment](https://github.com/KaneNguyen03/poke-life/pull/90#issuecomment-8014155894).

- **The ingredient row**, #85 reviews 6478353872 (S1: Q19, Q20) and 6479217517 (Q27 to Q30, S1: Q31), #87 review 6482249406 (Q32, N4: R1). Each names one test of the row's `it.each`. The seven breaks that fail all four language pairs name page en, asked en. Q31 names page vi, asked vi, which Q32 passes. Q32 names page en, asked vi, which Q31 passes.
- **The closed panel**, #87 review 6482249406 (S2: M7, M10; M9 from its N2 and N9 table). M7 and M10 name "shows nothing of its body in a closed panel…". M9, the form shown while the panel is closed, names "says each answer in one status region…". The reviews named each break on its own, so breaks one test catches in the same way stay separate cases.

## Scope

Only new folders under `evals/planted/cases/`: 12 cases, 24 files. No test, product code, runner, workflow or existing case changes. A harness PR, so no route; labelled `harness`.

**Not cases here.** M6, M13, X1, X2, and the wrong `madeOf` of #89's review. Only a browser test catches them, and no planted job can run a Playwright check today. They wait for a planted job that can, which is a PR of its own.

**Left out by the cap of 12**, each caught today by a unit test, for a later harness PR: R2 (page vi asked en only), R3, R4 and the author's Q33 by the row test, "on a page in %s, draws each card's own items…"; M1 by "offers no card that names an ingredient the page does not know…"; M8 by "says each answer in one status region…"; M12 by that test and "shows nothing of its body in a closed panel…".

## Tradeoffs

- The seven row breaks that fail every language pair name the en/en test only. A test weakened for that pair alone turns them `SURVIVED`; one weakened for another pair alone is seen only by Q31 or Q32.
- Q19 to Q32, R1, M7 and M10 use the exact change recorded for each in #87's fix logs. M9 and the left-out R2 to R4, M1, M8 and M12 are rebuilt from the reviews' words, as no log keeps their code.
- The README's case counts are not updated; they were already behind `main` (57 named, 62 on `main`).

## Blast Radius

`planted-defects` runs 12 more cases, each one Vitest run of one test file (2 to 8 s here). CI's `planted-defects` job: 636 s on `main`'s push and 427 s on #88's last head before (62 cases), 633 s on this head (74); the 12 new cases take 12.9 s of it.

## Verification

- Each case `CAUGHT` from `add-case.mjs`. By hand, with each `defect.patch` applied, the folder's suite fails only the named test: the row test's pairs (4, or 2 for Q31 and Q32) or the one closed-panel test. `git apply --stat`: one file, 1 or 2 lines, no comment.
- `node evals/planted/run.mjs` (tier `pr`): 62/62 `CAUGHT` on `main`, 74/74 in CI on this head. Here 73/74: `p14-readyz-always-ok` failed otherwise once (a port held on this shared machine), then `CAUGHT` alone.
- `run.test.mjs` 31/31, guards self-test 94/94, `pr-title`, `plan-scope`, `harness-change`, doc links, lint: each exit 0.
- CI on the head: every job passes (CodeRabbit and `publish` skipped); runs in the comment.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

