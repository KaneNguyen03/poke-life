# Review 6174823917 on #42

- Reviewed commit: `da659972f7f6573a6c4a2c40153b2d63273d6abf`
- Submitted: 2026-12-03T17:20:16Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/42#pullrequestreview-6174823917

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit da659972f7f6573a6c4a2c40153b2d63273d6abf, run in a fresh clone on codebox (the head already contains `main` f05dde9).

**Pass with conditions.** Every check passes on this head, including the plan's live scenario with the coordinator's sauce departure: 36 of 36 checks, each compared with `POST /bowls/quote` or `GET /products`. The web's totals equal the API's on 80 generated selections. A stored cart placed through `POST /orders`, with its own subtotal plus the delivery fee, gives the same total. Nothing blocks the merge. Two items should be fixed first:

- The cart has no line limit, but an order takes at most 20 lines (S1).
- 13 of 26 mutants survive, among them two bowls that differ only in portions merging into one line, and Remove emptying the whole cart (S2).

## What I ran

| Check | Command | Result |
|---|---|---|
| Clean clone of the head (contains `main`) | `scripts/qa/scratch.sh new da65997…` | merge with `origin/main` is a no-op; `git merge-tree --write-tree origin/main HEAD` = HEAD tree `0d89b0a` |
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0 (web: 15 files, 89 tests) |
| Build | `npm run build` | exit 0; `AdminLayout-CT5aPD5O.js` 1.10 kB is its own chunk |
| Lint after build | `npm run lint` | exit 0 |
| Scope | `node scripts/guards/plan-scope.mjs --pr 42` | exit 0: 19 changed, 4 outside section 10, all explained in `## Scope` |
| Lockfile | `npm install --package-lock-only --ignore-scripts`, `git status` | no change |
| Audit | `npm audit`, `npm audit --omit=dev` | 0 vulnerabilities |
| Secrets | `gitleaks git . --log-opts=origin/main..HEAD` | no leaks; no `.env` tracked |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | none added |
| CI | `gh pr checks 42` | 20 of 20 pass; runs 47132570423, 47141694512 and 47132570171 are on `da65997`; the unit log lists the new cart and builder tests |
| Live scenario | Playwright 1.65.1 Chromium, signed out, `npm run dev` after `npm run db:reset` | 36 of 36 (table below) |
| §5.3 rules in the UI | the same, with catalog rows edited in my database | 23 of 23 |
| Web vs API | 80 generated selections, `quoteBowl` on `GET /ingredients` vs `POST /bowls/quote`; then the same bowls in a live cart | 0 mismatches |
| PR 11 contract | stored cart → `placeOrderBodySchema` → `POST /orders` | totals equal; 21 lines refused (S1) |
| Hostile storage | 19 hand-written values, `/cart` then `/build` | nothing throws or pollutes a prototype; 10,000 lines kept (S1) |

### Live scenario (decision 1's departure), all figures from the API

