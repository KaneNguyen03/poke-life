## Why

Plan PR 2: the pure rules that the API (PRs 6–8) and the web builder (PR 10) both use, so a bowl's kcal and price and every order and payment status change come from one place (design §5.3–5.5).

## What changed

- `bowl-rules.ts`: `BOWL_RULES`. 1 base, 1–2 proteins, 0–5 toppings, 1–2 sauces, 0–2 crunch, and a 30,000 ₫ bowl fee.
- `quote-bowl.ts`: `quoteBowl(catalog, selection)` returns `{ ok, kcal, priceVnd }` or every violation: unknown, unavailable or duplicate ingredient, portions outside 1..`maxPortions` (whole numbers only), and too few or too many ingredients in a category.
- `order-status.ts`: `ORDER_TRANSITIONS` as data. `canTransition(from, to, actor)` and `transitionRequiresReason`. OUT_FOR_DELIVERY → CANCELLED is admin-only and requires a reason (the failed-delivery cancel).
- `payment-status.ts`: `PAYMENT_TRANSITIONS`, `isPaymentTransition`, and `nextPaymentStatus(method, current, event)` for `CARD_PAID`, `CARD_DECLINED`, `ORDER_DELIVERED` and `ORDER_CANCELLED`.
- `vitest.config.ts`: a v8 coverage gate at 95 % lines. The package's `test` script is now `vitest run --coverage`, so CI's existing `unit` job enforces the gate.

## Scope

Everything is under `packages/domain/**`, except `package-lock.json`, which changes for the two new exact-pinned devDependencies `fast-check@4.11.0` and `@vitest/coverage-v8@5.1.2`. `.github/workflows/ci.yml` is untouched: the gate runs through `npm test`.

## Tradeoffs

- 662 changed lines without the lockfile, over the 600 target. 431 of those are tests (the 108 + 25 + 40 tables and the property tests). The code itself is 279 lines.
- For PR 6: `quoteBowl` treats "in the catalog" as "present in the `catalog` argument", so the caller decides whether archived rows are passed in. A signature bowl with an unavailable ingredient gets violations, not kcal, so PR 6 must decide what to pass for those recipes when it reads signature-bowl kcal through `quoteBowl` (§5.3).

## Blast Radius

New exports from `@poke-life/domain` only. Nothing imports them yet. Existing tests and builds are unchanged.

## Verification

- Unit, fresh clone of `cee57d6` after `npm ci`: `lint`, `typecheck`, `test`, `build` and `lint` again all exit 0. Domain: 195 tests pass, 100 % lines (51/51).
- All 36 order status pairs × 3 actors: 108 named cases, 10 allowed, with the expected values written as literals from §5.4. Every payment pair: 25 cases, 4 allowed. `nextPaymentStatus`: 40 cases, 7 valid.
- Property tests (fast-check): kcal = Σ kcalPerPortion × portions (and price = 30,000 + Σ price × portions); a valid selection has no violations; the result does not depend on order.
- Coverage ≥ 95 %: an untested 12-line file gives 86.44 % and `npm test` exits 1. That is one of 14 mutations, one per rule, and every one fails the tests (see the comment).
- Live (`npx -y tsx@4.23.15 --conditions=@poke-life/source -e`, quoteBowl on rice 1 + salmon 2 + edamame 1 + shoyu 1): **pass**.

| Condition | Expected | Actual |
| --- | --- | --- |
| kcal | `kcal: 705` | `kcal: 705` |
| `canTransition('PLACED','DELIVERED','admin')` | `false` | `false` |
| `canTransition('OUT_FOR_DELIVERY','CANCELLED','admin')` | `true` | `true` |

🤖 Generated with [Claude Code](https://claude.com/claude-code)
