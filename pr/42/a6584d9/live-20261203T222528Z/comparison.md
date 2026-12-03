# PR 42 fix round, live steps on a6584d9

Started with `npm run db:reset` (01-db-reset.txt), then `npm run dev`, readyz 200 (02-readyz.txt).
Then `node live.cjs` (the plan's steps, 03-plan-steps.txt, results.json) and `node fix-live.cjs`
(the fixes, 04-fix-steps.txt, fix-results.json), each scenario in a fresh signed-out Chromium context.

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
| S1-01 | lines stored after 9 menu items and 11 bowls added through the UI | `20` | `20` | pass |
| S1-02 | builder, a 21st distinct bowl: Add to cart and the notice | `{"addToCart": "disabled", "notice": "Your cart is full: 20 different items at most. Remove one to add another."}` | `{"addToCart": "disabled", "notice": "Your cart is full: 20 different items at most. Remove one to add another."}` | pass |
| S1-03 | builder, a bowl already in the full cart | `{"addToCart": "enabled", "notice": null}` | `{"addToCart": "enabled", "notice": null}` | pass |
| S1-04 | after adding it again: still 20 lines, that bowl at quantity 2 | `[20, 2]` | `[20, 2]` | pass |
| S1-05 | menu card of a 21st product (gyoza) | `{"addToCart": "disabled", "notice": "Your cart is full: 20 different items at most. Remove one to add another."}` | `{"addToCart": "disabled", "notice": "Your cart is full: 20 different items at most. Remove one to add another."}` | pass |
| S1-06 | menu card of a product already in the cart (miso soup) | `{"addToCart": "enabled", "notice": null}` | `{"addToCart": "enabled", "notice": null}` | pass |
| S1-07 | cart-line elements on /cart | `20` | `20` | pass |
| H-02 | a hand-written 25-line key: cart lines shown, Cart (n) | `[20, "20"]` | `[20, "20"]` | pass |
| H-03 | after the next change the key holds the first 20 lines | `[20, ["[{\"ingredientId\":\"2675e701-156f-8a7e-8b30-7c07fe199900\",\"portions\":1},{\"ingredientId\":\"819587ec-36e1-839a-92d8-55bd46cc020f\",\"portions\":1}...` | `[20, ["[{\"ingredientId\":\"2675e701-156f-8a7e-8b30-7c07fe199900\",\"portions\":1},{\"ingredientId\":\"819587ec-36e1-839a-92d8-55bd46cc020f\",\"portions\":1}...` | pass |
| T-01 | tab B opened after the bowl was added: Cart (n) | `"1"` | `"1"` | pass |
| T-02 | tab B's Cart (n) after tab A removed the bowl, before tab B writes | `"0"` | `"0"` | pass |
| T-03 | stored lines after stale tab B adds miso: only miso, the removed bowl not written back | `[{"kind": "PRODUCT", "productId": "f8c23912-6f31-8e40-ace8-b5a85908f5c5", "quantity": 1}]` | `[{"kind": "PRODUCT", "productId": "f8c23912-6f31-8e40-ace8-b5a85908f5c5", "quantity": 1}]` | pass |
| T-04 | tab A after a reload | `["Miso soup"]` | `["Miso soup"]` | pass |
| all | no uncaught page error | `[]` | `[]` | pass |
