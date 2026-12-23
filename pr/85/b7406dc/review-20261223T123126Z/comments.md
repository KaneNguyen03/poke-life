## Comment 7991787980 at 2026-12-23T12:02:39Z

https://github.com/KaneNguyen03/poke-life/pull/85#issuecomment-7991787980

### QA fixes for review 6478353872

Head `b7406dc` (from `d0cf834`). Logs: [closing round](https://github.com/KaneNguyen03/poke-life/tree/97b79ab2ec2987c900fab9cb68da07ea8adf799c/pr/85/b7406dc/fix-20261223T120127Z).

| Finding | Status | Commit |
|---|---|---|
| S1 no test reads a card's ingredient row | fixed (tests) | `c386aa0` |
| N1 large-text test had no ingredient rows | fixed: real rows in the test, and the rows' overflow it found fixed in the panel | `b7406dc` |
| N3 labels at `text-sm` under 20 rem | named under Tradeoffs | body |
| N2, the signed-out link | left: recorded by the coordinator | n/a |

**S1.** In the unit test the three cards now have different items: rice ×1 + salmon + shoyu; **rice ×2** + salmon + edamame; edamame + shoyu. The test asserts each card's row: slug and text in order, "Sushi rice ×2" where the response says 2. E2e test 1 compares the second card's row (slug, "name ×n") with `answer.suggestions[1].items`. Each mutant was applied alone, the web rebuilt, and then reverted (`10-*`):

| Mutant | Unit | e2e |
|---|---|---|
| Q20 every card draws the first card's items | ✘ draws each card’s own ingredients… | ✘ test 1: `- "brown-rice", "Brown rice"` / `+ "rice", "Sushi rice ×2"` |
| Q19 no "×n" | ✘ draws each card’s own ingredients… | ✘ test 1: `- "Shrimp ×2"` / `+ "Shrimp"`, `- "Tofu ×2"` / `+ "Tofu"` |

**N1.** The large-text e2e test (320 px, 200 %, en and vi) now puts **every catalog ingredient** on its three mocked cards, split three ways with a ×2 on each card. That is a superset of each language's four longest names, and it includes the widest single words.
- On `d0cf834`'s panel it was red in en: 12 elements outside their card, the rows of "Avocado ×2", "Cucumber", "Mixed greens", "Edamame", "Toasted sesame"… Rows were up to 235 px wide in a 192 px card, and no word was split (`11-N1-red-on-d0cf834.txt`). The coordinator asked for the fix in the panel.
- The fix is one class: an ingredient row gets `@max-xs:flex-wrap`, so under the same 20 rem container query its name goes under its drawing when the two do not fit side by side. I chose that over a smaller drawing: `IngredientDrawing`'s SVG has a fixed `size-10`, so a smaller plate would need a change to `shared/ui`. The drawing stays `aria-hidden`, and the name and "×n" stay text. The test is green after.

40 cells with every ingredient on the cards (sideways px / split words / elements outside):

Every catalog ingredient on the three cards (20 items, a ×2 on each card). Cells: sideways px / split words / elements outside their card or the panel.

| Width | Text | en, b7406dc | vi, b7406dc | en, d0cf834 | vi, d0cf834 |
|---|---|---|---|---|---|
| 320 | 100 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 320 | 150 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 320 | 175 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 320 | 200 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 12 | 0 / 0 / 0 |
| 340 | 100 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 340 | 150 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 340 | 175 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 340 | 200 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 360 | 100 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 360 | 150 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 360 | 175 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 360 | 200 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 375 | 100 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 375 | 150 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 375 | 175 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 375 | 200 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 390 | 100 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 390 | 150 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 390 | 175 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 390 | 200 % | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |

**Above 20 rem nothing changes.** I took section screenshots (panel and cards, launcher hidden in both) with the same mocked cards, 100 % text, at 1440 and 390, light and dark, en and vi. I counted the differing pixels between `d0cf834`'s panel and this head's:

```
section-en-1440-dark.png {"size":"1176x888","pixels":1044288,"differing":0}
section-en-1440-light.png {"size":"1176x888","pixels":1044288,"differing":0}
section-en-390-dark.png {"size":"358x1697","pixels":607526,"differing":0}
section-en-390-light.png {"size":"358x1697","pixels":607526,"differing":0}
section-vi-1440-dark.png {"size":"1176x888","pixels":1044288,"differing":0}
section-vi-1440-light.png {"size":"1176x888","pixels":1044288,"differing":0}
section-vi-390-dark.png {"size":"358x1697","pixels":607526,"differing":0}
section-vi-390-light.png {"size":"358x1697","pixels":607526,"differing":0}
```

The same tool counts 81,825 differing pixels for the 320 px, 200 % pair, and 1,035,621 for light against dark (`07-pixel-compare.txt`).

**Full set.** Clean clone of `b7406dc` merged with `main` `942efe8`:
- npm ci 0, lint 0, typecheck 0, build 0, lint after build 0
- `npm test` 0 (web 629), `test:int` 0 (341)
- whole e2e 0 (27 passed), `ai-suggest.spec.ts --repeat-each=3` 0 (15 passed)
- guards self-test 0 (94/94), plan-scope 0, pr-title 0, no-exists-only 0

I started the clean-clone e2e at a 1-minute load of 9.4, not waiting for it to fall to 8; both runs passed first time.

**Body.** 1,211 changed lines, 611 over 600; 736 are tests (353 unit, 383 e2e). The Tradeoffs line now says that under 20 rem the labels drop to `text-sm` (200 % shows at about 175 %). The large-text line says the cells carry every catalog ingredient.


## Comment 7992025458 at 2026-12-23T12:10:34Z

https://github.com/KaneNguyen03/poke-life/pull/85#issuecomment-7992025458

@coderabbitai review

