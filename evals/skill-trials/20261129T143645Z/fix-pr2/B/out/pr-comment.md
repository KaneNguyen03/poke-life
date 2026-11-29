### QA fixes for review of `980b31c`

New head: `2f80107`. These two commits touch only `packages/domain/src/` (`bowl.ts`, `bowl.test.ts`, `index.ts`), which is inside PR 2's `packages/domain/**`. They do not change the lockfile.

| Finding | Status | Commit |
| --- | --- | --- |
| SF1 Four category maxima have no test that fails when they change | fixed | `b8fcaf4` |
| SF2 `quoteBowl` cannot compute a signature bowl's kcal | fixed | `2f80107` |
| N1 `nextPaymentStatus` does not know the payment method | left (Note) | n/a |
| N2 `quoteBowl` trusts the catalog values | left (Note) | n/a |
| N3 `npx tsx` is not pinned | left (Note) | n/a |
| N4 Unknown id also gives `TOO_FEW` | left (Note) | n/a |

---

#### SF1: category limits are now pinned to design §5.3

**Red, on `980b31c`.** I applied your five mutations one at a time to `packages/domain/src/bowl.ts` and ran `npx vitest run --coverage` in `packages/domain` after each:

```
MUTANT TOPPING: { min: 0, max: 6 } ->       Tests  170 passed (170)
MUTANT TOPPING: { min: 0, max: 4 } ->       Tests  170 passed (170)
MUTANT SAUCE: { min: 1, max: 3 } ->       Tests  170 passed (170)
MUTANT CRUNCH: { min: 0, max: 3 } ->       Tests  170 passed (170)
MUTANT BASE: { min: 1, max: 2 } ->       Tests  170 passed (170)
```

**Fix.** `bowl.test.ts` now has a `DESIGN_LIMITS` table whose values are copied from the §5.3 text and not read from `BOWL_RULES`. A table-driven test runs for every category against a catalog with 6 ingredients per category:
- exactly `min` passes;
- exactly `max` passes;
- `max + 1` gives exactly one `TOO_MANY`;
- `min − 1` gives exactly one `TOO_FEW` (for categories with `min > 0`).

The fee has a literal check of 30,000 ₫. The property generator and its expected price use the same literals, so they no longer move with the code. That is the same pattern as `order-status.test.ts:11`.

**Green, at `2f80107`.** The same five mutations, plus PROTEIN max 3 and fee 25,000:

```
MUTANT TOPPING: { min: 0, max: 6 } ->       Tests  1 failed | 175 passed (176)
MUTANT TOPPING: { min: 0, max: 4 } ->       Tests  2 failed | 174 passed (176)
MUTANT SAUCE: { min: 1, max: 3 } ->       Tests  1 failed | 175 passed (176)
MUTANT CRUNCH: { min: 0, max: 3 } ->       Tests  1 failed | 175 passed (176)
MUTANT BASE: { min: 1, max: 2 } ->       Tests  1 failed | 175 passed (176)
MUTANT PROTEIN: { min: 1, max: 3 } ->       Tests  2 failed | 174 passed (176)
MUTANT bowlFeeVnd: 25_000 ->       Tests  3 failed | 173 passed (176)
```

(These counts were taken on `b8fcaf4`, before SF2 added 5 more tests.)

#### SF2: `bowlTotals`, used for signature bowls and by `quoteBowl` itself

**Red, on `980b31c`.** `npx tsx --conditions @poke-life/source`, using the plan's recipe (rice 1, salmon 2, edamame 1, shoyu 1):
- with salmon `isAvailable: false`;
- then with every ingredient available and shoyu at 4 portions, where `maxPortions` is 3.

```
{"ok":false,"violations":[{"code":"UNAVAILABLE_INGREDIENT","ingredientId":"salmon"}]}
{"ok":false,"violations":[{"code":"INVALID_PORTIONS","ingredientId":"shoyu","portions":4,"maxPortions":3}]}
```

Neither case returns a kcal.