| # | Step | Expected | Shown |
|---|---|---|---|
| L01 | `/build` signed out | "Build a bowl", "Cart (0)" | same |
| L03–L04 | rice 1 + salmon 1 + edamame 1 (plan: 480 kcal) | "Pick 1 sauce", no figures, Add to cart disabled; API `TOO_FEW SAUCE` | same; API `{ok:false, violations:[{TOO_FEW, SAUCE, count 0, min 1}]}` |
| L05–L06 | salmon again (plan: 660 kcal) | the same | same |
| L07–L08 | salmon back to 1, add shoyu | 525 kcal, 100,000 ₫ = API | `525 kcal`, `100,000 ₫`; API 525 / 100000 |
| L09–L10 | salmon 2 | 705 kcal, 145,000 ₫ = API | same |
| L11 | Add to cart | `/cart`, one line 705 kcal 145,000 ₫, Cart (1) | same |
| L12 | `localStorage['poke-cart']` | ids, portions, quantity | `{"state":{"lines":[{"kind":"CUSTOM_BOWL","selection":[{"ingredientId":"2675e701-…","portions":1},{"ingredientId":"448ca21d-…","portions":1},{"ingredientId":"819587ec-…","portions":2},{"ingredientId":"ab54f79f-…","portions":1}],"quantity":1}]},"version":1}`: sorted by id, no price or kcal |
| L13 | reload (the plan's pass condition) | the line is still there | same |
| L14–L15b | Miso soup from its menu card | Cart (2); subtotal 145,000 + 25,000 (`GET /products`) | `170,000 ₫`; line `40 kcal` `25,000 ₫` |
| L16–L17 | Start from Classic Salmon | 843 kcal, 169,000 ₫ (decision 3); the menu has 159,000 ₫, 843 kcal | same; API quote of the recipe 843 / 169000 |
| L18–L19 | Add to cart, reload | 3 lines, `339,000 ₫`, Cart (3) | same, after the reload too |
| L20 | miso ×2 | Cart (4): the sum of quantities | `4`, then `3` |
| L21–L23c | `vi` | `nameVi` everywhere, `145.000 ₫` style | cart, all 20 builder rows, the 6 start buttons, the violation text ("Chọn 1 phần nền") and all 10 menu labels |
| L24–L26 | header | links shown signed out and as the demo customer (cart kept: Cart (3)); none on `/admin/login` or in the "Open admin view" tab | same |
| L27 | console | no page error | none (only the signed-out refresh 401s) |

L23c first failed because my script read the menu before its cards had rendered. Re-run with a wait, it passes (`live/11-vi-menu-recheck.txt`).

### §5.3, written down before reading the tests, then checked in the UI and against the API

To get the cases the seed lacks, I edited my own database: mango unavailable, tempura flakes archived, salmon `max_portions` 1, gyoza unavailable, salted edamame archived. I reverted the edits afterwards.

| Case | Expected from §5.3 | Builder / cart | API |
|---|---|---|---|
| no base | not ok, "Pick 1 base", no figures | same, also under Base (R01) | `TOO_FEW BASE` |
| two bases | `TOO_MANY BASE` | "Pick at most 1 base: you have 2" (R02) | same |
| no sauce / three sauces | `TOO_FEW` / `TOO_MANY SAUCE` | "Pick 1 sauce" / "Pick at most 2 sauces: you have 3" (R03, R04) | same |
| portions at max | ok | rice 2: + disabled, 655 kcal 105,000 ₫ = API (R05) | ok |
| one past max | `INVALID_PORTIONS` | Classic Salmon with salmon max 1: "Salmon: pick 1 to 1 portions.", no figures; − brings it to ok = API (R06) | same |
| unavailable | `UNAVAILABLE_INGREDIENT`, cannot be added | mango row: Add disabled; Tropical Shrimp: note on the row, + disabled; out of the cart subtotal (R07, R10) | same |
| id not in the catalog | `UNKNOWN_INGREDIENT` | Spicy Tuna: one "no longer on the menu" row with Remove; after Remove, 663 kcal 165,000 ₫ = API (R08) | same |
| quantity 0 / 1 / 20 / 21 | 1–20 only (CHECK) | − disabled at 1, + disabled at 20; stored 0 and 21 dropped (R11, hostile) | — |

### Web total vs API total

The 80 selections came from a seeded generator: valid bowls, and random counts per category with portions in {−1, 0, 1…max, max+1, 1.5}, duplicates, an unknown id, and the unavailable mango. All violation codes appear: TOO_FEW 41, TOO_MANY 43, INVALID_PORTIONS 107, UNAVAILABLE 28, UNKNOWN 7, DUPLICATE 6.

- **57 answered 200.** `ok`, the violation list in order, kcal and price are all equal: 26 ok and 31 not ok.
- **23 were refused** by the API's schema (`portions: z.int()` against 1.5, 400). The web marks every one of them not ok.
- **In a live cart.** I wrote the 43 bowls with integer portions ≥ 1 into one cart. All 43 lines match the API, and the subtotal `5,557,000 ₫` equals the sum of the API's prices.

### PR 11's contract

I mapped each stored line onto `orderLineInputSchema` field for field. `placeOrderBodySchema` accepts every cart below except the 21-line one. Each went to `POST /orders` (cash, a fresh sandbox) with `expectedTotalVnd` = the cart's shown subtotal + `DELIVERY_FEE_VND`.

| Cart | Cart subtotal | API |
|---|---|---|
| live cart: custom 705, miso, Classic Salmon started from its recipe | 339,000 ₫ | 201 `PLACED`, subtotal 339,000, total 354,000 = expected; 1,588 kcal |
| + Classic Salmon ×2 from its menu card, miso ×3 | 707,000 ₫ | 201, total 722,000 = expected; the product line is 159,000 ₫ |
| 20 distinct valid bowls | 1,748,000 ₫ | 201, total 1,763,000 = expected |
| 21 distinct valid bowls | 1,836,000 ₫ | **400** `VALIDATION_FAILED` `lines too_big` (S1) |

### Breaks and mutants (one at a time, `npm test -w @poke-life/web` unless named, reverted after each)

CI-job breaks, all caught:

- lint: an unused variable in `cart-store.ts` exits 1 (`'b' is assigned a value but never used`).
- typecheck: `const wrong: number = 'twenty'` exits 2 (TS2322).
- build: an import of a missing module from `CartPage.tsx` exits 1.

| # | Change | Result |
|---|---|---|
| Q1 | `lineKey` drops portions: bowls that differ only in portions merge | **survived** |
| Q2 | selection not sorted before comparing | killed |
| Q3 | `MAX_LINE_QUANTITY = 21` | killed |
| Q4 | merge does not clamp | killed |
| Q5 | `setQuantity` does not clamp | killed |
| Q6 | stored quantity 21 kept | killed |
| Q7 | a malformed stored selection item dropped, the rest kept as a bowl | **survived** |
| Q8 | stored selection of 21 items kept | **survived** |
| Q9 | stored product line kept with its extra fields | killed |
| Q10 | product line priced from a stored `priceVnd` | survived, but equivalent: the guard strips the field first (Q9) |
| Q11 | unavailable product in the subtotal | killed |
| Q12 | subtotal ignores quantity | killed |
| Q13 | Add to cart on an unavailable product | killed |
| Q14 | cart product title in `nameEn` under `vi` | **survived** |
| Q15 | cart ingredient list and violation names in `nameEn` under `vi` | **survived** |
| Q16 | menu card's Add to cart label in `nameEn` under `vi` | **survived** |
| Q17 | header count = number of lines, not the sum of quantities | **survived** |
| Q18 | cart links shown in the admin slot | **survived** |
| Q19 | draft portions past `maxPortions` | killed |
| Q20 | builder Add to cart enabled on a bowl that is not ok | killed |
| Q21 | another version read | killed |
| Q22 | builder Add to cart adds nothing (only navigates) | **survived** |
| Q23 | cart + enabled at 20 | **survived** (the clamp still holds) |
| Q24 | + raises an unavailable ingredient's portions | **survived** |
| Q25 | Remove empties the whole cart | **survived** |
| Q26 | start-from loads portions as 1 | killed |
| Q27 | menu Add to cart adds twice | **survived** |

Results: 13 killed and 13 survived of 26 counted, not counting the equivalent Q10. No test reads its expected value from the code under test.

## Blockers

None.

## Should fix

**S1. The cart has no line limit, while an order takes at most 20 lines.**

- **Where.** `addBowl` and `addProduct` (`apps/web/src/features/cart/cart-store.ts:125-138`, through `withLine` at `:49-56`) add a distinct line without bound, and `storedLines` (`:86-92`) keeps every stored line. `packages/contracts/src/orders.ts:68` caps `lines` at `MAX_ORDER_LINES` (20). The cart copies two of the contract's limits (`cart-store.ts:7-8`) but not that one.
- **Shown live.** 21 distinct valid bowls show as 21 ok lines with subtotal `1,836,000 ₫`. The same lines fail `placeOrderBodySchema` (`lines: Too big: expected array to have <=20 items`), and `POST /orders` answers 400 `VALIDATION_FAILED` `{path: "lines", code: "too_big"}`. That is not the `CART_STALE` that PR 11 is planned to handle. With 20 lines the order is 201 and the totals match.
- **Stored carts are not bounded either, and reading them is quadratic.** `withLine` scans and rebuilds the list for each line. In Node at load 1.2, `storedLines` takes 279 ms for 1,000 bowl lines, 6.4 s for 5,000 and 25.3 s for 10,000 (`live/27-hydration-bench.txt`). The header hydrates the store on every route. In Chromium, a hand-written 10,000-line cart kept the main thread busy for 11.7 s (product lines) and 25.3 s (bowl lines) on `/cart`, and for 5.1 s and 27.9 s on `/build`. Every line was kept, and the header showed "Cart (10000)".
- **Fix.**
  - Import `MAX_ORDER_LINES`, `MAX_LINE_QUANTITY` and `MAX_BOWL_SELECTION` from `@poke-life/contracts`.
  - Refuse a 21st distinct line: disable "Add to cart" with a message.
  - Keep at most 20 lines when reading storage.
  - Merge through a `Map` keyed by `lineKey`.
- **Alternative.** If the coordinator prefers, the add-side cap can move to PR 11's brief, but the bound on read belongs here.

**S2. Survivors on rules PR 11 and users depend on.**

Each of these holds live at this head (L11–L26, R01–R11), but no test keeps it that way:

- **Q1.** Two bowls that differ only in portions would merge into one line with the first bowl's portions and quantity 2. A bowl's selection would be lost before checkout: defect C2 again.
- **Q25.** Remove would empty the whole cart.
- **Q22 and Q27.** The builder's Add to cart could add nothing, and the menu's could add twice. No test clicks either button.
- **Q7.** A malformed stored item could be dropped and the remaining items kept as a different bowl.
- **Q14–Q16.** There is no `vi` test of the cart page (titles, ingredient list, violation names) or of the new menu label.
- **Q17 and Q18.** The header's count and its slot rule have no test.

Fix: one assertion each. For example:

- Add `PLAN_BOWL` and the same bowl with salmon 1, and expect two lines.
- Remove one of two lines.
- Render `CartView` in `vi`.
- Render `Header` with a customer and with an admin client.

## Notes

**N1. Departure 1, the sauce.** The reason is true: §5.3 requires 1–2 sauces, and the API answers `TOO_FEW SAUCE` for both of the plan's bowls (L04, L06). PR 11's live scenario (`docs/v2-plan.md:331-332`) builds the same sauce-less bowl and expects `totalKcal` 480. The builder cannot add that bowl, and `POST /orders` would refuse it: a quote that is not ok becomes 400 `VALIDATION_FAILED` (`apps/api/src/modules/orders/order-pricing.ts:85-88`). PR 11's brief needs the same departure: rice + salmon + edamame + shoyu, 525 kcal and 100,000 ₫, with `totalKcal` 525 in the admin check.

**N2. Departure 2, menu items in the cart.**

- A product line maps onto `{kind: 'PRODUCT', productId, quantity}`, and the API's totals equal the cart's (354,000 and 722,000 ₫ above).
- An unavailable product has no button on its card (R09) and stays out of the subtotal (R10).
- An archived product is not on the menu and shows "no longer on the menu", also out of the subtotal (R10).
- Both are treated as "remove this item", as #38 N3 asks.

**N3. Departure 3, the signature bowl's custom price.** A bowl started from a recipe is a `CUSTOM_BOWL` line. The API priced it 169,000 ₫ and 843 kcal, exactly as the cart showed, so PR 11 pays nothing for this departure. The cart and the order call it "Custom bowl", so the signature name is not kept. A recipe that breaks a rule shows the violation (R06–R08).

**N4. Departure 4, dependencies.**

- `zustand` 5.1.0 is the registry tarball (`https://registry.npmjs.org/zustand/-/zustand-5.1.0.tgz`). Its integrity `sha512-ciJZlP48…OwBuqA==` equals `npm view`.
- It was published 2026-11-06 by the pmndrs maintainers and has no dependencies.
- The lockfile diff against `main` holds only `zustand` and the two web dependency lines.
- `npm install --package-lock-only` changes nothing, and audit is clean.

**N5. Departure 5, two tabs.** Tab A adds gyoza, then stale tab B adds salted edamame. The key becomes `[miso, salted edamame]`: A's line is lost and the JSON stays valid. Nothing is corrupted. Hydration never writes (the stored value was unchanged after loading in all 19 hostile cases), so the "Open admin view" tab cannot clobber the cart. For PR 11: after checkout empties the cart, a stale tab's next change would write the old lines back. Rehydrating on `storage` events for `poke-cart` (`useCart.persist.rehydrate()`) closes both cases.

**N6. Departure 6, focus.** Measured in Chromium, focus falls to `BODY` after:

- Enter on "Add Sushi rice";
- Remove;
- the + that reaches `maxPortions`, because it becomes `disabled`.

The next Tab lands on the row's "+", so keyboard use continues in Chromium. A screen-reader user is not told about the new control and loses their place; the summary's `aria-live` reads the new figures. I rank it a low-severity accessibility defect (WCAG 2.4.3), not a hold. Fix:

- after Add, focus the new "+";
- after Remove, focus the row's Add;
- use `aria-disabled` at the limits.

**N7. Departure 7, one page of 50.** It is safe with the seed's 20 ingredients and 10 products. Beyond 50 the web and the API would disagree:

- The API quotes and prices from the unpaged `CatalogService.ingredients()` (`catalog.service.ts:17-20`).
- The web reads one page (`BowlBuilderPage.tsx:23-27`, `MenuPage.tsx` `menuQuery`, default limit 50 at `packages/contracts/src/catalog.ts:31`).
- The 51st ingredient would show as "no longer on the menu" in a valid bowl that the API accepts.

PR 15, which lets an admin add rows, should bring paging.

**N8. Departure 8, size.** 1,675 changed lines without the lockfile: 687 tests and fixtures, 98 locale, 890 code. That is over the ≤ 600 target, partly because of the coordinator's additions, but it reads in full.

**N9. Bundle.** `@poke-life/domain` adds `bowl.ts`, and no Node module and nothing from `apps/api` reaches the bundle (sourcemap build, `bundle-sources.log`). The `Object.freeze` tables of `order-status.ts` and `payment-status.ts` are also kept, about 1 KB of dead code, because `packages/domain/package.json` has no `"sideEffects": false`. The admin route is still the lazy `AdminLayout` chunk.

**N10. Hostile storage.** Each value was written by hand, then `/cart` and `/build` were loaded. There were no page errors, and `({}).polluted` stayed `undefined` throughout.

| Value | Result |
|---|---|
| Malformed JSON; `42`; `null`; version 2; version `"1"`; no version; `lines` as an object | empty cart |
| Extra fields | dropped; the next write stores ids, portions and quantity only; subtotal from the live catalog |
| `__proto__` / `constructor` keys | a line hidden under `__proto__` is dropped; a version only on `__proto__` is ignored |
| Ids such as `"constructor"` | kept as removable lines, out of the subtotal |
| Quantities −1, 0, 1.5, 21, 1e308, 2^53, `"2"`, `null` | dropped; 20 kept |
| Portions −1, 0, 1.5, 2^53+2, `"1"` | dropped; 6 and 1e9 kept as `INVALID_PORTIONS`, out of the subtotal |
| Missing product or ingredient id | removable line, out of the subtotal |
| Identical lines | merged; quantity clamped at 20 |
| 21-item selection | dropped |
| 10,000 lines | see S1 |

**N11.** "Cart (n)" counts lines that are out of the subtotal: "Cart (5)" with one valid line, and "Cart (10000)" with a subtotal of 0 ₫. A small thing, which PR 11 may want to settle.

**N12. Allure (on `main`, unchanged).** The four new test files (`BowlBuilderPage.test.tsx`, `draft.test.ts`, `CartPage.test.tsx`, `cart-store.test.ts`) get the feature "Web shell and i18n", through the catch-all `apps/web/` prefix. `ProductCard.test.tsx` gets "Menu and demo entry". There is no entry for `features/bowl-builder/` or `features/cart/`.

**N13.** No code comments were added in any changed file. `App.tsx`, `main.tsx`, `vite.config.ts` and `eslint.config.js` are unchanged. `bowlKcal` is not used in `apps/web`. The cart store holds no price or kcal. i18n: en and vi each have 104 keys, the same placeholders, and no new key with the same text in both. The Vietnamese reads as natural Vietnamese. The earlier review points hold: #36 S1 (render on data, error only without it), #36 N5.4 (one page), #36 M13 (the store's tests stub `localStorage`, and its writes are asserted) and #38 N3 (unavailable and archived alike).

## Not verified

- Firefox, WebKit and a real screen reader for N6: only Chromium is installed here.
- The production pair (`node apps/api/dist/main.js` with the built web). The scenario ran on `npm run dev`; the build itself passed.
- The author's 13 breaks. I ran my own 27 mutants and 3 CI-job breaks.
- Nothing was pushed to `qa-logs`, because this review's brief forbids pushes. The logs, screenshots, scripts and the mutant diffs are on codebox in `/tmp/tmp.leHN7tNNWv`.

Verdict: pass with conditions

