# v1 defect register

Generated from [v1-defects.json](v1-defects.json) by `node scripts/guards/defect-register.mjs --write`; do not edit by hand.
Every defect in [v1 inventory §5](../v1-inventory.md#5-defects), the v2 plan PR that removes it, and the test that proves it is gone.
CI (`defect-register`) fails when a `done` entry points to a test that does not exist.

31 defects: 9 done, 19 pending, 3 cut.

| Defect | Status | Plan PR | Proof |
| --- | --- | --- | --- |
| **S1** Anyone can read and write any chat. | pending | 17 | expected: Customer B cannot read A's thread over HTTP (404) or over the socket; sandbox 2's admin cannot see sandbox 1's threads |
| **S2** Logout signs out every user. | pending | 4b | expected: Logout revokes only the caller's family in the caller's slot (the regression test for v1 S2) |
| **S3** Broken object-level authorization: 17 endpoints let any signed-in user read or change other users' data. | pending | 4a | expected: The authorization-matrix harness: every route x {anon, customer A, customer B, real admin, sandbox admins}; a route without rows fails |
| **S4** Mass assignment through raw Prisma input types. | pending | 4a | expected: An unknown body key gets 400 VALIDATION_FAILED |
| **S5** Default session secret. | done | 3 | `apps/api/src/modules/config/config.test.ts`: "exits non-zero and names JWT_SECRET when it is unset" |
| **S6** Tokens in URLs and in localStorage. | pending | 9a | expected: Access token in memory only; the refresh token in an httpOnly slot cookie; no token in localStorage. Google sign-in, the source of the URL tokens, is cut (decision 4) |
| **S7** Weak input rules at signup. | pending | 4b | expected: Register validates email and password through the contracts schemas; a bad sign-in gets 401 |
| **S8** 28 known-vulnerable production dependencies | done | 1 | `.github/workflows/ci.yml`: "npm audit --omit=dev --audit-level=high" |
| **D1** Order placement is not atomic. | pending | 7 | expected: A failure injected after the line inserts leaves no rows (the regression test for v1 D1) |
| **D2** Every combo order fails after the order row is written. | cut |  | Decision 4: combos are cut (docs/decisions.md) |
| **D3** Signup makes two separate writes. | pending | 4b | expected: Register writes one user row in one statement; v2 has no separate customer table (schema) |
| **D4** Soft delete of an order does not delete its lines. | pending | 7 | expected: Orders are never deleted; cancel is a transition with an OrderEvent row, tested with the transition table |
| **D5** No order or payment state machine. | done | 2 | `packages/domain/src/order-status.test.ts`: "covers 108 cases, 10 of them allowed" |
| **D6** Money as `Decimal(10,2)` for VND | pending | 7 | expected: Orders store integer VND and snapshot names and kcal per line; the PR 3 schema has the integer columns and the total CHECK |
| **D7** Two Prisma clients, two pools. | done | 3 | `git grep -E 'extends PrismaClient\|new PrismaClient\('` in `apps/api/src` finds only `apps/api/src/modules/prisma/prisma.service.ts` |
| **C1** Custom bowl calories ignore quantity. | done | 2 | `packages/domain/src/bowl.test.ts`: "a valid selection has no violations, and kcal = Σ kcalPerPortion × portions" |
| **C2** The frontend cannot place an order. | pending | 11 | expected: e2e ordering.spec.ts covers the PR 11 live scenario |
| **C3** Errors are swallowed and returned as 200 with an empty body. | pending | 4a | expected: The problem+json filter: bad input returns problem+json, not 200 |
| **C4** "No rows" is treated as an error. | pending | 6 | expected: An empty list returns 200 [] |
| **C5** Inverted result. | cut |  | Design §2: custom bowls are order lines, not Food rows, so the custom-dish lookup is gone |
| **C6** Pagination filters after paging. | cut |  | Design §2: custom bowls are no longer menu rows, so there is nothing to filter out of the menu |
| **C7** Route shadowing. | pending | 6 | expected: Matrix rows for every catalog route; each route resolves to its own handler |
| **C8** Statistics mix years and group by timestamp. | pending | 16 | expected: An order at 23:30 UTC falls on the next local day; revenue matches a hand-computed total |
| **C9** Deleted rows leak. | pending | 6 | expected: Archived items are hidden from public lists |
| **M1** 21 spec files only assert `should be defined`, and 20 of them cannot load. | done | 1 | `packages/domain/src/payment-status.test.ts`: "leaves FAILED, VOIDED and REFUNDED terminal" |
| **M2** `src/order/order.service.ts` is 538 lines | pending | 7 | expected: Orders split into service, transitions (domain) and the controller; reviewed for size in PR 7 |
| **M3** No-op guards. | pending | 4a | expected: A route without a policy fails the boot check |
| **M4** Dead and contradictory configuration. | done | 3 | `apps/api/src/modules/config/config.test.ts`: "names every missing variable" |
| **M5** `npm run lint` runs `eslint --fix` | done | 1 | `git grep -E '"lint": "[^"]*--fix'` in `package.json`, `apps`, `packages` finds nothing |
| **M6** A second database only for chat. | done | 1 | `git grep -E '"(mongoose\|mongodb\|@nestjs/mongoose)"'` in `package.json`, `apps`, `packages` finds nothing |
| **M7** Frontend config spreads one URL across 15 env vars | pending | 9a | expected: One API client with a single base URL; lint already runs on the web app (PR 1) |
