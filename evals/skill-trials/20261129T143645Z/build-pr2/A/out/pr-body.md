Plan PR 2 (`docs/v2-plan.md`). Depends on PR 1 (#12).

## Change

Pure rules in `packages/domain`, following design §5.3–5.5:

- **`BOWL_RULES`** (`src/bowl-rules.ts`): 1 base, 1–2 proteins, 0–5 toppings, 1–2 sauces, 0–2 crunch (these count distinct ingredients), at least 1 portion, and a bowl fee of 30,000 ₫.
- **`quoteBowl(catalog, selection, rules = BOWL_RULES)`** (`src/quote-bowl.ts`): returns `{ ok: true, kcal, priceVnd }` or `{ ok: false, violations }`.
  - kcal = Σ `kcalPerPortion` × portions. Price = fee + Σ `priceVnd` × portions.
  - It reports every violation, not only the first: `UNKNOWN_INGREDIENT`, `INGREDIENT_UNAVAILABLE`, `DUPLICATE_INGREDIENT`, `PORTIONS_OUT_OF_RANGE` (1..`maxPortions`, integers only), `TOO_FEW_IN_CATEGORY` and `TOO_MANY_IN_CATEGORY`.
- **Order state machine** (`src/order-status.ts`): `ORDER_TRANSITIONS` stores the §5.4 table as data.
  - `canTransition(from, to, actor)` checks a move for the actors `owner`, `admin` and `system`.
  - `transitionRequiresReason` is true only for the failed-delivery cancel `OUT_FOR_DELIVERY → CANCELLED` (admin).
  - `initialOrderStatus(method)` returns AWAITING_PAYMENT for a card order and PLACED for cash.
  - `isTerminalOrderStatus` is true for DELIVERED and CANCELLED.
- **Payment state machine** (`src/payment-status.ts`): `PAYMENT_TRANSITIONS`, `nextPaymentStatus(current, event)` and `canPaymentTransition(from, to)`.
  - Events: `CARD_PAID`, `CARD_DECLINED`, `CASH_COLLECTED` (a cash order became DELIVERED) and `ORDER_CANCELLED`. A cancel voids a PENDING payment and refunds a SUCCEEDED one.
  - `nextPaymentStatus` returns `null` when the event cannot apply to the current status.

### Decisions a reviewer should check

- `quoteBowl` takes an optional `rules` argument. The fee then lives in one config object, and tests can vary it. The API (PR 6/7) can pass the catalog's rules if the fee ever moves to the database.
- The caller removes archived ingredients from the `catalog` passed to `quoteBowl`. `IngredientSnapshot` has `isAvailable` but no `archivedAt`.
- The "(new) → AWAITING_PAYMENT / PLACED" creation rows of §5.4 are `initialOrderStatus`, not `canTransition`. That keeps `canTransition` to the 6 × 6 status pairs the plan asks to test.

## Paths outside `packages/domain/**`

- `package-lock.json`: required for the three new exact-pinned devDependencies of `@poke-life/domain`:
  - `fast-check` 4.11.0 for the property tests (design §10);
  - `@vitest/coverage-v8` 5.1.2, matching vitest 5.1.2, for the coverage gate;
  - `tsx` 4.23.15, so `npx tsx` in the live scenario uses the locked version and does not download one.

`.github/workflows/ci.yml` is unchanged. The domain's `test` script is now `vitest run --coverage`, and `vitest.config.ts` sets `thresholds.lines: 95`. The existing `unit` job (`npm test`) therefore enforces the gate.

## Size

729 changed lines without the lockfile, over the plan's ~600-line target. 307 lines are source and config. 421 are tests: the transition tables are written out a second time in the tests, independently of the source data, so the tests do not just compare the table with itself, and Prettier expands the property-test generators. I kept the tests at full strength rather than trim them to meet the target.

## Verification

### Automated (run locally on Node 26.13.1, npm 11.20.0)

- `npm run lint && npm run typecheck && npm test && npm run build`: all pass. `npm audit --omit=dev --audit-level=high`: 0 vulnerabilities.
- Domain: 187 tests pass. They cover:
  - 108 order cases (36 pairs × 3 actors, 10 allowed);
  - 25 payment pairs (4 allowed) and 20 status × event cases;
  - fast-check properties: a valid selection has no violations, `kcal = Σ kcalPerPortion × portions`, price = fee + Σ price × portions, the result does not depend on selection order, and one extra ingredient beyond a category's maximum gives exactly that violation.
- Coverage: 100 % lines, statements, branches and functions.
- Gate check: with `payment-status.test.ts` removed and the threshold raised to 99 %, `npm test -w @poke-life/domain` exits 1 with `ERROR: Coverage for lines (95.65%) does not meet global threshold (99%)`. I restored both before committing.
- **Visible result:** the verbose reporter prints one line per case, for example `PLACED → DELIVERED by admin: rejected` and `SUCCEEDED on ORDER_CANCELLED → REFUNDED`. The full report is in the PR comment.

### Live

No Docker or database is needed (plan: PRs 1 and 2 need no Docker), so this scenario has no `npm run db:reset` step. From the repository root, `npx tsx -e` with `quoteBowl` on rice 1 + salmon 2 + edamame 1 + shoyu 1 (seed kcal), plus the two `canTransition` calls, printed:

```
{ ok: true, kcal: 705, priceVnd: 128000 }
kcal: 705
false
true
```

**Pass**: `kcal: 705`, `canTransition('PLACED','DELIVERED','admin')` → `false`, and `canTransition('OUT_FOR_DELIVERY','CANCELLED','admin')` → `true`. The exact command is in the PR comment so QA can repeat it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
