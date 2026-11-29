## Why

Plan PR 2. The web (live total) and the API (stored total, transitions) need one pure source for the bowl rules and both state machines (design §5.3–5.5).

## What changed

- `BOWL_RULES`: 1 base, 1–2 proteins, 0–5 toppings, 1–2 sauces, 0–2 crunch (distinct ingredients), bowl fee 30,000 ₫.
- `quoteBowl(catalog, selection)` → `{ok, kcal, priceVnd}` or every violation: unknown, unavailable, duplicate, portions outside 1..`maxPortions` (whole numbers), category too few/many.
- `ORDER_TRANSITIONS` (data) + `canTransition(from, to, actor)` + `transitionRequiresReason` (true only for the failed-delivery cancel OUT_FOR_DELIVERY → CANCELLED, admin).
- `PAYMENT_TRANSITIONS` + `canPaymentTransition` + `nextPaymentStatus(status, trigger, method)`; `null` = trigger changes nothing.
- `vitest.config.ts`: verbose reporter (the report lists the full transition tables) and v8 coverage with a 95 % line threshold on every `npm test`, so CI's `unit` job enforces it.

## Scope

- `package-lock.json`: lockfile entries for the two new exact-pinned devDependencies of `@poke-life/domain`, `fast-check` 4.11.0 (property tests) and `@vitest/coverage-v8` 5.1.2 (coverage gate). `.github/workflows/ci.yml` is unchanged.

## Tradeoffs

- 656 changed lines without the lockfile, over the 600 target: 387 of them (59 %) are tests, which state each table as literals from the design. Order creation (card → AWAITING_PAYMENT, cash → PLACED) is not a status pair, so PR 7 sets it at insert. `canTransition` takes no reason; callers check `transitionRequiresReason` (the plan's live check expects `true` without one).

## Blast Radius

`packages/domain` only. Nothing imports the new exports yet (PRs 6, 7, 8 and 10 will). New devDependencies only; production audit is clean.

## Verification

- Fresh clone, `npm ci` → lint, typecheck, test, build, lint after build, `npm audit --omit=dev --audit-level=high`: all exit 0. All 36 order status pairs × 3 actors: 108 cases, 10 allowed. Every payment pair: 25 cases, 4 allowed. `nextPaymentStatus`: 40 cases. All pass.
- Property tests (fast-check): kcal = Σ kcalPerPortion × portions (and price = fee + Σ price × portions); a valid selection has no violations. Pass.
- Line coverage 100 % (45/45); the ≥ 95 % gate fails as it should (uncovered probe file: 68.18 %, `npm test` exit 1). Tests can fail: 18 mutations (each category limit, fee, kcal/price sums, portion range, availability, duplicates, the failed-delivery cancel and its reason, actor and payment-method changes). Every one is caught (exit 1); details in the comment.
- Live (`npx tsx -e`, tsx 4.23.15, node 26.13.1, on `a0fcb40`):

| Condition | Expected | Actual | Result |
|---|---|---|---|
| `quoteBowl` rice 1 + salmon 2 + edamame 1 + shoyu 1 | `kcal: 705` | `kcal: 705` | pass |
| `canTransition('PLACED','DELIVERED','admin')` | `false` | `false` | pass |
| `canTransition('OUT_FOR_DELIVERY','CANCELLED','admin')` | `true` | `true` | pass |

Not run here: `scripts/guards/*` (plan-scope, defect-register), `evals/planted`, `scripts/qa/save-log.sh` and `docs/quality/v1-defects.json` do not exist in this checkout; logs are in the PR comment instead of `qa-logs`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
