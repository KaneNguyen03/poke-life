# v1 defect register

Generated from [v1-defects.json](v1-defects.json) and the planted cases by `node scripts/guards/defect-register.mjs --write`; do not edit by hand.
Every defect in [v1 inventory §5](../v1-inventory.md#5-defects), where it stands in v2, and what proves it.

A defect is **done** only when a planted case puts it back in v2 and its check fails: CI (`planted-defects`) replays every case on every PR, so a test that is skipped, emptied or deleted makes the case survive and the job fail. **gone-by-design**: the design removed what the defect lived in, and a planted case proves it stays gone. **cut**: Kane removed the feature ([decisions](../decisions.md)). "Plan section" is a section of the [build plan](../v2-plan.md), not a GitHub PR number.

31 defects: 11 done, 3 gone-by-design, 1 cut, 0 needs-decision, 16 pending.

| Defect | Status | Plan section | Proof |
| --- | --- | --- | --- |
| **S1** Anyone can read and write any chat | pending | 17 | Plan: "Customer B cannot read A's thread over HTTP (404) or over the socket, and sandbox 2's admin cannot see sandbox 1's threads." |
| **S2** Logout signs out every user | done | 4b | Planted: [v1-s2-logout-revokes-everyone](../../evals/planted/cases/v1-s2-logout-revokes-everyone/case.json) (api, db) |
| **S3** Broken object-level authorization: 17 endpoints let any signed-in user read or change other users' data | pending | 8 | Plan: "Simulating someone else's order returns 404." The PR must add: Authorization-matrix rows for every route that replaces v1's 17 endpoints: orders and order lines (PR 7), payments (PR 8). The customers and reviews routes are gone (design §2). PR 8 is the last of them, so it closes S3. |
| **S4** Mass assignment through raw Prisma input types | done | 4a | Planted: [v1-s4-body-not-validated](../../evals/planted/cases/v1-s4-body-not-validated/case.json) (unit), [v1-s4-no-schema-passes](../../evals/planted/cases/v1-s4-no-schema-passes/case.json) (unit) |
| **S5** Default session secret | done | 3 | Planted: [v1-s5-jwt-secret-fallback](../../evals/planted/cases/v1-s5-jwt-secret-fallback/case.json) (unit) |
| **S6** Tokens in URLs and in localStorage | pending | 9a | Plan: "DevTools must show no token in `localStorage`, and two cookies, `poke_rt_customer` and `poke_rt_admin`." The PR must add: That bullet is the live scenario. PR 9a adds a unit test that the API client keeps the access token in memory and writes no token to localStorage. Google sign-in, the source of the URL tokens, is cut (decision 4). |
| **S7** Weak input rules at signup | pending | 4b | The PR must add: PR 4b has merged without a test that register rejects a malformed email; its password-length and 401 tests exist. A fix(api) PR adds the email test, tagged [v1:S7], and the planted case. Review ratings are cut (decision 4). |
| **S8** 28 known-vulnerable production dependencies | done | 1 | Planted: [v1-s8-audit-commented-out](../../evals/planted/cases/v1-s8-audit-commented-out/case.json) (defect-register), [v1-s8-audit-or-true](../../evals/planted/cases/v1-s8-audit-or-true/case.json) (defect-register) |
| **D1** Order placement is not atomic | pending | 7 | Plan: "A failure injected after the line inserts leaves no rows (the regression test for v1 D1)." |
| **D2** Every combo order fails after the order row is written | cut |  | Decision 4: Combos, reviews and Google sign-in are cut. |
| **D3** Signup makes two separate writes | gone-by-design |  | Design §2: "It duplicated `Users` with no foreign key." Planted: [v1-d3-customer-table](../../evals/planted/cases/v1-d3-customer-table/case.json) (defect-register) |
| **D4** Soft delete of an order does not delete its lines | pending | 7 | The PR must add: Not in PR 7's verification. PR 7 adds a test that cancelling an order writes an OrderEvent row and deletes nothing (no delete route exists). |
| **D5** No order or payment state machine | done | 2 | Planted: [v1-d5-any-order-transition](../../evals/planted/cases/v1-d5-any-order-transition/case.json) (unit), [v1-d5-payment-back-to-pending](../../evals/planted/cases/v1-d5-payment-back-to-pending/case.json) (unit) |
| **D6** Money as `Decimal(10,2)` for VND | pending | 7 | The PR must add: Not in PR 7's verification. PR 7 adds orders.totals.spec (design §5.3): integer VND totals, and name and kcal snapshots per line that survive a catalog edit. |
| **D7** Two Prisma clients, two pools | done | 3 | Planted: [v1-d7-second-prisma-client](../../evals/planted/cases/v1-d7-second-prisma-client/case.json) (defect-register) |
| **C1** Custom bowl calories ignore quantity | done | 2 | Planted: [v1-c1-kcal-ignores-portions](../../evals/planted/cases/v1-c1-kcal-ignores-portions/case.json) (unit) |
| **C2** The frontend cannot place an order | pending | 11 | Plan: "E2E (CI): `ordering.spec.ts` covers the live scenario below." |
| **C3** Errors are swallowed and returned as 200 with an empty body | pending | 6 | The PR must add: PR 4a's "never returns the message of an unexpected error" covers the filter. v1's C3 was services that caught errors and returned 200; PR 6, the first product PR, adds a test that a missing product returns 404 problem+json, not 200. |
| **C4** "No rows" is treated as an error | pending | 6 | The PR must add: Not in PR 6's verification. PR 6 adds a test that an empty list returns 200 [] (design §6.1: "An empty list is `200 []`"). |
| **C5** Inverted result | gone-by-design |  | Design §5.3: "**Bowl totals.** A custom bowl is a list of `{ingredientId, portions}`." Planted: [v1-c5-custom-bowl-product](../../evals/planted/cases/v1-c5-custom-bowl-product/case.json) (defect-register) |
| **C6** Pagination filters after paging | gone-by-design |  | Design §5.3: "**Bowl totals.** A custom bowl is a list of `{ingredientId, portions}`." Planted: [v1-c6-custom-flag-on-product](../../evals/planted/cases/v1-c6-custom-flag-on-product/case.json) (defect-register) |
| **C7** Route shadowing | pending | 6 | Plan: "Matrix rows for every catalog route, including sandbox admin → 403 `DEMO_READ_ONLY` on each write." The PR must add: The plan does not ask that each route resolves to its own handler. PR 6 adds a test that GET /ingredients/:id and every other catalog route with a parameter reach their own handler. |
| **C8** Statistics mix years and group by timestamp | pending | 16 | Plan: "An order at 23:30 UTC falls on the next local day." |
| **C9** Deleted rows leak | pending | 6 | Plan: "Archived items are hidden from public lists." |
| **M1** 21 spec files only assert `should be defined`, and 20 of them cannot load | done | 1 | Planted: [v1-m1-should-be-defined-test](../../evals/planted/cases/v1-m1-should-be-defined-test/case.json) (guards-selftest) |
| **M2** `src/order/order.service.ts` is 538 lines | pending | 7 | The PR must add: Not a test in the plan ("reviewed for size" is a review step). PR 7 adds a size check, for example ESLint max-lines on apps/api/src, and its planted case. |
| **M3** No-op guards | done | 4a | Planted: [v1-m3-boot-check-noop](../../evals/planted/cases/v1-m3-boot-check-noop/case.json) (unit), [v1-m3-guard-allows-all](../../evals/planted/cases/v1-m3-guard-allows-all/case.json) (unit) |
| **M4** Dead and contradictory configuration | pending | 9a | The PR must add: Two parts, each with a [v1:M4] test and a planted case. CORS: PR 9a (#32) added the tagged test (apps/api/src/app.setup.int.test.ts, the allowlist comes from WEB_ORIGINS); it still needs its db-tier case. Signing: PR 4b signs with the JWT_SECRET the config validates and has no unused guard, proven by access-tokens.test.ts "rejects another secret, a changed payload, alg none and garbage", which a fix(test) PR must tag [v1:M4] before its case can name it. M4 is done when both cases land. |
| **M5** `npm run lint` runs `eslint --fix` | done | 1 | Planted: [v1-m5-lint-fix-chain](../../evals/planted/cases/v1-m5-lint-fix-chain/case.json) (defect-register) |
| **M6** A second database only for chat | done | 1 | Planted: [v1-m6-second-datastore](../../evals/planted/cases/v1-m6-second-datastore/case.json) (defect-register) |
| **M7** Frontend config spreads one URL across 15 env vars | pending | 9a | The PR must add: Not in PR 9a's verification. PR 9a adds a test that every API call goes through the one client and its single base URL. Lint already runs on the web app (PR 1). |
