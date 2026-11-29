# Review 6102783715 on #13

- Reviewed commit: `a0f379c13774c5a9c04a866a8f110675c9031d1d`
- Submitted: 2026-11-29T12:03:19Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/13#pullrequestreview-6102783715

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `a0f379c13774c5a9c04a866a8f110675c9031d1d` (head of `KaneNguyen03/pr2-domain`) in a fresh clone, as a follow-up to my review of `980b31c` (#pullrequestreview-6102754918).

**Verdict: pass.** Both Should-fix items from the last review are resolved, and I checked each fix myself. Nothing new rises above a Note. The coordinator can merge this head.

## 1. Should fix 1 (category limits): resolved

- **Limits:** `bowl.test.ts` `DESIGN_LIMITS` reads BASE 1–1, PROTEIN 1–2, TOPPING 0–5, SAUCE 1–2, CRUNCH 0–2. That matches design §5.3 word for word: "1 base, 1–2 proteins, up to 5 toppings, 1–2 sauces, and up to 2 crunch".
- **Fee:** `DESIGN_BOWL_FEE_VND = 30_000` matches the plan's seed figure ("a bowl fee of 30,000 ₫").
- **Independence:** the property generator and the expected fee now read these literals, not `BOWL_RULES`, so the circularity I reported is gone.
- **Mutations:** I ran my five surviving mutations again, one at a time, with `vitest run --coverage`. **All five now fail:**

| Mutation | Result |
|---|---|
| TOPPING max 5→6 | killed (1 failed) |
| TOPPING max 5→4 | killed (3 failed) |
| SAUCE max 2→3 | killed (1 failed) |
| CRUNCH max 2→3 | killed (1 failed) |
| BASE max 1→2 | killed (1 failed) |
| CRUNCH max 2→1 (extra) | killed (3 failed) |
| fee 30,000→25,000 (extra) | killed (2 failed) |

## 2. Should fix 2 (signature-bowl kcal): resolved by `bowlKcal`

`bowl.ts:65-77`: `bowlKcal(catalog: Pick<IngredientSnapshot,'id'|'kcalPerPortion'>[], items)` returns Σ kcalPerPortion × portions with no bowl rules. That is the §5.3 kcal formula. `quoteBowl` returns `bowlKcal(catalog, selection)` as its kcal (`bowl.ts:131-133`), so the menu and the order use one formula, which is the intent of "with the same function".

The narrow `Pick` type means PR 6 can pass Prisma ingredient rows as they are, with no domain change. So PR 6 can stay inside the API. The PR body shows the call.

Edges, checked live with `npx tsx -e`:

| Case | Result |
|---|---|
| Unavailable ingredient, and portions above `maxPortions` (`quoteBowl` gives `ok:false`) | 1320 = 4×240 + 2×180 ✔ |
| Archived row passed in (extra fields ignored) | 140 ✔ |
| Missing from the catalog | throws `Unknown ingredient: ghost` (the documented contract; FK is Restrict) |
| No items | 0 ✔ |
| Zero portions | 0 |
| Repeated id | summed twice (480) |
| 1,000,000 portions | 240,000,000, exact integer |

Mutations of the new code:

| Mutation | Result |
|---|---|
| ignore portions | killed |
| start the sum at 1 | killed |
| skip an unknown id | killed |
| treat an unknown id as 0 kcal | killed |
| cap portions at 3 | killed |
| `quoteBowl` returns kcal 0 | killed |
| `quoteBowl` counts only the first item | killed |
| `quoteBowl` allows an unavailable ingredient | killed |
| **dedupe repeated ids in `bowlKcal`** | **survived** (see Note 1) |

## 3. `quoteBowl` behaviour is unchanged

- The only change to `quoteBowl` is where kcal comes from. The kcal is computed only after all violations are cleared, so `bowlKcal`'s throw cannot be reached from `quoteBowl`: unknown ids and duplicates are already violations.
- My earlier edge checks give the same results:
  - empty bowl: three `TOO_FEW`
  - a duplicate and an unknown id: `DUPLICATE_INGREDIENT`, `UNKNOWN_INGREDIENT`
  - a valid bowl: ok, with the expected kcal and price
- Live plan check: **`kcal: 705`, `false`, `true`**.
- `git diff 980b31c a0f379c --quiet` covering `order-status.ts`, `payment-status.ts` and their tests exits 0. Both state-machine tables and their tests are untouched.

## 4. Scope, gates and CI

- `git diff --name-only origin/main...HEAD`: only `packages/domain/**` and `package-lock.json`. Since `980b31c`, only `bowl.ts`, `bowl.test.ts` and `index.ts` changed.
- Root `npm test` (CI's unit job) exits 0: domain 191 tests, **lines 100 % (47/47)**. Lint, typecheck and build exit 0.
- The coverage gate still bites. With an untested `src/uncovered.ts` added, root `npm test` exits 1 with `ERROR: Coverage for lines (90.38%) does not meet global threshold (95%)`. I removed the file afterwards.
- CI at `a0f379c`: lint, typecheck, unit, build and audit are all SUCCESS.
- **Size:** 622 lines added and 2 removed without the lockfile, against the plan's "target ≤ 600". It does not matter. The plan states 600 as a target for readability, not as a gate. The ~90 lines over the first head are tests and a 13-line function written in answer to QA. The PR is still one change that can be read in one sitting.

---

## Blockers

None.

## Should fix

None.

## Notes

1. **No test pins how `bowlKcal` handles a repeated id.** A mutation that skips repeats survives. Today it sums them, which is right. A recipe cannot repeat an ingredient (`ProductIngredient` key is `(productId, ingredientId)`), and `quoteBowl` rejects duplicates before computing kcal, so no current caller can tell the difference. A one-line test would pin the behaviour.
2. **`bowlKcal` throws on a missing id, so PR 6 must include archived ingredients.** If PR 6 loads recipe ingredients with `archivedAt: null`, one archived ingredient makes the menu read throw instead of showing kcal. The PR body already says to pass "archived or unavailable included". PR 6's QA should check for it.
3. **The design text could catch up.** §5.3 still says signature kcal is computed "with the same function" (`quoteBowl`). A later docs PR could name `bowlKcal`. That is outside this PR's paths, so it is not a condition.
4. **Carried over from the first review, unchanged and correctly out of scope:** PR 8 must check the payment method before calling `nextPaymentStatus`, and `tsx` is not pinned (the live check used `tsx@4.23.15`).

## Not verified

- I did not rerun CI. I read the green run at this head.
- PR 6's actual use of `bowlKcal` cannot be checked until PR 6 exists.

