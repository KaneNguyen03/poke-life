### QA fixes for review 6484225020

Head `5086f15`. Logs: [round 3](https://github.com/KaneNguyen03/poke-life/tree/1fe4681e5d98041eb80d232d105ca8c8462bf3d9/pr/87/5086f15/fix-20261223T181617Z).

| Finding | Status | Commit |
| --- | --- | --- |
| B1 the re-read's cancel throws away the builder's first load | fixed: the bound is reverted, and an e2e test pins the case | `e795526`, `5086f15` |
| N1 the cancel does not abort the request | left with the bound, for its own PR | n/a |
| N2 the 3 s limit, as a design | left with the bound, for its own PR | n/a |

**The revert (`e795526`).** It undoes `14bff16`, made with `git revert` on top of `83f4b38`. The re-read is `catalog.refetch()` again, with the default retries, no time limit and no cancel, and the e2e test that came with the bound is gone. `SuggestPanel.tsx` now differs from `eb15c73` by one line, the import that `c705e3c` moved: `-import { ingredientsQuery } from '../bowl-builder/BowlBuilderPage.js';` `+import { ingredientsQuery } from '../bowl-builder/ingredients-query.js';` (`suggestpanel-vs-eb15c73.diff`).

**S1's two tests did not lean on the bound.** They stay green at this head and still red under their mutants (`-g 'a reload of the builder'`):
- M6, `refetchOnMount: false` dropped: exit 1 at `ai-suggest.spec.ts:358`, `reads` 2, expected 1.
- M13, the guard released before the re-read: exit 1 at `:336`, `asked` 3, expected 2.

**B1's test (`5086f15`).** "a press before the builder has read the ingredients waits for that read…". The test starts a demo and holds the builder's first GET `/ingredients` for 5 s. It opens the panel and presses "Show suggestions" at once, against the real API (no key, fallback). It then checks that the builder still shows "Loading the ingredients…" when the answer arrives. After the hold it expects the status "Suggestions for 600 kcal: n", the answer's n cards and every catalog row.
- On `83f4b38`'s panel and page: exit 1 at `:386`. Expected "Suggestions for 600 kcal: 3", received "No bowl on the menu fits 600 kcal with this diet right now. Try another target or diet."
- At this head: exit 0.

With no list loaded, `refetch()` joins the page's read in flight. With a list loaded, it cancels a running refetch and starts a new one, whose result the builder also gets (`query.js:355`, `cancelRefetch` defaults to true on an observer's `refetch`). The `Blast Radius` line now says exactly that.

**Planted cases** on this head (`node evals/planted/run.mjs --only <id>`): `p85-suggest-card-unknown-item` CAUGHT, `p85-suggest-status-hidden-when-closed` CAUGHT; both patches apply unchanged.

**Clean clone** of `5086f15` merged with `main` (`1d84330`), every exit 0:

| Step | Counts |
| --- | --- |
| `npm ci`, lint, typecheck | |
| `npm test` | config 99, contracts 11, domain 204, api 18 + 135, web 636 |
| build, lint again | |
| `db:reset`, `test:int` | 32 files, 341 tests |
| `test:e2e` | 30 passed |
| `e2e/ai-suggest.spec.ts` × 3 | 8, 8, 8 passed |

Guards here: `pr-title.mjs` 0; `plan-scope.mjs` 0 (`Route: fix`, 9 files); `guards.test.mjs` 94/94. I edited the body before the push, while no CI was running, and its guard run passed. The body is 40 lines.
- `Blast Radius` is rewritten.
- `Tradeoffs` names the unbounded re-read as a limit, with the first review's figures.
- Every line about the 3 s limit is gone.
- The figures are this head's: 496 changed lines (54 cases, 209 e2e, 151 unit).

Not re-run this round: the live scenario and the pixel comparison. The panel's code is now `eb15c73`'s but for the import line, and both passed there: live all pass, 0 differing pixels in 16 of 16 against `main`.

