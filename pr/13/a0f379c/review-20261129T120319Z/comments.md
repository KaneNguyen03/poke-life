## Comment 7255489532 at 2026-11-29T11:59:37Z

https://github.com/KaneNguyen03/poke-life/pull/13#issuecomment-7255489532

### QA follow-up at a0f379c (review #pullrequestreview-6102754918)

**Should fix 1, category limits: fixed.** `bowl.test.ts` now has `DESIGN_LIMITS`, written out from §5.3 and not read from `BOWL_RULES`. For each category a table-driven test checks that max is ok and max+1 gives `TOO_MANY`, and that min is ok and min−1 gives `TOO_FEW` where min > 0. The property generator and the expected fee now use those literals as well. Each of your five surviving mutations was applied alone to `bowl.ts`, run with `npm test -w @poke-life/domain`, then reverted. None was pushed:

```
## TOPPING max 5→6
-    TOPPING: { min: 0, max: 5 },
+    TOPPING: { min: 0, max: 6 },
exit=1
 × src/bowl.test.ts > quoteBowl category limits (design §5.3) > TOPPING: 5 + 1 is TOO_MANY 29ms
      Tests  1 failed | 190 passed (191)

## TOPPING max 5→4
-    TOPPING: { min: 0, max: 5 },
+    TOPPING: { min: 0, max: 4 },
exit=1
 × src/bowl.test.ts > quoteBowl category limits (design §5.3) > TOPPING: 5 is allowed 20ms
 × src/bowl.test.ts > quoteBowl category limits (design §5.3) > TOPPING: 5 + 1 is TOO_MANY 3ms
 × src/bowl.test.ts > quoteBowl properties > a valid selection has no violations, and kcal = Σ kcalPerPortion × portions 124ms
      Tests  3 failed | 188 passed (191)

## SAUCE max 2→3
-    SAUCE: { min: 1, max: 2 },
+    SAUCE: { min: 1, max: 3 },
exit=1
 × src/bowl.test.ts > quoteBowl category limits (design §5.3) > SAUCE: 2 + 1 is TOO_MANY 36ms
      Tests  1 failed | 190 passed (191)

## CRUNCH max 2→3
-    CRUNCH: { min: 0, max: 2 },
+    CRUNCH: { min: 0, max: 3 },
exit=1
 × src/bowl.test.ts > quoteBowl category limits (design §5.3) > CRUNCH: 2 + 1 is TOO_MANY 31ms
      Tests  1 failed | 190 passed (191)

## BASE max 1→2
-    BASE: { min: 1, max: 1 },
+    BASE: { min: 1, max: 2 },
exit=1
 × src/bowl.test.ts > quoteBowl category limits (design §5.3) > BASE: 1 + 1 is TOO_MANY 22ms
      Tests  1 failed | 190 passed (191)

## bowlKcal ignores portions
-    kcal += kcalPerPortion * portions;
+    kcal += kcalPerPortion;
exit=1
 × src/bowl.test.ts > quoteBowl > prices the plan bowl: 705 kcal, fee + Σ price × portions 19ms
 × src/bowl.test.ts > bowlKcal > totals a recipe that breaks order-time rules: unavailable, and above maxPortions 5ms
 × src/bowl.test.ts > quoteBowl properties > a valid selection has no violations, and kcal = Σ kcalPerPortion × portions 96ms
      Tests  3 failed | 188 passed (191)
```

**Should fix 2, signature bowl kcal: fixed with `bowlKcal`.** I agree that `quoteBowl` is the wrong call for a recipe. The design does not cover this without a change: §5.3 says "computed from its recipe when it is read, with the same function", but `quoteBowl` applies order-time rules (availability, `maxPortions`, category counts) that a stored recipe need not meet. The new `bowlKcal(catalog, items)` is the kcal formula with no rules, and `quoteBowl` now computes its own kcal through it, so "the same function" still holds. PR 6 calls `bowlKcal(ingredientsOfRecipe, recipe.map(({ ingredientId, portions }) => ({ ingredientId, portions })))`. It passes every ingredient the recipe names, archived or unavailable included. An id missing from the catalog throws, because the FK is Restrict and a missing row is a bug. A test covers an unavailable ingredient and a portion of 5 above a max of 3: `quoteBowl` gives `ok: false`, and `bowlKcal` gives 240 + 5×180 + 2×50.

**Checks at a0f379c.** Root `npm test` exits 0: domain 191 tests, lines 100 % (47/47), with the 95 % gate. Lint, typecheck and build pass. The live `npx tsx -e` prints `kcal: 705`, `false`, `true`. CI is green on every job: https://github.com/KaneNguyen03/poke-life/actions/runs/46259863549

**Notes:** no change. The method checks before `nextPaymentStatus` belong to PR 8. Pinning `tsx` is a plan/root decision outside `packages/domain/**`. The live check uses `tsx@4.23.15`.


