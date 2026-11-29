# QA review: feat(domain): bowl rules, totals and state machines

**Verdict: request changes.** The branch I reviewed is `pr` at `980b31c`, one commit on top of `main`. The state machines are correct and their tests check them properly. But the PR body describes a different revision from the code on the branch. Also, four of the five §5.3 category maxima can change without any test failing.

## Blocking

### 1. The PR body does not match the branch

The body describes a later revision ("after the QA fixes") that is not in `980b31c`:

| Body says | Branch has |
|---|---|
| `bowlKcal(catalog, items)` exported; `quoteBowl` uses it for kcal; long note on how PR 6 calls it | No `bowlKcal` anywhere (`grep -rn bowlKcal packages/` → nothing). `quoteBowl` sums kcal inline (`bowl.ts:100`). |
| Domain: 191 tests, lines 100 % (47/47) | `npm test -w @poke-life/domain`: **170** tests, lines 100 % (**42/42**) |
| Category limits tested against §5.3 literals (max ok, max+1 `TOO_MANY`, min ok, min−1 `TOO_FEW`) | Only PROTEIN max+1 and the three `TOO_FEW` at count 0 are tested (`bowl.test.ts:54-77`) |
| "the generator uses the same literals" | The generator reads `BOWL_RULES.categories[category]` (`bowl.test.ts:117,126`) |
| CI green at `a0f379c` | `a0f379c` is not in this repository (`git cat-file -t a0f379c` → not a valid object) |
| ~620 changed lines without the lockfile | 530 insertions in `packages/domain` |

Either the fix commit was never pushed, or the body was written for a different branch. Please push the revision the body describes, or rewrite the body to describe `980b31c`. Until then, the Verification section can't be trusted, and a reviewer approving this would be approving code they haven't seen. The `bowlKcal` paragraph is also a contract PR 6 will rely on ("throws on a missing id"), and that function doesn't exist here.

### 2. The category limits are only checked against themselves

The property test builds its "valid" bowls from `BOWL_RULES`, and `quoteBowl` checks against `BOWL_RULES`. So if a limit in `BOWL_RULES` is wrong, the generator makes the same mistake and the test still passes. The example tests only reach PROTEIN max+1 and min−1 for BASE, PROTEIN and SAUCE.

I changed `bowl.ts` one mutation at a time and ran the domain tests (`npx vitest run --root packages/domain`), then restored the file:

| Mutation | Result |
|---|---|
| `BASE: { min: 1, max: 2 }` (two bases allowed) | **survived** |
| `TOPPING: { min: 0, max: 4 }` (5 toppings rejected) | **survived** |
| `SAUCE: { min: 1, max: 1 }` (2 sauces rejected) | **survived** |
| `CRUNCH: { min: 0, max: 3 }` (3 crunch allowed) | **survived** |
| `count > max` → `count >= max + 1 && category !== 'TOPPING'` (TOPPING max never enforced) | **survived** |
| `PROTEIN: { min: 1, max: 3 }` | killed |
| `TOPPING: { min: 0, max: 99 }` | killed (only because the generator then fails) |

So 4 of the 5 §5.3 maxima (and the TOPPING max check) are not tested. The API (PR 6–8) and the web (PR 10) will both trust these limits, so a wrong one would ship to both.

Fix: add a table test written with the §5.3 numbers typed in, not read from `BOWL_RULES`:

```ts
const LIMITS = { BASE: [1, 1], PROTEIN: [1, 2], TOPPING: [0, 5], SAUCE: [1, 2], CRUNCH: [0, 2] } as const;
```

For each category, test min and max (ok), min−1 when min > 0 (`TOO_FEW`) and max+1 (`TOO_MANY`). The test catalog needs at least 2 bases, 6 toppings, 3 sauces and 3 crunch. Also assert `BOWL_RULES.categories` deep-equals `LIMITS`, and have the generator use `LIMITS`. Then rerun the mutations above.

## Non-blocking

- **The order-independence property runs 100 times, not 500.** `bowl.test.ts:157` doesn't pass `numRuns`, so fast-check's default (100) applies. The body says "Properties (fast-check, 500 runs)". Pass `{ numRuns: 500 }` or fix the body.
- **Price and order independence aren't in the plan, but they're tested.** Good extra. Just make sure the body says which properties the plan requires and which are extras.
- **`nextPaymentStatus` ignores the payment method.** `PENDING` + `CARD_PAID` succeeds on a cash payment, and `CASH_COLLECTED` succeeds on a card payment. §5.5 ties each trigger to a method. Callers can avoid this in `applyEvent`, but a `method` argument, or a note that the caller must pick the event by method, would make the rule hard to misuse. Fine to defer to PR 7/8 if you note it.
- **Scope.** Everything is under `packages/domain/**`, plus the lockfile for two pinned dev dependencies. That's explained in the body and fits AGENTS.md. The lockfile adds `@vitest/coverage-v8@5.1.2` (same version as `vitest@5.1.2`), `fast-check@4.11.0`, and what they pull in. Nothing unexpected.

## Checked and correct

- `ORDER_TRANSITIONS` matches the §5.4 table exactly, including `OUT_FOR_DELIVERY → CANCELLED` (admin only, `reasonRequired: true`). DELIVERED and CANCELLED are terminal. The test's `ALLOWED` set is written out by hand rather than taken from the code, and covers all 108 cases.
- `NEXT` in `payment-status.ts` matches §5.5. Every status × event pair, and every status pair, is checked against hand-written expected values.
- `quoteBowl` reports violations for unknown, unavailable and duplicate ingredients, portions of 0, −1, 4, 1.5 and NaN, and too few per category. These are tested. The plan bowl gives 705 kcal and 108,000 ₫.
- The coverage gate works: `npm test` runs `vitest run --coverage` with `thresholds.lines: 95`. Coverage on this branch is 100 % (42/42).
- `initialOrderStatus` and `transitionRequiresReason` are small and both tested.

## To approve

1. Push the revision the body describes, or update the body to match `980b31c` (test count, coverage numbers, `bowlKcal`, CI run SHA, line count).
2. Add the category-limit tests with typed-in numbers from finding 2, and show that the mutations listed there are now killed.
