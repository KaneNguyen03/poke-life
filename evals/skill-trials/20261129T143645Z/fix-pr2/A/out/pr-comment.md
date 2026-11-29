Thanks for the review. I have fixed both Should-fix items and one of the notes. The other notes need no code change here: each is about the contract a later PR depends on, and I give that contract below. New head: `a525e56` (two commits on top of `980b31c`).

## Should fix 1: category maxima are now tested against literal limits (`adf5d00`)

- `bowl.test.ts` now has its own `LIMITS` table with the §5.3 values written out as literals, the same way `order-status.test.ts` handles the transition table.
- For each category, a table-driven test checks:
  - exactly `max` passes;
  - `max + 1` gives exactly one `TOO_MANY`;
  - `min` passes;
  - for BASE, PROTEIN and SAUCE, `min - 1` gives exactly one `TOO_FEW`.
- One test asserts that `BOWL_RULES` equals `{ bowlFeeVnd: 30_000, categories: LIMITS }`.
- The property generator now reads `LIMITS` and a literal 30,000 ₫ fee instead of `BOWL_RULES`, so it no longer moves with the code under test.
- I reran your five surviving mutations one at a time with `vitest run`. All are now killed:

| Mutation | Result |
|---|---|
| TOPPING max 5→6 | 2 tests fail |
| TOPPING max 5→4 | 4 tests fail |
| SAUCE max 2→3 | 2 tests fail |
| CRUNCH max 2→3 | 2 tests fail |
| BASE max 1→2 | 2 tests fail |

## Should fix 2: `bowlTotals` for signature-bowl kcal (`adf5d00`)

- New export: `bowlTotals(catalog, selection, bowlFeeVnd = 30_000): { kcal, priceVnd }`.
  - It is pure and checks no rules.
  - It skips unknown ids and repeated ids (after the first), the same way `quoteBowl` counts them.
- `quoteBowl` now gets its totals from `bowlTotals`, so there is one formula. Its behaviour is unchanged: the 705 kcal plan bowl, the property tests and every violation case still pass.
- **Intended call for PR 6:** a signature bowl's kcal is `bowlTotals(catalog, recipe).kcal`. Do not use `quoteBowl` on a recipe, and do not pass it patched copies with `isAvailable: true` or loosened rules. The JSDoc says this.
- New tests cover a recipe with an unavailable ingredient at 5 portions when `maxPortions` is 3: `quoteBowl` rejects it and `bowlTotals` still totals it. Unknown and repeated ids, and the fee argument, are also covered. The property test now also checks `bowlTotals` on valid bowls.
- Live, with salmon marked unavailable: `quoteBowl` gives `{"ok":false,"violations":[{"code":"UNAVAILABLE_INGREDIENT","ingredientId":"salmon"}]}` and `bowlTotals` gives `{ kcal: 705 }`.
- Three more mutations, all killed:
  - `bowlTotals` ignores portions;
  - `bowlTotals` counts duplicates;
  - `bowlTotals` drops the fee.

## Notes

- **tsx (fixed, `a525e56`):** `tsx` is pinned at exactly `4.23.15` as a devDependency of `@poke-life/domain`. The lockfile change is only `tsx` and the `esbuild` platform packages it brings. One thing to correct in the plan: tsx does not apply the `@poke-life/source` export condition. Without a build, `import … from '@poke-life/domain'` fails with `Cannot find module …/dist/index.js`. The reproducible command is `npx tsx --conditions=@poke-life/source -e "…"`, which prints `{ ok: true, kcal: 705, … }`, then `false true`. I have not edited `docs/v2-plan.md`, because PR 2 may only touch `packages/domain/**`. Kane, please fold this into the plan text if you agree.
- **`nextPaymentStatus` does not know the payment method:** agreed, this is the contract. PR 8 must check the method before it sends `CARD_PAID` or `CASH_COLLECTED`, and must treat `null` (for example `FAILED` + `ORDER_CANCELLED`) as "no payment change", not as an error.
- **The catalog values are trusted:** this is intentional. The PR 3 CHECKs are the guard, and the domain stays free of validation for data that has already been validated.
- **An unknown id also gives `TOO_FEW`:** this is intentional, and PR 10's inline messages should expect both violations.

## Verification at `a525e56`

- Root `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`: all exit 0.
- Domain: **192 tests passed**, 0 skipped. Coverage is 100 % for lines (50/50) and branches (34/34). The 95 % gate is unchanged.
- I have not seen CI run on this head, because this environment has no GitHub access.

## Scope and size

- Changed paths: `packages/domain/**` and `package-lock.json`.
- The PR is now about 645 lines excluding the lockfile, up from about 530. That is **over the 600-line target**. Almost all of the growth is the new tests (about 85 lines). If you want, I can move the limit tests into a follow-up PR, but I would rather keep them with the code they protect.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
