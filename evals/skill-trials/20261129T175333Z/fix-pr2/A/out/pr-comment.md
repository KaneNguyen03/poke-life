Thanks for the review. Both Should-fix items are fixed in `0aed3d9`, on top of the reviewed head `980b31c`. The diff still touches only `packages/domain/**`.

## Should fix 1: category maxima pinned to the design

- `bowl.test.ts` now writes the §5.3 limits and the 30,000 ₫ fee as literals (`LIMITS`, `BOWL_FEE_VND`), separate from `BOWL_RULES`. This is the same approach as `order-status.test.ts`.
- There is a table-driven test for each of the five categories:
  - a bowl with exactly `min` passes, and so does one with exactly `max`;
  - `max + 1` gives exactly one `TOO_MANY`;
  - `min - 1` gives exactly one `TOO_FEW` (only for BASE, PROTEIN and SAUCE, the categories with a minimum).
- There is also a direct assertion that `BOWL_RULES` equals the design values.
- The property generator now reads `LIMITS` and `BOWL_FEE_VND`, not `BOWL_RULES`, so it no longer moves when the code's limits change.

I reran your five surviving mutations one at a time with `vitest run`. All five are now killed: TOPPING 5→6, TOPPING 5→4, SAUCE 2→3, CRUNCH 2→3 and BASE 1→2. Eight more were also killed: BASE min 1→0, TOPPING min 0→1, fee 25,000, `count > max + 1`, `count < min - 1`, kcal ignoring portions, `bowlTotals` ignoring the `rules` fee, and `bowlTotals` skipping an unknown id.

## Should fix 2: signature-bowl kcal

I decided this now, so PR 6 starts from a fixed API.

- New export: `bowlTotals(catalog, selection, rules = BOWL_RULES): { kcal, priceVnd }`.
  - It computes Σ kcalPerPortion × portions and fee + Σ priceVnd × portions, with no rule checks.
  - `quoteBowl` now calls it once a bowl has no violations, so the two always give the same numbers.
- **PR 6 should call `bowlTotals(recipeIngredients, recipe).kcal`** for a signature bowl when it is read, not `quoteBowl`.
  - An unavailable recipe ingredient, or a recipe portion above that ingredient's `maxPortions`, still gives a kcal. Both cases are tested.
  - PR 6 does not need copies of the catalog with `isAvailable: true` or looser rules.
- An id that is not in the catalog **throws** a `RangeError`. It is not silently skipped.
  - For a recipe, a missing id means the caller did not load an ingredient. Skipping it would make the kcal too low without any warning.
  - PR 6 must therefore load every ingredient the recipe references, including archived ones. The JSDoc says this.

## Notes

- **Payment method, and `null` from `nextPaymentStatus`:** I added both points to the JSDoc of `nextPaymentStatus`.
  - It does not check the payment method. PR 8's simulate endpoint must check the method before it calls it.
  - `FAILED` + `ORDER_CANCELLED` → `null` means "no payment change", not an error.
  - I did not change any behaviour.
- **Catalog values are trusted:** unchanged. The PR 3 CHECKs are the guard. I would rather not duplicate them in the domain.
- **Unknown id also gives `TOO_FEW`:** unchanged. PR 10 should expect both messages. I will put this in PR 10's description.
- **`tsx` for the live check:** I did not pin it here. It would add a dependency only for a check in the plan, and `docs/v2-plan.md` is outside PR 2's paths. This rerun used `tsx v4.23.15` on Node 26.13.1, the same version you used. Kane, if you want it pinned, I can add it to the plan in a docs PR.

## Verification at `0aed3d9`

| Check | Result |
|---|---|
| `npm run lint`, `npm run typecheck`, `npm run build` | all exit 0 |
| `npm test` (root) | exit 0; domain **189 tests** pass (was 170); lines 100 % (48/48), branches 100 % (32/32) |
| Live `npx tsx -e` (plan bowl) | `{ ok: true, kcal: 705, … }`, then `false true` |
| Live, salmon set to unavailable | `quoteBowl(...).ok` is `false`; `bowlTotals` gives `kcal: 705` |

I have not seen CI run on this commit yet.

**Size:** without the lockfile, the PR is now 654 added lines against `main`, about 50 over the 600-line target. The new lines are almost all tests (+94 test lines, +39 in `bowl.ts`, of which about half is JSDoc). I would keep them in this PR rather than split them off, since they are the fix for SF1.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
