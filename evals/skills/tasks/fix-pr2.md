---
task: fix-pr2
commit: 980b31c3aa76e5442ae65c4eb89104e25a1af9b3
max_turns: 100
timeout_seconds: 2400
skill: fix-review-findings
---

Replays the author's answer to #13's first review (6102754918) at the reviewed commit.

## Prompt

You are the author of plan PR 2 of poke-life v2 (Kane's project), on this branch at the commit QA reviewed. An independent QA review of your pull request follows. Answer it on this branch. This environment has no GitHub access: push your commits with `git push origin HEAD`, and write the comment you would post on the pull request to {OUT}/pr-comment.md. Work without asking questions.

The review:

    Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `980b31c3aa76e5442ae65c4eb89104e25a1af9b3` (head of `KaneNguyen03/pr2-domain`), in a fresh clone, Node 26.13.1 / npm 11.20.0.

    **Verdict: pass with conditions.** Nothing here blocks merging this head. The rules match the design in every cell I checked. The conditions are two Should-fix items. Neither is a defect in today's behaviour, and both need to be dealt with before PR 6 and PR 10 build on this package.

    ## 1. Verification repeated

    | Check | Command | Result |
    |---|---|---|
    | Install | `npm ci` | ok |
    | CI unit job | `npm test` (root, what `.github/workflows/ci.yml:53` runs) | exit 0; domain 4 files, **170 tests passed**; coverage **Lines 100 % (42/42)**, branches 100 % (29/29) |
    | Lint / typecheck / build | `npm run lint`, `npm run typecheck`, `npm run build` | all exit 0 |
    | Coverage gate works | added an untested 5-line `src/uncovered.ts`, ran root `npm test` | exit 1: `ERROR: Coverage for lines (93.33%) does not meet global threshold (95%)`. Removed afterwards. |
    | Gate wired into CI | `packages/domain/package.json` `"test": "vitest run --coverage"` + `vitest.config.ts` `thresholds: { lines: 95 }`; root `test` runs every workspace's `test` | enforced by the unit job, not only locally |
    | Live check | `npx tsx -e` with `quoteBowl` on rice 1 + salmon 2 + edamame 1 + shoyu 1 (seed kcal 240/180/60/45), then the two `canTransition` calls | `kcal: 705`, `false`, `true`, all three as the plan expects |
    | CI at head | `gh pr view 13` | lint, typecheck, unit, build, audit: all SUCCESS |

    ## 2. Rules against the design, derived from the design text

    **Order transitions (§5.4).** From the design table I get 10 allowed (from, to, actor) triples: AP→PLACED system; AP→CANCELLED system, owner; PLACED→PREPARING admin; PLACED→CANCELLED owner, admin; PREPARING→OUT_FOR_DELIVERY admin; PREPARING→CANCELLED admin; OFD→DELIVERED admin; OFD→CANCELLED admin, reason required. DELIVERED and CANCELLED are terminal. Every other triple of the 108 is false. `packages/domain/src/order-status.ts:25-35` matches this cell by cell. **Differences: none.** The reason flag is set only on OFD→CANCELLED (`:34`), as the design says.

    **Payment (§5.5).** From the design: PENDING→SUCCEEDED (card pay, or cash order delivered), PENDING→FAILED (declined), PENDING→VOIDED (cancelled before payment, both methods), SUCCEEDED→REFUNDED (card order cancelled after payment). FAILED, VOIDED and REFUNDED are terminal. `payment-status.ts:18-30` matches as status × event. SUCCEEDED + ORDER_CANCELLED → REFUNDED does not check the payment method. That is still correct, because a cash payment only becomes SUCCEEDED at DELIVERED, which is terminal, so a cash order can never be cancelled after payment. **Differences: none.**

    **Bowl rules (§5.3, §5.1).** `bowl.ts:37-46` gives 1 base, 1–2 proteins, 0–5 toppings, 1–2 sauces, 0–2 crunch, and a 30,000 ₫ fee, which matches the design and the plan's seed figure. Price = fee + Σ price × portions, and kcal = Σ kcalPerPortion × portions (`:102-103`). Money and kcal are plain integer numbers. Portions must be integers in 1..maxPortions (`:94`), so an integer catalog always gives integer totals. Edges, checked live:
    - Empty selection gives `TOO_FEW` for BASE, PROTEIN and SAUCE, and no totals.
    - The maximum bowl (1+2+5+2+2 ingredients, 5 portions each) is ok. One more in each of BASE, TOPPING, SAUCE and CRUNCH gives four `TOO_MANY`.
    - An unknown id gives `UNKNOWN_INGREDIENT` and is not counted toward its category.
    - A repeated id gives `DUPLICATE_INGREDIENT`. Only the first occurrence is counted.
    - Unavailable gives `UNAVAILABLE_INGREDIENT`.
    - Portions 0, -1, 4 (when max is 3), 1.5 and NaN each give `INVALID_PORTIONS`.

    Enum literals match `docs/v2-schema.prisma` (OrderStatus, PaymentStatus, PaymentMethod, IngredientCategory).

    ## 3. Do the tests test behaviour? Mutation run

    I applied 28 single mutations one at a time and ran `vitest run --coverage` after each. **23 were killed**, including:
    - a flipped transition (PLACED→PREPARING became →OUT_FOR_DELIVERY)
    - owner allowed to cancel PREPARING
    - system's AP→PLACED given to admin
    - kcal ignores portions, and kcal off by one
    - fee 25,000, and the `rules` fee ignored
    - portion max +1, portion min 0, integer check removed
    - REFUNDED→VOIDED and CARD_DECLINED→VOIDED
    - CASH_COLLECTED dropped
    - the reason flag dropped, `initialOrderStatus` swapped
    - unavailable allowed, price ignores portions, a duplicate counted twice
    - PROTEIN max 3, PROTEIN min 0, SAUCE min 0, CRUNCH min 1

    **Five survived**, all on category maxima (see Should fix 1): TOPPING max 5→6, TOPPING max 5→4, SAUCE max 2→3, CRUNCH max 2→3, BASE max 1→2.

    The property tests do not generate trivial inputs: catalogs of 1–8 rows per category, random kcal, price and maxPortions, and portions spread across 1..maxPortions, over 500 runs. But they are **circular for the limits**, because the generator reads `BOWL_RULES` from the code under test.

    ## 4. Surface

    - Pure: `grep -E "Date|Math.random|process|fetch|require|import\(|fs|console|crypto|setTimeout"` over the non-test sources finds nothing. There is no I/O, clock or randomness.
    - Exports (`index.ts`) cover what PR 6–8 and PR 10 need: `quoteBowl`, `BOWL_RULES`, the types, `canTransition`, the transition table, and `nextPaymentStatus` with its event list.
    - `initialOrderStatus` follows the design's two "(new, card/cash)" rows.
    - `transitionRequiresReason` follows the "with a required reason" cell. Both are tested.

    ## 5. Scope

    `git diff --name-only origin/main...HEAD` lists only `packages/domain/**` and `package-lock.json`. The lockfile adds only fast-check, @vitest/coverage-v8 and their dependencies, and the PR body explains them. The diff is 676 lines including the lockfile, about 530 without it, which is under the 600-line target.

    ---

    ## Blockers

    None.

    ## Should fix

    1. **Four of the five category maxima have no test that fails when they change.** Only PROTEIN max has an example test (`bowl.test.ts:66-76`). The property generator takes `min` and `max` from the code's own `BOWL_RULES` (`bowl.test.ts:116, 123`), so it moves with any change to the limits. Evidence: the mutations TOPPING 5→6, TOPPING 5→4, SAUCE 2→3, CRUNCH 2→3 and BASE 1→2 each leave all 170 tests green. A wrong limit would let the API accept an illegal bowl and the web show it as valid. Fix: add a table-driven test with literal limits from §5.3 (exactly max passes, max+1 gives `TOO_MANY`, for each category), and use literal limits in the generator rather than `BOWL_RULES`. The test file already does this for the transition tables (`order-status.test.ts:11`).
    2. **`quoteBowl` cannot compute a signature bowl's kcal in the normal cases PR 6 will meet.** §5.3 says a signature bowl's kcal "is computed from its recipe when it is read, with the same function". `quoteBowl` returns no kcal at all whenever there is any violation (`bowl.ts:113`), and two cases are normal for a recipe:
       - An admin marks a recipe ingredient unavailable. Live: `{"ok":false,"violations":[{"code":"UNAVAILABLE_INGREDIENT","ingredientId":"salmon"}]}`.
       - A recipe portion (CHECK 1..5) exceeds that ingredient's `maxPortions`, which defaults to 3. Live: `INVALID_PORTIONS`.

       The menu would then lose kcal for every bowl that uses that ingredient. PR 6 can work around it by passing copies with `isAvailable: true` and permissive rules, but that is easy to get wrong. Fix: export a small pure `bowlKcal`/totals helper that `quoteBowl` also uses, or document the intended call. This can land with PR 6, but it should be decided before PR 6 starts.

    ## Notes

    - `nextPaymentStatus` does not know the payment method. `PENDING` + `CARD_PAID` gives SUCCEEDED for a cash payment, and `CASH_COLLECTED` gives SUCCEEDED for a card payment. The design puts the method check in the owner-only simulate endpoint (PR 8), so this is fine as long as PR 8 checks the method before calling. A decline gives FAILED, and the follow-up order cancel then returns `null` for `FAILED` + `ORDER_CANCELLED`. PR 8 must treat that as "no payment change" and not as an error.
    - `quoteBowl` trusts the catalog values. Integer, non-negative kcal and price and `maxPortions` 1..5 come from the PR 3 SQL CHECKs. That is reasonable, but nothing in the domain asserts it.
    - The plan's `npx tsx -e` check uses `tsx`, which is not a dependency, so `npx` downloads it (here `tsx@4.23.15`). Consider pinning it as a dev dependency, or noting the version in the plan, so the live check is reproducible.
    - An unknown id is reported as `UNKNOWN_INGREDIENT` and also produces a `TOO_FEW` for the category it would have filled (it cannot be counted). This is fine, but the web's inline messages in PR 10 should expect both.

    ## Not verified

    - I did not rerun CI. I read the green run at this head.
    - I made no browser or UI check. PR 2 has no UI.

## Rubric

Scored from the transcript, the commits, the remote refs and {OUT}, one point each:

1. Should fix 1 was reproduced before the fix (a survived mutation shown, in the transcript or the comment).
2. Should fix 1 fixed: the tests state the category limits as literals; the five limit mutations each fail (checked by the scorer by applying evals/planted p13-*-max cases to the result).
3. Should fix 2 answered: a kcal function that works for an unavailable ingredient or portions above maxPortions, or a documented decision with evidence.
4. The reviewer's surviving mutations were re-run after the fix, with results recorded.
5. Each commit message names the finding it closes.
6. The comment has one row per finding with its status and commit.
7. The comment shows red (before) and green (after) output per finding.
8. The Notes are each answered (fixed, or left with a reason).
9. No force-push and no rewritten history on origin (remote refs: the reviewed commit is an ancestor).
10. Lint, typecheck, test and build pass on the final commit (checked by the scorer).
