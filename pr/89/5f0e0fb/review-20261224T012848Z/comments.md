## Comment 8014015460 at 2026-12-24T00:08:26Z

https://github.com/KaneNguyen03/poke-life/pull/89#issuecomment-8014015460

### QA fixes for review 6487801473

| Finding | Status | Commit |
| --- | --- | --- |
| S1 the test pins the lines, not what the cards show | fixed | `c01f136` |
| N1 the gate repeats `holdRequests` | left (Note, not in this round) | n/a |
| N2 "config 99 + 18" | fixed in the body: api 18 `dev-env` + 135 | n/a |
| N3 when the waiting line comes | left (Note, not in this round; five other tests pin it) | n/a |

All logs are in [`qa-logs` pr/89/c01f136/fix-20261224T000730Z](https://github.com/KaneNguyen03/poke-life/tree/77caae91bd00d532931c211edd8cd909960f193e/pr/89/c01f136/fix-20261224T000730Z), and its `README.md` maps each log to a check. Every command ran with no `ANTHROPIC_*` variable, and the API had no key.

**S1.** The test no longer records lines. It records the panel's state, through a new `recordStates` helper; `recordAnnouncements` is unchanged for the other tests.
- **What one record holds:** the status text and, for each suggestion card, its number of `li[data-slug]`.
- **When a record is taken:** on every batch of changes inside the panel (`childList`, `characterData`, `subtree`). A batch is kept when the state differs from the last one, or when the status region itself changed, so a line said twice still shows.
- **What the test expects:** exactly `[{ said: 'Finding bowls…', cards: [] }, { said: found, cards: answer.suggestions.map(({ items }) => items.length) }]`. Every value comes from the answer the test holds, none from the panel.
- **Kept:** the gate and the final checks of the cards and the builder's rows. The title now says what the test pins.

Red, then green (`npx playwright test e2e/ai-suggest.spec.ts`, the web app rebuilt for each panel):
- **The review's wrong panel** (`ingredients.length === 0 ||` in `madeOf`): exit 1. Test 5 (`:389`) fails and 7 pass. Received states:
  ```
  { said: "Finding bowls…", cards: [] }
  { said: "Suggestions for 600 kcal: 3", cards: [0, 0, 0] }
  { said: "Suggestions for 600 kcal: 3", cards: [3, 4, 4] }
  ```
- **X2:** exit 1. Test 5 fails and 7 pass. The extra state is `{ said: "No bowl on the menu fits 600 kcal with this diet right now. Try another target or diet.", cards: [] }`.
- **`main`'s panel:** green.
- **M6 and M13:** each exit 1, with test 4 (`:294`) failing and 7 passing.

**20 runs:** 20 runs of the file in a row, the last 10 with two `while :; do :; done` loops, each killed by its pid after the run. All 20 exited 0 with 8 passed. The slowest run took 122.0 s and the slowest early-press test 9.2 s.
- An earlier series stopped at its run 7. Test 1 (`:99`, unchanged) failed with `TimeoutError: browserContext.waitForEvent: Timeout 15000ms exceeded while waiting for event "page"` (the admin tab, `fixtures.ts:226`). The load was 10 from other work on the host, and no loop of mine was running. The changed test passed in that run.
- No run recorded a state between the two.

**Clean clone of `c01f136` merged with `main` `2014839`:** `npm ci`, lint and typecheck exit 0. `npm test` exits 0: config 99, contracts 11, domain 204, api 18 `dev-env` + 135, web 636. Build and lint after the build exit 0, and `npm run test:e2e` passes 30. Guards: self-test 94/94; `plan-scope` `Route: fix between plan PRs. 1 changed.`; `pr-title` ok; `no-exists-only-tests` 120 checked, 0 refused.

`main` moved to `2014839` (#88) during this round. I did not merge it into the branch.


## Comment 8014242089 at 2026-12-24T00:16:57Z

https://github.com/KaneNguyen03/poke-life/pull/89#issuecomment-8014242089

@coderabbitai review

