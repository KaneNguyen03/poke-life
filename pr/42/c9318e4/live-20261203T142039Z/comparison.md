# PR 10 live scenario: comparison

Head c9318e4 (feat(web): bowl builder and cart, merged with main 5098fcf; the run on e04913e is kept at pr/42/e04913e/live-20261203T135804Z). Started with `npm run db:reset` (01-db-reset.txt), then `npm run dev`, readyz 200 (02-readyz.txt), then `node live.cjs` in a fresh signed-out Chromium context (03-browser.txt, live.cjs).

Plan conditions (docs/v2-plan.md PR 10, Live):

| Plan condition | Expected (plan) | Actual | Result |
|---|---|---|---|
| Signed out, build rice 1 + salmon 1 + edamame 1 | 480 kcal, 30,000 ₫ + three prices | "Pick 1 sauce", no kcal, no price, Add to cart disabled; `POST /bowls/quote` answers `TOO_FEW SAUCE` | departure (design §5.3: 1 to 2 sauces) |
| Add salmon again | 660 kcal | salmon 2 portions, still "Pick 1 sauce", no figures, disabled; API `TOO_FEW SAUCE` | departure (same rule) |
| (brief) − on salmon, add shoyu | 525 kcal, 100,000 ₫; API `{"ok":true,"kcal":525,"priceVnd":100000}` | same | pass |
| (brief) + on salmon | 705 kcal, 145,000 ₫; API `{"ok":true,"kcal":705,"priceVnd":145000}` | same | pass |
| Add to cart | /cart, one line 705 kcal and 145,000 ₫, cart-count 1 | same | pass |
| The bowl is still in the cart after a reload | same line and figures | same; stored `poke-cart` holds ids, portions and quantity only | pass |
| (brief) add miso-soup from its menu card | two lines, subtotal 145,000 + GET /products price 25,000 = 170,000 ₫, kept after a reload | same | pass (menu-to-cart departure) |
| (brief) start from Classic Salmon | 843 kcal, 169,000 ₫ in the builder; menu card 159,000 ₫ | same | recorded |

Every scripted check (results.json):

