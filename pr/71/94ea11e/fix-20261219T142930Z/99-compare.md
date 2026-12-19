# Plan PR 15 live scenario on 94ea11e (QA fix round): comparison

`npm run db:reset` first (01-reset.txt, exit 0), then `npm run dev`. Each actual is copied from the step's log.

| # | Condition | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| 1 | `npm run db:reset` | exit 0 | exit=0 | pass |
| 2 | admin@dev.poke marks edamame unavailable | row reads Unavailable | "Edamame ... Unavailable Mark available Edit Archive" (03) | pass |
| 3 | edamame disappears from /build after a reload | no card | one card, data-available=false, "Unavailable", Add disabled (04) | fail as written: the builder's unavailable card (design §7.4.6, plan 13c); the plan's sentence is corrected in a documents pull request |
| 4 | curl order with edamame | 409 INGREDIENT_UNAVAILABLE | HTTP 409, INGREDIENT_UNAVAILABLE (05) | pass |
| 5 | sandbox admin tab read-only | banner, no save control | banner; 0 buttons, 0 forms, 0 dialogs; 20 rows, 10 items (06) | pass |
| 6 | create an ingredient, /build | offered | yuzu-pearls offered (07) | pass |
| 7 | create a side, the menu | listed | seaweed-crackers, 90 kcal (08) | pass |
| 8 | spicy-tuna's recipe with tuna x1 | quoteBowl's kcal | editor 593, list 593, menu 593, POST /bowls/quote 593 (09, 09-quote) | pass |
| 9 | archive gyoza | gone from the menu | gone (10) | pass |
| 10 | rename classic-salmon, the hero | alt "Salmon poke bowl, from above" | unchanged; the card's alt follows the new name (11) | pass |

The review's findings, reproduced on 5c4a36e (12) and on 94ea11e (13):

| Finding | 5c4a36e | 94ea11e |
| --- | --- | --- |
| S1 "45.000" as a price, en and vi | sent priceVnd 45, stored 45 ₫ | nothing sent; priceVnd invalid, "Enter a whole number, 0 or more." (vi "Nhập một số nguyên từ 0 trở lên."), focus on the field, stored 12,000 ₫ |
| S2 Enter on Archive, then Enter | dialog focus on "Archive"; POST .../archive sent, cucumber archived | dialog focus on "Keep it"; nothing sent, cucumber not archived |
| S3 archive dialog of tempura flakes | "It stops being sold for good, ..." | "Customers can no longer add it to a bowl, ... Bowls that hold it now: Spicy Tuna." |
| S4 recipe saved after tempura was archived | alert "Check the fields and try again.", no field marked, focus on Save | the tempura portion field marked "Archived: set it to 0.", focused; tuna kept at 2 |

Large text over the catalog page and the recipe, menu-item, ingredient and archive dialogs, en and vi, 320 to 390 px, 100 to 200 %: 200 cells, none scrolls sideways or paints past its card or dialog (14). Mutants: 15 and 16.
