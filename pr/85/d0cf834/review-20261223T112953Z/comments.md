## Comment 7989294679 at 2026-12-23T10:36:46Z

https://github.com/KaneNguyen03/poke-life/pull/85#issuecomment-7989294679

### QA fixes for review 6476829271

Head `2a020a0` (from `71403f8`). Logs: [fix round](https://github.com/KaneNguyen03/poke-life/tree/e54fc4787aa355353f8bb5783cf92b3d80437208/pr/85/2a020a0/fix-20261223T103601Z).

| Finding | Status | Commit |
|---|---|---|
| S1 six rules with no test | fixed (tests) | `5b87551` |
| N8 double-press guard in a render closure | fixed | `1a09732` |
| S2 stale cards after a choice changes | fixed | `8274905` |
| S3 cards in the language they were asked in | fixed | `b0baf58` |
| S4 words split at 200 % text | fixed | `55292ac` |
| N4, N5, N7 card look, "Show suggestions", slider track | fixed | `27e6125` |
| N3 signed-out "Try the demo" link | fixed (relabelled) | `2a020a0` |
| N1 badge wording vs §9.4 | named under Tradeoffs | body |
| N2, N6, N9 | left: recorded by the coordinator | n/a |

**S1.** These checks are new in the e2e:
- Test 1 presses the **second** card's "Use this bowl" by keyboard, then compares the builder's rows with that card's response items, slug and portions.
- Test 4 reads each request body (`{targetKcal: 600, diet: ["vegan"], locale: "en"}`, then `"vi"` after a switch). It double-presses, switches language with cards shown, and aborts the third request. It expects exactly 3 bodies.

Your six survivors, each applied alone, web rebuilt, spec run (`10-S1-reviewer-mutants.json`):

| Mutant | e2e |
|---|---|
| Q2 load the first card whatever was pressed | ✘ test 1: `expect(received).toEqual(expected)`, rows differ |
| Q4 diet not sent | ✘ test 4: bodies differ (`diet: []`) |
| Q5 locale always en | ✘ test 4: bodies differ (`locale: "en"`) |
| Q6 guard removed | ✘ test 4: 2 bodies for one double press |
| Q7 a language switch asks again | ✘ test 4: a second body before any press |
| Q8 network failure retried once | ✘ test 4: `Expected: "Đã có lỗi xảy ra. Vui lòng thử lại."` / `Received: "Gợi ý cho 600 kcal: 1"` |

**N8.** The double press is now two `button.click()` calls in one `evaluate`, so both land in one task. Before the fix it was red with 2 bodies (`11-N8-red.txt`). The guard is now a `useRef` set before the request and cleared when it settles. Green: 4/4 (`11-N8-green.txt`).

**S2: I chose to take the cards away.** The panel keeps what each answer was asked for (`asked`: target, diet, locale). When the slider or a chip no longer matches it, the view shows no cards and no "Use this bowl". The status line then says once: "You changed the target or the diet. Press “Show suggestions” for bowls that fit." No request is sent. Going back to the asked choices shows the same cards again, and the line announces the count. The rule is derived at render, so an answer that arrives after a change is hidden too.
- Unit red: `× takes the cards away, says so, and asks nothing…`.
- e2e red, before the fix: `Expected: 0` / `Received: 1` cards after pressing "No seafood".
- Green after the fix. The announcement log reads `[changed line, "Suggestions for 600 kcal: 1"]`, once each, across a chip press, two arrow keys and the chip back.

**S3.** The name and reason carry `lang` = the asked locale. When that differs from the page's locale, one line in the page's language says so. In Vietnamese: "Các gợi ý này bằng tiếng Anh. Bấm “Xem gợi ý” để hỏi lại bằng tiếng Việt." In English: "These suggestions are in Vietnamese. “Show suggestions” asks again in English." A language switch still sends nothing.
- Unit red: `expected [] to deeply equal [ 'en' ]`.
- In e2e test 4, the line shows after the switch, the heading carries `lang="en"`, and the line is gone after asking again in Vietnamese.

**S4.** `wrap-anywhere` is gone. Buttons with an icon (toggle, chips, "Show suggestions", the kcal pill) wrap the icon above their words. The panel is a size container: narrower than 20 rem (so at 200 % text on a phone), its padding drops to 0.625 rem and its buttons to 0.75 rem side padding with `text-sm`.
- New e2e test 5: at 320 px, 200 %, en and vi, with three cards. It walks every word in the panel and expects none on two lines, no element outside the panel or its card, and 0 px sideways scroll.
- Red before the fix: en split `Vegetarian, Vegan, seafood, suggestions, Suggestions, 700 kcal` with the toggle outside; vi split `Chay, Thuần, chay, Không, sản, 700 kcal` (`14-S4-red-e2e.txt`).

The 40 cells, with three real cards (sideways px / split words / elements outside):

| Width | Text | en: sideways px / split words / outside | vi: sideways px / split words / outside | Note |
|---|---|---|---|---|
| 320 | 100 % | 0 / 0 / 0 | 0 / 0 / 0 |  |
| 320 | 150 % | 0 / 0 / 0 | 0 / 0 / 0 |  |
| 320 | 175 % | 0 / 0 / 0 | 0 / 0 / 0 |  |
| 320 | 200 % | 0 / 0 / 0 | 0 / 0 / 0 | kcal pill: icon above "700 kcal" |
| 340 | 100 % | 0 / 0 / 0 | 0 / 0 / 0 |  |
| 340 | 150 % | 0 / 0 / 0 | 0 / 0 / 0 |  |
| 340 | 175 % | 0 / 0 / 0 | 0 / 0 / 0 |  |
| 340 | 200 % | 0 / 0 / 0 | 0 / 0 / 0 |  |
| 360 | 100 % | 0 / 0 / 0 | 0 / 0 / 0 |  |
| 360 | 150 % | 0 / 0 / 0 | 0 / 0 / 0 |  |
| 360 | 175 % | 0 / 0 / 0 | 0 / 0 / 0 |  |
| 360 | 200 % | 0 / 0 / 0 | 0 / 0 / 0 |  |
| 375 | 100 % | 0 / 0 / 0 | 0 / 0 / 0 |  |
| 375 | 150 % | 0 / 0 / 0 | 0 / 0 / 0 |  |
| 375 | 175 % | 0 / 0 / 0 | 0 / 0 / 0 |  |
| 375 | 200 % | 0 / 0 / 0 | 0 / 0 / 0 |  |
| 390 | 100 % | 0 / 0 / 0 | 0 / 0 / 0 |  |
| 390 | 150 % | 0 / 0 / 0 | 0 / 0 / 0 |  |
| 390 | 175 % | 0 / 0 / 0 | 0 / 0 / 0 |  |
| 390 | 200 % | 0 / 0 / 0 | 0 / 0 / 0 |  |

At 390 px all 18 panel targets are at least 102 × 44. Every control reached by Tab has a `3px solid rgb(31, 90, 166)` ring with a 3 px offset.

**N4, N5, N7 (the look).**
- Each card lists its items with `IngredientDrawing` (tinted, `shared/ui`) and the name in the page's language beside it, with "×2" for two portions (§7.4.8: the name always beside the drawing). The builder passes its ingredients through the one entry point.
- The bowl's name is `font-display font-semibold tracking-snug`, as the menu's cards.
- A fallback answer's reason is dropped: the API writes it as "<kcal> kcal, for a <target> kcal target.", which only repeats the pill. A model's reason stays.
- "Show suggestions" is `brand-quiet` with an arrow. "Add to cart" is still the one solid action in all six states (unit `it.each`).
- The slider is `appearance-none`, with track and thumb styled in the component's classes: the filled part `brand`, the rest `line-strong`, the thumb `brand` with a `surface` ring. `theme.css` is untouched.
- Unit red: `expected [] to deeply equal [ [ 'rice', 'Sushi rice' ], …(2) ]` and `expected '<button type="submit"…' to match /…border-brand…icon-arrow/`. Green after.

**N3: I relabelled the link.** It now reads "Try the demo on the menu" / "Dùng thử demo ở trang thực đơn" and still goes to `/`. That is smaller than starting the demo in place, which would repeat the menu's demo errors. Unit red: the link text `Try the demo` ≠ `Try the demo on the menu`.

**Full set.** A clean clone of `2a020a0` merged with `main` `942efe8` (#81 merged meanwhile; I did not merge it into the branch):
- npm ci 0, lint 0, typecheck 0, build 0, lint after build 0.
- `npm test` 0 (web 629, config 99), `test:int` 0 (341).
- Whole e2e 0 (27 passed), `ai-suggest.spec.ts --repeat-each=3` 0 (15 passed).
- Guards self-test 0 (94/94), plan-scope 0, pr-title 0, no-exists-only 0.

New strings (en / vi):
- `ai.changed`
- `ai.otherLanguage` with `ai.language.en` and `ai.language.vi`
- `ai.items` "In this bowl" / "Trong bát này"
- `ai.demoOnMenu`

I did not repeat the live scenario on this head. The e2e covers the same steps against the keyless API.


## Comment 7989605665 at 2026-12-23T10:47:31Z

https://github.com/KaneNguyen03/poke-life/pull/85#issuecomment-7989605665

@coderabbitai review

