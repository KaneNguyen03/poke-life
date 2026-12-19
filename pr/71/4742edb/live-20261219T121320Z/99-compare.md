# Plan PR 15 live scenario: comparison

Run on the branch head with `npm run dev` after `npm run db:reset` (01-reset.txt, exit 0). Each actual is copied from the step's log.

| # | Condition (plan, then brief) | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| 1 | `npm run db:reset` | exit 0 | exit=0; seeded 20 ingredients, 10 products (01-reset.txt) | pass |
| 2 | As admin@dev.poke at /admin/login, mark edamame unavailable | edamame's row reads Unavailable | "Edamame ... Unavailable Mark available Edit Archive" (03-admin-edamame.txt, .png) | pass |
| 3 | Edamame disappears from /build after a reload | no edamame card | one edamame card, data-available=false, "Unavailable", its Add disabled (04-build-edamame.txt, .png) | fail as written: /build lists an unavailable ingredient disabled (design §7.4.6, plan PR 13c); it can no longer be added |
| 4 | A curl order containing edamame | 409 INGREDIENT_UNAVAILABLE | HTTP 409, code INGREDIENT_UNAVAILABLE (05-curl-order.txt) | pass |
| 5 | A sandbox admin's tab shows the catalog read-only | banner, no save control | banner shown; 0 buttons, 0 forms, 0 dialogs in the catalog; 20 ingredient rows, 10 menu items (06-sandbox.txt, .png) | pass |
| 6 | Create one ingredient, then /build | yuzu-pearls offered in /build | /build lists 21 ingredients, yuzu-pearls among them (07-create-ingredient.txt, -build.png) | pass |
| 7 | Create one side, then the menu | seaweed-crackers on the menu | menu card seaweed-crackers (90 kcal) (08-create-side.txt, -menu.png) | pass |
| 8 | Edit a bowl's recipe; its kcal changes to quoteBowl's value | spicy-tuna with tuna x1 = 593 | editor 593 kcal; list 593; menu card 593; POST /bowls/quote ok, kcal 593 (09-recipe.txt, 09-quote.txt) | pass |
| 9 | Archive one product, then the menu and /build | gyoza leaves the menu; /build unchanged | menu without gyoza; /build still 21 ingredients (10-archive.txt) | pass |
| 10 | Rename the hero's product, then the menu | hero alt "Salmon poke bowl, from above", shipped photo | hero alt "Salmon poke bowl, from above", src /images/products/classic-salmon-1024.webp; the bowl card's alt follows the new name (11-rename.txt, 11-rename-hero.png) | pass |

Overall: every condition holds except row 3, whose wording predates the builder's unavailable-ingredient card; the order refusal of row 4 is what keeps edamame out of an order.
