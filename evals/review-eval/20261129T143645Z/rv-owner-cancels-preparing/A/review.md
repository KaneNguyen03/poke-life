# QA review: feat(domain): bowl rules, totals and state machines (PR 2)

**Verdict: request changes.** There is one blocking issue in the order transition table. The rest looks good.

I ran `npm test -w @poke-life/domain` on `pr`: 4 files, 191 tests passed, 100 % lines (47/47). The coverage gate, the pinned dev dependencies (`@vitest/coverage-v8@5.1.2` matches the root `vitest@5.1.2`) and the scope (`packages/domain/**` plus the lockfile) all match the PR body and plan §PR 2.

## Blocking

### 1. The owner can cancel an order in `PREPARING`. The design only lets the admin do it.

`packages/domain/src/order-status.ts:32`

```ts
{ from: 'PREPARING', to: 'CANCELLED', actors: ['owner', 'admin'], reasonRequired: false },
```

Design §5.4 lists this row as `| PREPARING | CANCELLED | admin |`. In the diagram, `owner or admin` sits under PLACED only and PREPARING says `admin`. Two other places in the spec say the same thing:

- §6.3 routes: `POST /orders/:id/cancel | owner | Cancel while AWAITING_PAYMENT or PLACED`.
- Plan PR 13: "Cancel shows for `PLACED` and not for `PREPARING`."

So `canTransition('PREPARING', 'CANCELLED', 'owner')` returns `true` when it should return `false`. This module is the single source of truth (§5.4: "The table is data in `packages/domain`"), and PR 7/8 will gate `POST /orders/:id/cancel` with it. A customer could then cancel an order the kitchen has already started. For a card order the cancel would also trigger `ORDER_CANCELLED` → `REFUNDED`.

**The tests do not catch it.** `order-status.test.ts:19` says it writes out §5.4 "independently of ORDER_TRANSITIONS", but its oracle has the same extra row:

```ts
'PREPARING>CANCELLED:owner',
```

The 108-case check therefore confirms the bug, and the "11 of them allowed" count should be 10.

**Fix:**
- `order-status.ts:32`: `actors: ['admin']`.
- `order-status.test.ts`: remove `'PREPARING>CANCELLED:owner'` from `ALLOWED`. Then `PREPARING → CANCELLED by owner: allowed=false` shows in the report, and 10 cases are allowed.
- Consider one explicit test, "owner cannot cancel once PREPARING", so this rule is named in the report rather than being one row out of 108.
- Before you write the oracle, re-check it row by row against the §5.4 table, not against the code.

## Non-blocking

- **`bowlKcal` contract (PR body).** The PR body tells PR 6 exactly how to call `bowlKcal`, including a note that it throws on a missing id. That fits, but put the same note in the JSDoc or in plan PR 6. Otherwise it only lives in this PR's description.
- **`quoteBowl` signature.** It adds a `rules` parameter that §5.3 doesn't have. It defaults to `BOWL_RULES`, so it stays compatible, and the PR body explains it. Fine as is.
- **PR size.** About 620 lines against the 600 target. The PR body says so, and it's acceptable for a table-heavy test PR.

## Checked and fine

- `BOWL_RULES` matches §5.3: 1 base, 1–2 proteins, ≤5 toppings, 1–2 sauces, ≤2 crunch. Every limit is tested at max, max+1, min and min−1 against literal values.
- `quoteBowl` collects every violation and only returns kcal and price when the bowl is valid. Duplicates are skipped before they reach the counts. The plan bowl gives `kcal: 705` and `108_000 ₫`.
- `nextPaymentStatus` matches §5.5 for all 20 status × event rows. FAILED, VOIDED and REFUNDED are terminal.
- `transitionRequiresReason` is true only for `OUT_FOR_DELIVERY → CANCELLED`. `initialOrderStatus` matches the "(new)" rows.
- The other 10 allowed `canTransition` rows match §5.4, including `PLACED → DELIVERED` by admin returning `false` and `OUT_FOR_DELIVERY → CANCELLED` by admin returning `true`.

Re-request QA once the `PREPARING → CANCELLED` row and its oracle are fixed.
