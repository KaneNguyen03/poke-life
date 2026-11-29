Plan PR 2 (`docs/v2-plan.md`), design §5.3–5.5. Depends on PR 1 (#12).

## What changes

All in `packages/domain` (pure TypeScript, no I/O):

- **`bowl-rules.ts`**: `BOWL_RULES`: bowl fee 30,000 ₫; 1 base, 1–2 proteins, 0–5 toppings, 1–2 sauces, 0–2 crunch.
- **`quote-bowl.ts`**: `quoteBowl(catalog, selection, rules = BOWL_RULES)` returns `{ ok: true, kcal, priceVnd }` or `{ ok: false, violations }`. It reports every violation at once: `UNKNOWN_INGREDIENT`, `UNAVAILABLE_INGREDIENT`, `DUPLICATE_INGREDIENT`, `INVALID_PORTIONS` (not an integer in 1..`maxPortions`), and `CATEGORY_COUNT`.
- **`order-status.ts`**: `ORDER_TRANSITIONS` holds the §5.4 table as data. Also adds `canTransition(from, to, actor)`, `transitionRequiresReason(from, to)` (true only for the failed-delivery cancel `OUT_FOR_DELIVERY → CANCELLED`), and `initialOrderStatus(method)`.
- **`payment-status.ts`**: `PAYMENT_TRANSITIONS` / `isPaymentTransition`, and `nextPaymentStatus(method, current, event)` for the events `PAY_SUCCEEDED`, `PAY_DECLINED`, `ORDER_DELIVERED` and `ORDER_CANCELLED`. It returns `null` when the event is invalid for that payment. It returns `current` when the event is valid but changes nothing (a paid card order being delivered).

## Decisions to check in review

- **Category limits count different ingredients, not portions.** For example, 5 toppings means 5 different toppings. Each one's portions are bounded by its `maxPortions`. The design does not say which, and this reading matches "each ingredient allows 1 to `maxPortions` portions".
- **Archived ingredients:** the caller leaves them out of the catalog it passes, so they come back as `UNKNOWN_INGREDIENT`. `isAvailable: false` gives `UNAVAILABLE_INGREDIENT`.
- **The bowl fee lives in `BOWL_RULES`.** The schema has no column for it. `quoteBowl` takes optional `rules` so a later PR can supply the fee from elsewhere.
- **`nextPaymentStatus` takes the payment method.** §5.5 depends on it: a cash payment succeeds on delivery, and only a card payment is refunded.

## Paths outside the section

- `package-lock.json`: the domain package gets two pinned devDependencies, `fast-check@4.11.0` (the property tests in design §10) and `@vitest/coverage-v8@5.1.2` (the coverage gate). `npm audit --omit=dev --audit-level=high` reports 0 vulnerabilities.
- **No change to `.github/workflows/ci.yml`.** The domain's `test` script is now `vitest run --coverage`, with `thresholds: { lines: 95 }` in `packages/domain/vitest.config.ts`. So the existing `unit` job (`npm test`) enforces the gate.

## Size

647 added lines excluding the lockfile, a little over the 600-line target. About 380 of them are tests: the transition tables are written out a second time by hand, so the tests don't read the data they check. The source is about 260 lines.

## Verification

**Automated** (run on this host, from the repository root):

- `npm run lint && npm run typecheck && npm test && npm run build`: all pass.
- Domain tests: 195 passed. Line coverage is 100 % (52/52); branches 58/58.
- Gate check: I added a file with an untested branch and set the threshold to 100. Vitest printed `ERROR: Coverage for lines (96.29%) does not meet global threshold (100%)` and exited 1, so a coverage drop fails CI.

The unit tests cover:

- all 36 order status pairs × 3 actors (108 named tests);
- the 25 payment pairs;
- `nextPaymentStatus` for 2 methods × 5 statuses × 4 events;
- the fast-check properties: on a random valid bowl, `kcal = Σ kcalPerPortion × portions`, price = fee + Σ price × portions, and a valid selection has no violations. A shuffled selection gives the same quote, and dropping the base always gives a violation.

**Live:** `npx tsx -e` with `quoteBowl` on rice 1 + salmon 2 + edamame 1 + shoyu 1. Passed:

```
kcal: 705
canTransition('PLACED','DELIVERED','admin') false
canTransition('OUT_FOR_DELIVERY','CANCELLED','admin') true
```

The exact command and the full transition-table report are in the PR comment.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
