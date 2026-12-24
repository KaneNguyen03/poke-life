## Why

#87's closing review passed it with one condition, S1: the early-press test in `e2e/ai-suggest.spec.ts` checked only the end state. Under its mutant X2 (`catalog.data !== undefined &&` in the re-read's condition), the panel says "No bowl on the menu fits 600 kcal…" and then "Suggestions for 600 kcal: 3", and every test stayed green. Its N1: the test held the builder's first read for a fixed 5 s, counted from the interception, not from the press.

## What changed

- The test records the panel's state on every change inside it: the status line, and for each suggestion card its number of items. At the end it expects exactly two states, each once: `Finding bowls…` with no card, then `Suggestions for 600 kcal: <n>` with every card as whole as the answer the test holds (`answer.suggestions.map(({ items }) => items.length)`). That is what `main`'s panel does: one waiting line while the cards cannot be shown whole, then the count with whole cards, and no false "no bowl fits". `recordAnnouncements` stays as it is for the other tests.
- The 5 s clock is gone. The first read waits on a promise that the test resolves itself. First the test sees the read held (`reads` is 1), presses, gets the answer and sees the builder still loading. Then it releases the read. The title says what the test pins.

## Scope

- `e2e/ai-suggest.spec.ts`: the only file changed. No product code: `git diff origin/main...HEAD -- apps packages` prints nothing.

## Tradeoffs

- **X2 has no planted case.** No planted job can run a Playwright check: `planted-defects` and `planted-defects-db` install no Chromium and build nothing, so an e2e case would come out `BASELINE_FAILS` there. `SuggestPanel.test.tsx` cannot press while the read is held either: it renders `SuggestPanelView` to static markup, and the re-read lives in `SuggestPanel`'s press handler. The changed test is what catches X2. The X2 patch and the by-hand runs are in the saved log, for a harness PR that adds a job able to run such a case.
- **The title is `fix(web)`, not `test(web)`.** `e2e/` is a product path, and `plan-scope` puts `test(web): …` on no route (exit 1). `fix(web): …` takes the fix route.

## Blast Radius

One e2e test. No product, CI or harness file.

## Verification

- `main`'s panel in this test records `Finding bowls…` with no card, then `Suggestions for 600 kcal: 3` with every card whole (3, 4 and 4 items in this answer): green.
- Red under the review's wrong panel (`ingredients.length === 0 ||` in `madeOf`): an extra state, the found line with cards `[0, 0, 0]`, before `[3, 4, 4]`. Red under X2: an extra state, `No bowl on the menu fits 600 kcal …` with no card. Each time only this test is red, and 7 pass. Under X2, `main`'s test file is green, 8 of 8: the hole.
- Under M6 and M13, test 4 (`:294`) is still red.
- 20 runs of `e2e/ai-suggest.spec.ts` in a row, the last 10 with both cores kept busy: 20 of 20 green, 8 passed in each. The slowest run took 122.0 s, and the slowest early-press test 9.2 s. An earlier series stopped at its run 7: test 1 (`:99`, unchanged) timed out waiting for the admin tab at load 10, with no busy loop, and the changed test passed in that run.
- Clean clone of the head merged with `main` (`2014839`): `npm ci`, lint, typecheck, `npm test` (web 636, api 18 `dev-env` + 135, domain 204, contracts 11, config 99), build, and lint after the build all exit 0. `npm run test:e2e`: 30 passed.
- Guards: self-test 94/94, `plan-scope` `Route: fix between plan PRs. 1 changed.`, `pr-title` ok, and `no-exists-only-tests` 120 checked, 0 refused.
- The commands and logs are in the verification comments.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

