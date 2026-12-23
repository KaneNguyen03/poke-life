## Why

#87's closing review passed it with one condition, S1: the early-press test in `e2e/ai-suggest.spec.ts` checked only the end state. Under its mutant X2 (`catalog.data !== undefined &&` in the re-read's condition), the panel says "No bowl on the menu fits 600 kcal…" and then "Suggestions for 600 kcal: 3", and every test stayed green. Its N1: the test held the builder's first read for a fixed 5 s, counted from the interception, not from the press.

## What changed

- The test records the status region with the file's `recordAnnouncements` before the press. At the end it expects exactly `['Finding bowls…', 'Suggestions for 600 kcal: <n>']`. That is what `main`'s panel says, recorded under the old 5 s hold and under the gate: one waiting line while the cards cannot be shown whole, then the count, and no false "no bowl fits".
- The 5 s clock is gone. The first read waits on a promise that the test resolves itself. First the test sees the read held (`reads` is 1), presses, gets the answer and sees the builder still loading. Then it releases the read. The title says this now.

## Scope

- `e2e/ai-suggest.spec.ts`: the only file changed. No product code: `git diff origin/main...HEAD -- apps packages` prints nothing.

## Tradeoffs

- **X2 has no planted case.** No planted job can run a Playwright check: `planted-defects` and `planted-defects-db` install no Chromium and build nothing, so an e2e case would come out `BASELINE_FAILS` there. `SuggestPanel.test.tsx` cannot press while the read is held either: it renders `SuggestPanelView` to static markup, and the re-read lives in `SuggestPanel`'s press handler. The changed test is what catches X2. The X2 patch and the by-hand runs are in the saved log, for a harness PR that adds a job able to run such a case.
- **The title is `fix(web)`, not `test(web)`.** `e2e/` is a product path, and `plan-scope` puts `test(web): …` on no route (exit 1). `fix(web): …` takes the fix route.

## Blast Radius

One e2e test. No product, CI or harness file.

## Verification

- `main`'s panel in this test says `Finding bowls…`, then `Suggestions for 600 kcal: 3`, each once.
- Under X2 the changed test is red in 10 of 10 runs: received `["Finding bowls…", "No bowl on the menu fits 600 kcal …", "Suggestions for 600 kcal: 3"]`. Under X2, `main`'s test file is green, 8 of 8: the hole.
- Under M6 and M13, test 4 (`:266`) is still red.
- 30 runs of `e2e/ai-suggest.spec.ts` in a row, the last 10 with one core busy: 30 of 30 green, 8 passed in each. The slowest run took 113.7 s, and the slowest early-press test 8.4 s.
- Clean clone of the head: `npm ci`, lint, typecheck, `npm test` (web 636, api 135, domain 204, contracts 11, config 99 + 18), build, and lint after the build all exit 0. `npm run test:e2e`: 30 passed.
- Guards: self-test 94/94, `plan-scope` `Route: fix between plan PRs. 1 changed.`, `pr-title` ok, and `no-exists-only-tests` 120 checked, 0 refused. Planted `p85-*`: 2/2 CAUGHT.
- The commands and logs are in the verification comment.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

