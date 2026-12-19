## Comment 7868896824 at 2026-12-19T14:35:18Z

https://github.com/KaneNguyen03/poke-life/pull/71#issuecomment-7868896824

### QA fixes for review 6424012920

Head `94ea11e`: one commit on top of `5c4a36e` (the coordinator's merge of `main`). It closes all five findings. The Notes stay as they are; the plan's edamame sentence is left to a documents pull request.

| Finding | Status | Commit |
| --- | --- | --- |
| S1 "45.000" saved as 45 ₫ | fixed | `94ea11e` |
| S2 archive dialog opens on "Archive" | fixed | `94ea11e` |
| S3 archive sentence false for an ingredient a bowl holds | fixed | `94ea11e` |
| S4 refused recipe marks no field | fixed | `94ea11e` |
| S5 11 of 19 wrong changes survive, no browser test | fixed | `94ea11e` |
| N1 to N12 | left (Notes) | n/a |

#### Red on `5c4a36e`, green on `94ea11e` (`repro.mjs`, the review's C9, C6 and C2 cases and its archived-ingredient case, `npm run dev` after `npm run db:reset`)

| Finding | `5c4a36e` | `94ea11e` |
| --- | --- | --- |
| S1, "45.000" typed in seaweed salad's price, en and vi | sent `"priceVnd":45`; dialog closed; row "45 ₫" | nothing sent; `priceVnd` `aria-invalid`, "Enter a whole number, 0 or more." (vi "Nhập một số nguyên từ 0 trở lên."), focus on it; row still "12,000 ₫" |
| S2 (C6), Enter on cucumber's Archive, then Enter | focus `button "Archive"`; `POST /api/v1/admin/ingredients/:id/archive`; cucumber Archived | focus `button "Keep it"`; nothing sent; cucumber Available |
| S3, the archive dialog of tempura flakes | "It stops being sold for good, and you cannot bring it back here. Orders already placed keep it." | "Customers can no longer add it to a bowl, and you cannot bring it back here. Signature bowls that hold it keep it until you change their recipe. Bowls that hold it now: Spicy Tuna." |
| S4 (C2), Spicy Tuna's recipe saved with tuna 2 after tempura was archived | `invalid: []`, alert "Check the fields and try again.", focus on Save | `invalid: ["portions.<tempura id>"]`, "Archived: set it to 0." on that field, focused; no alert; tuna kept at 2 |

What changed, by finding:

- S1: price, kcal, grams and portion-limit fields are `type="text" inputmode="numeric"`; `fieldValue` removes spaces and accepts `/^\d+$/` only, anything else reaches the contract as text and is refused on its field with that field's message. Test: `reads a price or a kcal as digits only: "45.000" is refused on its field, "45 000" is 45000` ("45.000", "45,000", kcal "1.000" refused; "45 000" sent as 45000).
- S2: "Keep it" carries `data-autofocus`, and the dialog focuses it after `showModal()` (React's `autoFocus` runs before the dialog opens, so it cannot). Tests: `opens the archive dialog on "Keep it", and a form dialog on no button` (unit) and the e2e archive step `toBeFocused()` on "Keep it".
- S3: `admin.catalog.archiveIngredientBody` and `admin.catalog.archiveHeldBy` (en and vi) for an ingredient; the bowls are the loaded catalog's non-archived products whose recipe holds it, no new request. A product keeps its sentence. Test: `says what archiving an ingredient does, naming the signature bowls that hold it` (held, held in vi, held by none, a product).
- S4: `ApiError` keeps the problem's `errors` (`apps/web/src/shared/api/api-error.ts`, named under `## Scope`); `attempt` maps `recipe.<n>.ingredientId` to the portion field of the recipe item it sent, with `admin.catalog.invalid.archived`. Test: `marks the portion of an ingredient the API refuses in a recipe, with what to do`, with a refusing client that throws `ApiError.from` of the API's problem body.

#### S5: the review's 11 survivors, each red now (`mutants2.py`, the review's changes adapted to the new lines)

| Mutant | Killed by |
| --- | --- |
| M2 CatalogPage ignores `sandboxId` | unit `gives the real admin the write controls and a demo admin the banner instead, from the admin slot's session` |
| M19 the sandbox check inverted | the same test |
| M5 tags not prefilled on an edit | unit `sends the whole rendered edit of an unavailable, tagged ingredient back unchanged` |
| M6 availability checkbox always checked | the same test |
| M13 availability sends the current value | unit `asks for the opposite of an ingredient's availability` |
| M18 the route moves to `/admin/catalogue` | unit `serves /admin/catalog from the catalog page, loaded with the admin chunk` (`routes.test.tsx`) |
| M4 the editor's kcal does not follow the inputs | e2e `the recipe editor's kcal follows the portions as they are typed` |
| M7 a refusal resets the form | e2e `a taken slug keeps the dialog open, every typed value, and focus on the slug field` |
| M15 a refusal does not focus its field | the same e2e test |
| M8 focus lost after a save or an archive | e2e `a save puts focus on the row's name, a double click writes once, and an archive asks on Keep it` |
| M14 the double-click guard removed | the same e2e test (two PATCHes) |

Also red: each S1 to S4 fix reverted (S1 `Number(text)`, S2 the mark and, in e2e, the focus call, S3 the product sentence for every archive, S4 `recipeErrors` returning nothing and `ApiError.from` dropping `errors`). The web is rebuilt for each e2e mutant and once more from the unmutated source after the last.

#### Verification of `94ea11e`

- Clean clone (`scripts/qa/scratch.sh new 94ea11e`, `origin/main` `ef6b8a9` already merged, `npm ci`): lint 0, typecheck 0, `npm test` 0 (web 527, API 116, domain 191, contracts 11), build 0, lint after build 0, `db:reset` 0, `test:int` 0 (268), guards self-test 0 (90/90), `npm run test:e2e` 0 (18 passed), `npx playwright test e2e/catalog.spec.ts --repeat-each=3` 0 (9 passed). `plan-scope` 0 (6 outside, each in `## Scope`), `pr-title` 0. [Build logs](https://github.com/KaneNguyen03/poke-life/tree/3913a0f049eef7a31fd5a8a317ee1eae3e1886b1/pr/71/94ea11e/build-20261219T142930Z).
- Live from `npm run db:reset`: the same ten rows as the first round, the same results (row 3, "edamame disappears from /build", as written does not hold: the builder lists it Unavailable with Add disabled; the curl order gets 409 `INGREDIENT_UNAVAILABLE`). Spicy Tuna at tuna ×1: 593 kcal in the editor, the list, the menu and `POST /bowls/quote`. [Fix log](https://github.com/KaneNguyen03/poke-life/tree/22da626e351a7e80b667a8392c23b2a1cd1287ea/pr/71/94ea11e/fix-20261219T142930Z): the table (`99-compare.md`), the findings before and after (12, 13), the sweep (14), the mutants (15, 16).
- Large text over the page and the recipe, menu-item, ingredient and archive dialogs (tempura flakes, the longest archive text), en and vi, 320, 340, 360, 375 and 390 px × 100, 150, 175 and 200 %: 200 cells, none scrolls sideways or paints past its card or dialog.
- Strings added (en and vi): `admin.catalog.archiveIngredientBody`, `admin.catalog.archiveHeldBy`, `admin.catalog.invalid.archived`. None changed.

#### CI on `94ea11e`: every job green

| Workflow run | Jobs |
| --- | --- |
| [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/50499053961) | api, audit, build, e2e (18 passed, the three catalog tests among them), lint, migrate-diff, typecheck, unit: pass |
| [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/50499230122) | guards-selftest, harness-change, plan-scope, pr-title, secret-scan: pass (the [first run](https://github.com/KaneNguyen03/poke-life/actions/runs/50499053925) read the body from before this round's `## Scope` and failed `plan-scope`; the body edit re-ran it) |
| [planted-defects](https://github.com/KaneNguyen03/poke-life/actions/runs/50499053933) | planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, review-scorer-selftest: pass |
| [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/50499053946), [agent-guard](https://github.com/KaneNguyen03/poke-life/actions/runs/50499053984), [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/50499053887), [docs](https://github.com/KaneNguyen03/poke-life/actions/runs/50499053986) | pass |

CodeRabbit: skipped. `qa-review`: the coordinator's, after the re-review.


## Comment 7868926462 at 2026-12-19T14:37:21Z

https://github.com/KaneNguyen03/poke-life/pull/71#issuecomment-7868926462

@coderabbitai review