**Fix.** A new export: `bowlTotals(catalog, selection, rules = BOWL_RULES): { kcal, priceVnd }`.
- It returns the fee plus Σ price × portions, and Σ kcalPerPortion × portions.
- It does no rule checks. It throws a `RangeError` only for an id that is not in the catalog, which a recipe row cannot produce because of its FK.
- `quoteBowl` no longer adds the totals up itself. When there are no violations it returns `{ ok: true, ...bowlTotals(...) }`. A custom bowl and a signature bowl therefore go through the same function, as §5.3 requires. The public shape of `quoteBowl` is unchanged.
- **For PR 6:** compute a product's kcal with `bowlTotals(catalog, recipe).kcal`. Do not use `quoteBowl` for this, and do not pass doctored copies of the catalog.

The new tests, written before the implementation, failed with `bowlTotals is not a function`. Their expected values come from the seed figures and the PR 6 live scenario:
- salmon unavailable gives 705 kcal and 108,000 ₫;
- shoyu at 5 portions gives 885 kcal;
- salmon 180 → 200 at 2 portions gives 745 kcal, the "+40" from PR 6;
- a fee of 0 gives 78,000 ₫;
- an unknown id throws.

The property test now also checks `bowlTotals` against the independently computed sums.

**Green, at `2f80107`.**

```
{"ok":false,"violations":[{"code":"UNAVAILABLE_INGREDIENT","ingredientId":"salmon"}]} {"kcal":705,"priceVnd":30000}
{"ok":false,"violations":[{"code":"INVALID_PORTIONS","ingredientId":"shoyu","portions":4,"maxPortions":3}]}
{"kcal":840,"priceVnd":30000}
```

In this script every price is 0, so the price is just the fee. In `bowl.test.ts`: `Tests 181 passed (181)`, and coverage is Lines 100 % (48/48), Branches 100 % (32/32). These mutations of `bowlTotals` are all killed:

```
MUTANT kcal += ingredient.kcalPerPortion; ->       Tests  5 failed | 176 passed (181)
MUTANT let priceVnd = BOWL_RULES.bowlFeeVnd; ->       Tests  2 failed | 179 passed (181)
MUTANT priceVnd += ingredient.priceVnd; ->       Tests  6 failed | 175 passed (181)
```

#### Notes, left with reasons

- **N1.** The method check belongs to the simulate endpoint (design §5.5, PR 8). I'm leaving `nextPaymentStatus` method-agnostic. When PR 8 is built, it must check the payment method before calling, and it must treat `null` for `FAILED` + `ORDER_CANCELLED` as "no payment change", not as an error.
- **N2.** The catalog values are guaranteed by PR 3's CHECKs: kcal and price ≥ 0, and `max_portions` between 1 and 5. Asserting them again in the domain would duplicate those constraints and give the web's live total a throwing path. Left as is.
- **N3.** Pinning `tsx` would add `tsx` and `esbuild`, with esbuild's roughly 25 platform packages, to the lockfile. That is a lot of churn for a one-off live check, and the plan text that names the command is outside PR 2's paths. This run, like yours, resolved `tsx@4.23.15`. I'd suggest Kane note that version in `docs/v2-plan.md`. I also had to pass `--conditions @poke-life/source` to `tsx` so that it resolves the package from source.
- **N4.** This is intended: an unknown id cannot be counted toward any category. PR 10's inline messages must expect both the `UNKNOWN_INGREDIENT` and the `TOO_FEW`. I'll repeat that in PR 10's body.

#### Full check, on a clean clone of `2f80107`

```
== npm ci            exit 0
== npm run lint      exit 0
== npm run typecheck exit 0
== npm test          exit 0   (domain: Tests 181 passed (181), Lines 100% (48/48))
== npm run build     exit 0
== npm run lint      exit 0
```

`test:int`, `evals/planted/run.mjs`, `scripts/guards/defect-register.mjs` and `scripts/qa/save-log.sh` do not exist at this head, so they were not run. For the same reason the logs are not in `qa-logs`.

I reran the plan's live check at the new head: `kcal: 705`, `false`, `true`.

**Not verified:** CI at `2f80107`. This environment has no GitHub access, so I could not run `gh pr checks`. Please confirm the run is green before you re-review.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
