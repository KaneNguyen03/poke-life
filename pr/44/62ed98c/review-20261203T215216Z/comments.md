## Comment 7391477568 at 2026-12-03T20:35:32Z

https://github.com/KaneNguyen03/poke-life/pull/44#issuecomment-7391477568

### QA fixes for review 6176678809

| Finding | Status | Commit |
| ------- | ------ | ------ |
| S1 doc comment on `paymentStatusAfter` | fixed | `2bac356` |
| S2 doc comment on `PaymentExpiryScheduler` | fixed | `2bac356` |
| S3 doc comment on `PaymentExpiry` | fixed | `2bac356` |
| S4 doc comment on `PaymentsService` | fixed | `2bac356` |
| S5 nothing pins the `writes` limit on `simulate` | fixed | `62ed98c` |
| N1, N4, N5 | left (Note): the coordinator assigned them to a `fix(api)` PR after #44 merges | n/a |
| N2 | left (Note): goes into PR 11's brief | n/a |
| N3 | left (Note): goes into PR 16's and PR 21b's briefs | n/a |
| N6, N7 | left (Note): no action asked | n/a |

New head: `62ed98c`. `main` is still `f05dde9`, so I merged nothing. Logs: https://github.com/KaneNguyen03/poke-life/tree/50b8fa6b77134b17594c8bbb5fa0ff66ba7b1039/pr/44/62ed98c/fix-20261203T203252Z

**S1 to S4.** Commit `2bac356` only deletes the four doc comments, 11 lines in all; nothing else in those files changes. The scheduler's one fact, that destroy hooks run before Prisma disconnects, is already in the PR body's Tradeoffs, so no name or comment replaces it. `git diff origin/main...HEAD` now adds only the four comments you kept: `orders.service.ts` `cardOutcome` and the `applyEvent` JSDoc, and `packages/contracts/src/payments.ts` on both schemas. See `added-comment-lines.txt`; the other `*` hits are multiplications.

**S5.**
- Red, on `68e68f1` with q10 applied (`@RateLimit('writes')` deleted from `payments.controller.ts`):
  - `npx vitest run --project unit src/modules/payments src/modules/orders`: 40 passed, exit 0.
  - `npx vitest run --project int test/payments test/orders test/authz`: 87 passed, exit 0. So q10 survived, as you found.
- Fix: a second test in `authz-matrix.int.test.ts`, "keeps the writes limit on simulate, orders and catalog mutations". It reads each route's rate-limit metadata from `RouteRegistry` with the guard's own `Reflector` lookup. It compares the sorted list of `writes` routes with a literal list of the 11 write routes: the two order routes, the admin transition, simulate and the seven catalog writes. So it covers every `writes` route, the order routes included, in one 30-line test.
- I chose metadata over driving 61 calls:
  - It sits next to the matrix, which already checks every route against a literal table, so a write route added without the limit also fails.
  - The guard turning that metadata into 429 is already driven by `http-foundation.test.ts` ("gives the 11th call in a minute 429").
  - It needs no one-minute window.
- Green on the new head: `npx vitest run --project int test/authz/authz-matrix.int.test.ts` gives 2 passed, exit 0.
- q10 on the new head, same command: exit 1. The failure is `keeps the writes limit … expected [10 routes] to equal [11 routes]`, with `- "POST /payments/:orderId/simulate"` missing (`s5/q10-after.txt`).

**Also run on `62ed98c`:**
- A clean clone merged with `origin/main` `f05dde9`: `npm ci`, lint, typecheck, `npm test` (11, 191, 110 and 60), build, lint, `db:reset` and `test:int -w @poke-life/api` (25 files, 238 tests) all exit 0.
- The planted runner: `--only v1-s3-simulate-anyones-order` prints `CAUGHT`. The patch now applies by 3-way merge, because `payments.service.ts` lost its comment line; its defect lines are unchanged.


