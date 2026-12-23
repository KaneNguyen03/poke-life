## Why

#85's last review passed it on one condition (review 6479217517, S1): the ingredient row's test ran in English only, so a row that ignored the page's language passed (mutant Q31). Two Notes of the earlier reviews were wrong for a customer in a rare case: a card left out an ingredient the page did not know but "Use this bowl" loaded it (6478353872, N2), and an answer that arrived while the panel was closed was never announced (6476829271, N9). This PR's review (6482249406) added two Should-fix and three Notes, fixed here.

## What changed

- **S1 (tests only).** The row's test builds each card's expected row from the answer's items and the catalog by id, for each page language × each asked language; one card has 3 portions and one lists its items out of id order (QA N4). The e2e row check runs in vi and en.
- **N2.** A card that names an ingredient the page does not know is not offered, and the status line counts only offered cards. Before such an answer is shown, the page's ingredients query is read again once: one try (`retry: false`) and 3 s, after which a fetch still running is cancelled (QA N2). The answer always follows, without any card still unknown. The panel reads that query itself with `refetchOnMount: false`, so the re-read and the answer land in one render and an all-known answer costs no request.
- **N9.** When closed, the panel hides its form and cards but keeps its one status region in the accessibility tree, visually hidden. An answer is said once when it arrives, and not again when the panel opens.
- **QA S1, S2 (tests).** e2e: a reload of the builder reads the ingredients once; presses during a held re-read send nothing; a closed panel ends at its toggle before and after an answer. Unit: a closed panel's body is `display: contents` and its status `sr-only`.
- **QA N1.** `ingredientsQuery` moves to `bowl-builder/ingredients-query.ts`; the page imports and still exports it, so the panel imports no module that imports it back (a unit test walks the imports).

## Scope

Route: fix. Every changed file: `apps/web/src/features/ai-suggest/SuggestPanel.tsx`, `apps/web/src/features/ai-suggest/SuggestPanel.test.tsx`, `apps/web/src/features/bowl-builder/BowlBuilderPage.tsx` (drops the panel's `ingredients` prop; imports the query from its new module), `apps/web/src/features/bowl-builder/ingredients-query.ts` (new), `e2e/ai-suggest.spec.ts`, and two new planted cases, tier `pr`: `evals/planted/cases/p85-suggest-card-unknown-item/case.json`, `evals/planted/cases/p85-suggest-card-unknown-item/defect.patch`, `evals/planted/cases/p85-suggest-status-hidden-when-closed/case.json`, `evals/planted/cases/p85-suggest-status-hidden-when-closed/defect.patch`.

The case for each bug: N2 and N9 are bugs on `main`, so each gets a case that puts it back and is caught by this PR's new unit test (`planted-defects`). A review found each, so `source` names that review, not `escaped`. Row mutants like Q31 are breaks a review made, whose cases go in a harness PR after this merges (`evals/planted/README.md`, "Adding a case").

## Tradeoffs

- 540 changed lines, over 300: 54 are the two cases, 240 the e2e tests (three new, one extended), 151 the unit tests.
- The re-read's limit is 3 s: it is one GET of a list of about 20 ingredients, which takes tens of milliseconds here, so 3 s allows many slow round trips. It still keeps a stuck read well under the 7.4 s that three retries cost.
- The cart and checkout pages still import `ingredientsQuery` from the page, which re-exports it; changing them would take the fix route past 10 files.
- Left: QA N3 (the list captured at the press, one extra read in a rare race). Named limits, not here: an undo for a replaced bowl; the signed-out link; `text-sm` labels under 20 rem; "×2" alone on a line, and the gap in a wrapped row; the chat launcher at 390 px.

## Blast Radius

The builder page's suggestions panel only. The builder reads the same query, re-read only when an answer names an ingredient it does not know.

## Verification

Each test is red before and green after; the logs are in the comments below.
- Row test: red under Q19, Q20, Q27-Q33 and R1 (rows sorted by id). N2 and N9 unit and e2e tests: red on the panel before each fix. QA S1 e2e: red under M6 (2 reads) and M13 (3 requests). QA S2 unit and e2e: red under M7 (35 px) and M10 (16 px). QA N2 e2e: red before the fix (4 reads), with retries left on (2 reads), with no limit (still waiting) and with no cancel. QA N1: the cycle test is red before the move.
- Planted cases: both `CAUGHT` on this head.
- Clean clone of 83f4b38 merged with `main`: `npm ci`, lint, typecheck, `npm test` (config 99, contracts 11, domain 204, api 18 + 135, web 636), build, lint again, `test:int` 341, `test:e2e` 30/30, `e2e/ai-suggest.spec.ts` 8/8 three times; every exit 0.
- Live, no key, all pass: card 700 = builder 700; admin `totalKcal` 700; 200, 200, 200, 429 with the message; 0 outbound connections. N2 with a real catalog change: 1 re-read, 3 cards whole. A failing re-read showed the answer 30 ms after it arrived and a hanging one 3,007 ms after it, each with 1 read and said once. N9: the closed panel says the answer at 2.08 s, and nothing more on reopen. No screen reader was run.
- Look against `main`, cards and closed panel, 1440 and 390 px, light and dark, en and vi: 14 of 16 captures have 0 differing pixels. The two open 1440 px vi captures differ by 13 px, at most 2/255, on the anti-aliased corners of a diet chip that no commit touches. A build of the QA N2 commit differs there from both by 110-116 px, at most 2/255: raster noise.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

