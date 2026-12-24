# PR 89 fix round for review 6487801473 (S1, N2), head c01f136

The same redactions as `pr/89/31249ec/build-20261223T204011Z`. Every command ran with no `ANTHROPIC_*`
variable, and the API had no key. Heavy steps started after `waitload.sh` saw the 1-minute load at 6 or
less, or after its 8-minute rule.

## What one record holds

`recordStates` (in `e2e/ai-suggest.spec.ts`) observes the whole panel (`childList`, `characterData`,
`subtree`). For each batch of changes it takes `{ said, cards }`: `said` is the status region's text, and
`cards` holds, for each `[data-testid="suggestion"]`, its number of `li[data-slug]`. It keeps the record when
the state differs from the last one, or when the status region itself changed. So a line said again is
kept, and a change elsewhere in the panel that leaves both the same is not. The test expects:
`[{ said: 'Finding bowls…', cards: [] }, { said: found, cards: answer.suggestions.map(({ items }) => items.length) }]`.

## Runs

| Log | Panel | Result |
| --- | --- | --- |
| `main-1.log` | `main` | changed test passes |
| `wrong-file.log` | review's wrong panel (`wrong-panel.patch`: `ingredients.length === 0 \|\|` in `madeOf`) | exit 1; test 5 (`:389`) fails, 7 pass; received states: waiting `[]`, found `[0, 0, 0]`, found `[3, 4, 4]` |
| `x2-file.log` | X2 (`x2-defect.patch`) | exit 1; test 5 fails, 7 pass; received: waiting `[]`, "No bowl on the menu fits 600 kcal …" `[]`, found `[3, 4, 4]` |
| `m6-file.log` | M6 | exit 1; test 4 (`:294`) fails, 7 pass |
| `m13-file.log` | M13 | exit 1; test 4 (`:294`) fails, 7 pass |
| `runs/` | `main` | `runs20.sh`: 20 of 20 exit 0, 8 passed each; runs 11-20 with two `while :; do :; done` loops, killed by pid after each run. Slowest run 122.0 s (run 19), slowest early-press test 9.2 s (run 10) |
| `runs-first/` | `main` | the first series, stopped at its run 7: test 1 (`:99`, unchanged) `TimeoutError: browserContext.waitForEvent: Timeout 15000ms exceeded while waiting for event "page"` (the admin tab, `fixtures.ts:226`) at load 10, with no busy loop. The changed test passed in that run |

The web app was rebuilt after each mutant was applied and after it was reverted (`build-*.log`).

## Clean clone of c01f136 merged with main 2014839 (`verify/`)

`npm ci` 0, `npm run lint` 0, `npm run typecheck` 0, `npm test` 0 (config 99; contracts 11; domain 204; api 18
`dev-env` tests, then 135; web 636), `npm run build` 0, `npm run lint` after the build 0, `npm run test:e2e` 0
with 30 passed. In the checkout: guards self-test 94/94, `no-exists-only-tests` 120 checked and 0 refused,
`harness-change` no harness files, `plan-scope` `Route: fix between plan PRs. 1 changed.`, `pr-title` ok.
