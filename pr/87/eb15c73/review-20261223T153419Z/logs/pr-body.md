## Why

#85's last review passed it on one condition (review 6479217517, S1): the ingredient row's test ran in English only, so a row that ignored the page's language passed (mutant Q31). Two Notes of the earlier reviews were wrong for a customer in a rare case: a card left out an ingredient the page did not know but "Use this bowl" loaded it (6478353872, N2), and an answer that arrived while the panel was closed was never announced (6476829271, N9).

## What changed

- **S1 (tests only).** The row's test builds each card's expected row from the answer's items and the catalog by id, and runs for each page language × each language the cards were asked in (4 runs); one card has 3 portions. The e2e row check runs in vi and en.
- **N2.** A card that names an ingredient the page does not know is not offered, and the status line counts only offered cards. Before an answer with an unknown ingredient is shown, the panel re-reads the ingredients once (the page's own query, so the builder learns them too). The panel reads that query itself with `refetchOnMount: false`: the re-read and the answer then land in one render (no "2" then "3" said), and an all-known answer sends no request more than before. If all cards are dropped, the empty-answer line shows.
- **N9.** When closed, the panel hides its form and cards but keeps its one status region in the accessibility tree, visually hidden (`sr-only`). An answer is said once when it arrives; opening the panel changes no text, so it is not said again.

## Scope

Route: fix. Every changed file: `apps/web/src/features/ai-suggest/SuggestPanel.tsx`, `apps/web/src/features/ai-suggest/SuggestPanel.test.tsx`, `apps/web/src/features/bowl-builder/BowlBuilderPage.tsx` (the panel's entry point drops its `ingredients` prop), `e2e/ai-suggest.spec.ts`, and two new planted cases, tier `pr`: `evals/planted/cases/p85-suggest-card-unknown-item/case.json`, `evals/planted/cases/p85-suggest-card-unknown-item/defect.patch`, `evals/planted/cases/p85-suggest-status-hidden-when-closed/case.json`, `evals/planted/cases/p85-suggest-status-hidden-when-closed/defect.patch`.

The case for each bug: N2 and N9 are bugs on `main`, so each gets a case that puts it back and is caught by this PR's new unit test (`planted-defects`). A review found each, so `source` names that review (`--review`, `--finding`), not `escaped`. S1 is not a bug: Q31 and the other row mutants are breaks a review made, whose cases go in a harness PR after this merges (`evals/planted/README.md`, "Adding a case").

## Tradeoffs

- 356 changed lines, over 300: 54 are the two cases, and the two new e2e tests (N2, N9) and the row loop are about 120.
- `SuggestPanel.tsx` imports `ingredientsQuery` from `BowlBuilderPage.tsx`, which imports the panel: a cycle at module level only, as `docs/architecture.md` has pages export their query factories.
- Not here, each a named limit: an undo for a replaced bowl; the signed-out link; `text-sm` labels under 20 rem; "×2" alone on a line, and the gap in a wrapped row; the chat launcher at 390 px.

## Blast Radius

The builder page's suggestions panel only. The builder itself is unchanged: it reads the same query, which is re-read only when an answer names an ingredient it does not know.

## Verification

Each item's test red before, green after (logs in the comment below):
- S1: the row test is red under Q31 (always English), Q32 (the asked language), Q19 (×n dropped), Q20 (first card's items), Q27 (next card's), Q28 (×n on the next item), Q29 (×1), Q30 (reversed), Q33 (every ×n is ×2); e2e test 1 is red under Q31.
- N2: the new unit test is red on `main`'s panel ("…: 4", not 3); e2e "an answer whose ingredients…" red on `main` (2 cards, not 1).
- N9: the unit test's status region is inside a hidden element on the panel before this fix; e2e "an answer that arrives while the panel is closed…" red there (no status in the accessibility tree).
- Planted cases: both `CAUGHT` (`add-case.mjs`).
- Clean clone of eb15c73 merged with `main`: `npm ci`, lint, typecheck, `npm test` (config 99, contracts 11, domain 204, api 18 + 135, web 634), build, lint again, `test:int` 341, `test:e2e` 29/29, `e2e/ai-suggest.spec.ts` 7/7 three times; every exit 0.
- Guards: title 0, `plan-scope` 0 (Route: fix, 8 files), self-test 94/94.
- Live, no key (all pass): 700 kcal card 700 = builder 700; admin `totalKcal` 700; requests 200, 200, 200, 429 with the message; API outbound 0 (6 connects, all to its Postgres on loopback). N2 with a real catalog change (proteins archived before load, restored after): 1 re-read, 3 cards whole, builder 700, "Add to cart" on; `main` drops the proteins and disables "Add to cart". N9: the closed panel's region says the answer at 2.09 s and nothing on reopen. No screen reader was run.
- Look: cards and the closed panel at 1440 and 390 px, light and dark, en and vi: 0 differing pixels in 16 of 16 against `main`. 40 cells (320-390 px × 100-200 % × en, vi), open and closed: 0 sideways, 0 split, 0 outside.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