| Step | Condition | Expected | Actual | Pass |
|---|---|---|---|---|
| 03 | signed out: the header offers Sign in | `1` | `1` | pass |
| 03 | rice 1 + salmon 1 + edamame 1: violations (departure from the plan's 480 kcal step) | `["Pick 1 sauce"]` | `["Pick 1 sauce"]` | pass |
| 03 | no kcal and no price shown | `[null, null]` | `[null, null]` | pass |
| 03 | Add to cart | `"disabled"` | `"disabled"` | pass |
| 04 | salmon portions after + (the plan's "add salmon again") | `"2"` | `"2"` | pass |
| 04 | violations (departure from the plan's 660 kcal step) | `["Pick 1 sauce"]` | `["Pick 1 sauce"]` | pass |
| 04 | no kcal and no price shown | `[null, null]` | `[null, null]` | pass |
| 04 | Add to cart | `"disabled"` | `"disabled"` | pass |
| 04 | salmon portions after − | `"1"` | `"1"` | pass |
| 05 | rice 1 + salmon 1 + edamame 1 + shoyu 1 | `["525 kcal", "100,000 ₫", "enabled"]` | `["525 kcal", "100,000 ₫", "enabled"]` | pass |
| 06 | rice 1 + salmon 2 + edamame 1 + shoyu 1 | `["705 kcal", "145,000 ₫", "enabled"]` | `["705 kcal", "145,000 ₫", "enabled"]` | pass |
| 06 | POST /bowls/quote, shoyu bowl | `{"status": 200, "body": "{\"ok\":true,\"kcal\":525,\"priceVnd\":100000}"}` | `{"status": 200, "body": "{\"ok\":true,\"kcal\":525,\"priceVnd\":100000}"}` | pass |
| 06 | POST /bowls/quote, plan bowl | `{"status": 200, "body": "{\"ok\":true,\"kcal\":705,\"priceVnd\":145000}"}` | `{"status": 200, "body": "{\"ok\":true,\"kcal\":705,\"priceVnd\":145000}"}` | pass |
| 06 | POST /bowls/quote, no sauce (the plan's 480 kcal bowl) | `{"status": 200, "body": "{\"ok\":false,\"violations\":[{\"code\":\"TOO_FEW\",\"category\":\"SAUCE\",\"count\":0,\"min\":1}]}"}` | `{"status": 200, "body": "{\"ok\":false,\"violations\":[{\"code\":\"TOO_FEW\",\"category\":\"SAUCE\",\"count\":0,\"min\":1}]}"}` | pass |
| 06 | POST /bowls/quote, no sauce, salmon 2 (the plan's 660 kcal bowl) | `{"status": 200, "body": "{\"ok\":false,\"violations\":[{\"code\":\"TOO_FEW\",\"category\":\"SAUCE\",\"count\":0,\"min\":1}]}"}` | `{"status": 200, "body": "{\"ok\":false,\"violations\":[{\"code\":\"TOO_FEW\",\"category\":\"SAUCE\",\"count\":0,\"min\":1}]}"}` | pass |
| 07 | URL after Add to cart | `"http://localhost:22205/cart"` | `"http://localhost:22205/cart"` | pass |
| 07 | one line with 705 kcal and 145,000 ₫ | `[{"kcal": "705 kcal", "price": "145,000 ₫"}]` | `[{"kcal": "705 kcal", "price": "145,000 ₫"}]` | pass |
| 07 | cart-count | `"1"` | `"1"` | pass |
| 08 | after reload: the same line and figures | `[{"name": "Custom bowl", "kcal": "705 kcal", "price": "145,000 ₫", "quantity": "1", "ingredients": ["Sushi rice × 1", "Salmon × 2", "Edamame × 1", "Shoyu × 1...` | `[{"name": "Custom bowl", "kcal": "705 kcal", "price": "145,000 ₫", "quantity": "1", "ingredients": ["Sushi rice × 1", "Salmon × 2", "Edamame × 1", "Shoyu × 1...` | pass |
| 08 | after reload: cart-count | `"1"` | `"1"` | pass |
| 08 | stored cart: ids, portions and quantity only | `"{\"state\":{\"lines\":[{\"kind\":\"CUSTOM_BOWL\",\"selection\":[{\"ingredientId\":\"2675e701-156f-8a7e-8b30-7c07fe199900\",\"portions\":1},{\"ingredientId\"...` | `"{\"state\":{\"lines\":[{\"kind\":\"CUSTOM_BOWL\",\"selection\":[{\"ingredientId\":\"2675e701-156f-8a7e-8b30-7c07fe199900\",\"portions\":1},{\"ingredientId\"...` | pass |
| 08 | no figure in the stored cart | `[]` | `[]` | pass |
| 09 | cart-count after adding miso-soup on / | `"2"` | `"2"` | pass |
| 09 | two lines: the bowl, then the side with its figures from GET /products | `[{"name": "Custom bowl", "kcal": "705 kcal", "price": "145,000 ₫"}, {"name": "Miso soup", "kcal": "40 kcal", "price": "25,000 ₫"}]` | `[{"name": "Custom bowl", "kcal": "705 kcal", "price": "145,000 ₫"}, {"name": "Miso soup", "kcal": "40 kcal", "price": "25,000 ₫"}]` | pass |
| 09 | subtotal = 145,000 + the side price from GET /products | `"170,000 ₫"` | `"170,000 ₫"` | pass |
| 09 | after reload: both lines and the subtotal | `[[{"name": "Custom bowl", "kcal": "705 kcal", "price": "145,000 ₫", "quantity": "1", "ingredients": ["Sushi rice × 1", "Salmon × 2", "Edamame × 1", "Shoyu × ...` | `[[{"name": "Custom bowl", "kcal": "705 kcal", "price": "145,000 ₫", "quantity": "1", "ingredients": ["Sushi rice × 1", "Salmon × 2", "Edamame × 1", "Shoyu × ...` | pass |
| 10 | Classic Salmon as a custom bowl | `["843 kcal", "169,000 ₫"]` | `["843 kcal", "169,000 ₫"]` | pass |
| 10 | menu card of Classic Salmon (recorded next to the builder) | `["843 kcal", "159,000 ₫"]` | `["843 kcal", "159,000 ₫"]` | pass |
| all | no uncaught page error | `[]` | `[]` | pass |

29 of 29 checks pass. Full expected and actual values are in results.json and the per-step JSON files.
