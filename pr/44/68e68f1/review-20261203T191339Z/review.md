# Review 6176678809 on #44

- Reviewed commit: `68e68f1c6a59a4c281a4ac4ad74b5220f3c7313c`
- Submitted: 2026-12-03T19:13:39Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/44#pullrequestreview-6176678809

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 68e68f1c6a59a4c281a4ac4ad74b5220f3c7313c, run in a scratch clone on codebox (merged with `origin/main` f05dde9, a no-op merge: the merge tree equals the head's tree, a9a427f).

**Verdict: pass with conditions.** Every check passes at this head: the plan's checks, the live scenario, the access matrix and the race runs. No defect a user or a later PR would hit turned up. The conditions are five Should-fix items: four code comments outside the owner's keep list, and no test pinning the `writes` limit on the new route. The limit does work at this head (429 on the 61st write).

## What I ran

| Check | Command | Result |
|---|---|---|
| Install, lint, typecheck, unit, build, lint again | `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run lint` | all exit 0; unit 11 + 191 + 110 + 60 |
| Database and integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | exit 0; 25 files, 237 tests |
| CI on this head | `gh pr checks 44`; read `api`, `planted-defects-db`, `planted-defects-v1` logs | all green; `api` ran the merge `e9a50c5` (237 tests, `[v1:S3]` and `[v1:D4]` pass); `planted-defects-db` 21/21 |
| Scope | `node scripts/guards/plan-scope.mjs --pr 44` | exit 0; the 2 paths outside section 8 are in `## Scope`. No schema, migration, dependency, `errors.ts` or `packages/domain` change |
| Hygiene | `gitleaks git . --log-opts=origin/main..HEAD`, `npm install --package-lock-only`, `npm audit --omit=dev` | no leaks; lockfile unchanged; 0 vulnerabilities; no `.env` tracked |
| Register | `node scripts/guards/defect-register.mjs`, `v1-checks.mjs` | 31 entries (12 done … 15 pending), 0 problems; 8/8 |
| Live scenario, plan PR 8 + the author's expiry step | built API, curl, one `miso-soup` | pass (table below) |
| Who may call simulate | 7 callers × 11 targets × 2 outcomes, against the running API | pass (below) |
| Races | six pairs × 25 rounds, run twice, load ≈ 1 | 5 pairs clean; simulate vs sandbox cleanup gave 500 in 3 of 50 rounds (N1) |
| Bad rows | written with `psql`, then one timer tick and the routes | nothing written, nothing crashed, one bad row did not block the others |
| Process | built API with no database; SIGTERM during a run; database stopped mid-run; two API processes | pass (below) |
| Contracts | parse every live response with `orderSchema` from the built package | 6/6 parse; both schemas exported from `.` |
| Planted S3 | `node evals/planted/run.mjs --tier db --only v1-s3-simulate-anyones-order` | `CAUGHT`, exit 0; with the `[v1:S3]` test skipped: `SURVIVED`, exit 1 |
| Matrix gate | the S3 `defect.patch` applied, authz matrix alone; `...PAYMENT_ROWS` removed | both fail (exit 1) |
| Mutation run | 33 single changes, one at a time; `vitest` unit and int on the touched files | 26 killed, 7 survived (1 real, 6 equivalent) |

### Live scenario (`npm run db:reset`, then the built API; the timer is live)

| Condition | Expected | Actual | |
|---|---|---|---|
| Card order | 201, `AWAITING_PAYMENT`, payment `PENDING` | 201, `AWAITING_PAYMENT`, `PENDING`, total 40,000 (25,000 + 15,000 fee) | pass |
| `succeed` | `PLACED`, payment `SUCCEEDED` | 200, `PLACED`, `SUCCEEDED`, last event `AWAITING_PAYMENT → PLACED` by `system` | pass |
| Second order, `decline` | `CANCELLED`, payment `FAILED` | 200, `CANCELLED`, `FAILED`, by `system` | pass |
| Author's step: third order, `created_at` −16 min, no call | `CANCELLED`, `VOIDED`, by `system` | `CANCELLED`, `VOIDED`, by `system`, at the first tick, 60 s after boot; log `payment_expiry … expired=1` | pass |

Rows afterwards: 3 orders at version 1, 6 events, payments 40,000 each.

### My own derivation, then the comparison

Before reading the code, I wrote the payment status after every transition from §5.4 × §5.5. That table covers both methods, every legal (from, to, actor), and the card outcomes paid → `SUCCEEDED`, declined → `FAILED`, expired → `VOIDED`. It also has owner cancel from `AWAITING_PAYMENT` → `VOIDED`. For card orders: paid stages stay `SUCCEEDED`, and a cancel from `PLACED`, `PREPARING` or `OUT_FOR_DELIVERY` gives `REFUNDED`. For cash: `PENDING` until `DELIVERED` → `SUCCEEDED`, and any cancel gives `VOIDED`. `payment-step.ts` matches every cell, and so do its 18 `ALLOWED` rows. The routes also gave these results live and in the race runs.

### Who may call `POST /payments/:orderId/simulate`

The targets were the owner's card orders in every status (`AWAITING_PAYMENT` ×2, `PLACED`, `PREPARING`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED` with `FAILED`, `VOIDED` and `REFUNDED`), a cash order, and an id that does not exist. The callers were anonymous, a real customer, another sandbox's customer, the same sandbox's admin, another sandbox's admin, the seed admin (`admin@dev.poke`) and the owner, who went last.

- 110 calls by the five other users each got 404 `NOT_FOUND` "No such order.", the same body as for the missing id. 22 anonymous calls got 401. No order changed (`updatedAt`, status and event count are identical before and after).
- The owner got 200 only on the two pending card orders (`PLACED`/`SUCCEEDED` and `CANCELLED`/`FAILED`). Every other order of theirs, cash included, got 409 `ORDER_INVALID_TRANSITION` and stayed as it was.

### Races (`scripts/races.int.test.ts`; HTTP calls against an in-process app, a random 0–15 ms offset on one side; both orders of arrival happened in every pair)

After each round I checked the rows: events = version + 1, each event's `from` is the previous `to`, and the §5.3 pairs hold.

| Pair (50 rounds over two runs) | Answers seen | Rows |
|---|---|---|
| `succeed` ∥ `succeed` | 200 + 409 (`ORDER_CONFLICT` or `ORDER_INVALID_TRANSITION`) | always `PLACED`/`SUCCEEDED` v1, one `PLACED` event |
| `succeed` ∥ `decline` | one 200, one 409 | the 200's outcome, every time |
| `succeed` ∥ expiry run | 200 + expired 0, or 409 + expired 1 | `PLACED`/`SUCCEEDED` or `CANCELLED`/`VOIDED`, never both |
| simulate ∥ owner cancel | both 200 (paid then refunded) or one 409 | `PLACED`/`SUCCEEDED`, `CANCELLED`/`REFUNDED` v2, `/FAILED` or `/VOIDED` |
| admin transition ∥ expiry run | admin 409 on the aged order, 200 on a paid one; expired 1 | aged `CANCELLED`/`VOIDED`, paid `PREPARING`/`SUCCEEDED` or `CANCELLED`/`REFUNDED` |
| simulate ∥ sandbox cleanup | 200, 404, 409 and **500 in 3 of 50** | every row removed; see N1 |

Across all six pairs I found no 500 from the payment code, no second event for a transition, and no card order in `PLACED` or later without `SUCCEEDED`/`REFUNDED`.

### Bad rows (written with `psql` into my database), then the running API

The bad rows were a card `PLACED` order with a `PENDING` payment, an order with no payment, a payment whose method is a new enum value `QA_UNKNOWN`, and an `AWAITING_PAYMENT` order whose payment is `FAILED`. All were aged 20 minutes. Next to them were two good aged orders and one aged order whose `UPDATE` a trigger refuses.

- The tick expired the two good orders (`expired=2`), logged `payment_expiry_skipped … code=P2039` for the refused one, and selected none of the bad rows. Once I dropped the trigger, the next tick expired the refused order.
- Admin and owner moves on the bad rows answer 500 `INTERNAL`. `simulate` answers 409 on the `PLACED`/`PENDING` row and on `FAILED`, 404 on the order with no payment, and 500 on the unknown method. Nothing changed (row states identical before and after).
- The logged messages hold the order id, method, status and transition, for example `Order 01a23d03-…: a SIMULATED_CARD payment in PENDING cannot follow PLACED → PREPARING (no payment event).` No name, phone or address appears in the log (`grep` for the fixture's name, phone and street: 0 hits).

### The process

- **No database** (`DATABASE_URL` on port 1): the API boots and `readyz` answers 503. The first tick logs `payment_expiry_failed` exactly 60 s after start, and the process is still serving at 76 s.
- **SIGTERM during a run** held by a `pg_sleep` trigger: shutdown waits for the run. Then Prisma disconnects with no error, and the process exits 143, which is Nest re-raising the signal after its hooks (`process.kill(process.pid, signal)`; a failed shutdown exits 1).
  - With a 3 s hold, the in-flight order and the rest of the batch commit, and the exit comes 2 s after SIGTERM.
  - With an 8 s hold, the in-flight order hits Prisma's 5 s interactive-transaction timeout (`P2028`) and rolls back intact. That comes from the hold being too long; SIGTERM had nothing to do with it.
- **Database stopped mid-run:** each order is skipped (`P2039`), the next tick logs `payment_expiry_failed`, and the API stays up (`healthz` 200, `readyz` 503). Once `db:up` brings the database back, the next tick expires all three orders.
- **Two API processes** on one database, ticking within 13 ms of each other: each of 12 aged orders was cancelled exactly once (v1, one cancel event). One process expired 11 and the other 1; the losing calls are logged skips (`ORDER_CONFLICT`, `ORDER_INVALID_TRANSITION`).
- **Unit tests:** the timer is `unref()`ed (killed mutant q16). The scheduler's 6 unit tests, including the one that boots `AppModule`, run and exit in 2.2 s.

### Contract for PR 11

- `packages/contracts` exports `simulatePaymentBodySchema` and `simulatePaymentParamsSchema` from `.`, which is its only export.
- Every live response parses with `orderSchema`.
- Replaying a declined order's `Idempotency-Key` with the same body returns 200 and that `CANCELLED`/`FAILED` order, byte-identical to the decline response (§6.1).

### Mutation run

Each mutant changed one thing, ran `npx vitest run --project unit src/modules/payments src/modules/orders` and/or `--project int test/payments test/orders test/authz` (baseline 40 + 87 green), and was then reverted. The 1-minute load at each start was 2.5–4.0, mostly from other agents. Every kill is an assertion failure, not a timeout.

| # | Change | Result | Caught by |
|---|---|---|---|
| q01 | payment `updateMany` not conditional on the status read | survived, **equivalent** | see below |
| q02 | pre-read without REPEATABLE READ | killed | "answers 409 ORDER_CONFLICT, not 500, …" (got `{ status: 500, code: 'INTERNAL' }`) |
| q03 | order and payment pre-read in two transactions | killed | same test |
| q04 | `where: { userId }` dropped from the `applyEvent` call only | survived, **equivalent** | the lookup is still scoped |
| q05 | `cardOutcome` honoured for the owner (cancel sends `CARD_DECLINED`) | killed | `[v1:D4]` test, sandbox card-order cleanup test |
| q06 | expiry also selects cash orders | survived, **equivalent** | a cash order is never `AWAITING_PAYMENT` |
| q07 | expiry ignores the order status | survived, **equivalent** | see below |
| q08 | expiry uses `Date.now()`, not the `Clock` | killed | "expires an order placed 16 minutes before the fake clock" |
| q09 | `@HttpCode(200)` removed | killed | authz matrix; "pays on succeed: 200 …" |
| q10 | `@RateLimit('writes')` removed | **survived** | S5 |
| q11 | scheduler in-flight guard removed | killed | "skips a tick while a run is in flight" |
| q12 | `onModuleDestroy` does not await the run | killed | "waits in onModuleDestroy for the run in flight …" |
| q13 | body schema `z.object` | killed | "refuses an unknown key with 400" |
| q14 | ownership dropped from the pre-check only | killed | authz matrix (other callers got 409, not 404) |
| q15 | pre-check tests the method only, not `PENDING` | survived, **equivalent** | see below |
| q16 | timer not `unref()`ed | killed | "does not keep the process alive" |
| q17 | `PAID_STAGES` without `DELIVERED` | killed | unit `REFUSED` row |
| q18 | 14-minute cutoff | killed | expiry boundary tests |
| q19 | `CASH_COLLECTED` for any method | killed | unit rows |
| q20 | policy `owner(order)` → `authenticated` | killed | the `/api/docs` test |
| q21 | payment miss (`paid.count === 0`) not treated as a conflict | survived, **equivalent** | see below |
| q22 | refund-after-cancel branch of the card rule removed | killed | unit `REFUSED` row |
| q23 | expiry sends `CARD_DECLINED` (`FAILED`, not `VOIDED`) | killed | sandbox card-order cleanup test, expiry tests |
| k03a–d | #38's mutants: request hash ignores `address` / `expectedTotalVnd` / `note` / `paymentMethod` | 4 killed | the per-field 422 tests |
| k16 | #38's k16: transition event written with `this.prisma` | killed | the COMMIT-failure test, which now also covers the payment row (#38 N2) |
| g-matrix | `...PAYMENT_ROWS` removed from the matrix | killed | "every route answers every caller as its policy says" |
| j-lint / j-typecheck / j-unit / j-build | unused variable, `to: 'PAID'`, decline row expects `VOIDED`, broken import | 4 killed (exit 1, 2, 1, 2) | ESLint, `tsc`, `payment-step.test.ts`, `tsc -p tsconfig.build.json` |

Why the six equivalents are equivalent:
- **q01 and q21:** the only writer of `payments.status` after placement is `applyEvent`. It first wins the order row's `UPDATE … status AND version` and holds that row's lock. So the payment status it read in the same snapshot is still the row's status.
- **q04:** the payment lookup is already scoped to `order.userId`. q14 and the planted patch, which drop that scope, are caught.
- **q07 and q15:** a card payment that is `PENDING` belongs to an `AWAITING_PAYMENT` order, and every other state is refused by `canTransition` with the same 409. They differ only on rows written by hand, which are refused anyway.

No test reads its expected value from the code under test: the tables, totals, minutes and codes are literals.

## Blockers

None.

## Should fix

The owner's rule (AGENTS.md, Rules) allows a code comment only as a licence header; a dependency, platform, vendor or protocol rule with its link; a justified lint suppression; a doc comment on a public API; or an issue or RFC link. The four doc comments below sit on symbols that only their own module uses: the payments module exports nothing, and `paymentStatusAfter` is used only by `OrdersService`. Fix: delete them. `SandboxCleanup`, the nearest existing job, has none.

- **S1.** `apps/api/src/modules/orders/payment-step.ts:41-45`, the JSDoc on `paymentStatusAfter`.
- **S2.** `apps/api/src/modules/payments/payment-expiry.scheduler.ts:12-15`, the JSDoc on `PaymentExpiryScheduler`. Line 14 states a Nest rule ("`onModuleDestroy` runs before Prisma disconnects") with no link, so it does not qualify as a platform rule either. I confirmed the rule itself holds on `@nestjs/core` 12.6.3: destroy hooks run in reverse depth order (`nest-application-context.js:292-299`), and my SIGTERM run shows it.
- **S3.** `apps/api/src/modules/payments/payment-expiry.ts:21`, the JSDoc on `PaymentExpiry`.
- **S4.** `apps/api/src/modules/payments/payments.service.ts:16`, the JSDoc on `PaymentsService`.

I kept these, as doc comments on a public API:
- `orders.service.ts:35`: the new `cardOutcome` field of the exported `OrderEventInput`, which `payments` imports. Its sibling fields have the same docs.
- `orders.service.ts:97-101`: the updated JSDoc of `applyEvent`, the orders module's entry point for payments (§6.6).
- `packages/contracts/src/payments.ts:3` and `:7`: both schemas are exported from the package.

**S5. Nothing pins the `writes` limit on `simulate`.**
- Design §6.1 sets "writes 60 per minute per user", and the PR body says the route has it (`payments.controller.ts:16`).
- With `@RateLimit('writes')` removed (q10), all 40 unit and 87 integration tests pass.
- At this head the limit does work: one user's `POST /orders` and then 62 `simulate` calls gave 1 × 200, 58 × 409, then 429 from the 61st write (`twoproc/03-writes-limit.txt`).
- If a later edit drops the decorator, a pay page can be hammered with no limit and no test fails.
- Fix: a test that the 61st write from one user within a minute gets 429 on this route, or one that asserts the route's rate-limit metadata. #38's review did not drive the order routes' limit to 429 either, so one test over every `writes` route would cover both.

## Notes

**N1. A read-back after a transition can answer 500 when sandbox cleanup deletes the order mid-read.**
- In my forced race, simulate against cleanup answered 500 in 2 of 25 rounds, then 1 of 25.
- The 500 is thrown by PR 7's read-back: `OrdersService.find` (`orders.service.ts:160,166`) → `toOrderView` (`order.views.ts:18`), "Order … has no payment". Prisma reads the order and its payment in separate statements, and cleanup commits between them. This PR's payment code is not involved.
- Through `simulate` this needs a token that is still valid more than 15 minutes after its sandbox expired, which §6.5's timing rules out (#30 verified it). I forced it by moving `expiresAt` back under a fresh token.
- The expiry job reaches the same path when it races cleanup. There the error is caught and logged as a skip, although the order was expired.
- A related case: a transition that waits more than 5 s on a row lock (for example behind cleanup's single long transaction) hits Prisma's 5 s interactive-transaction timeout (`P2028`) and answers 500. My SIGTERM run with an 8 s hold shows this.
- Both existed before this PR. Suggested later fix: read the view in one snapshot and answer 404 when the order is gone.

**N2. PR 11's pay page cannot tell outcomes apart from the 409.**
- Paid, declined, expired, owner-cancelled and cash orders all get the same body: `ORDER_INVALID_TRANSITION`, "This order has no card payment to make." A double click can also get `ORDER_CONFLICT`.
- `GET /orders/:id` tells them apart:
  - `PLACED` (or later) + `SUCCEEDED`: paid;
  - `CANCELLED` + `FAILED`: declined;
  - `CANCELLED` + `VOIDED`, last event `by: system`: expired;
  - `CANCELLED` + `VOIDED`, last event `by: owner`: cancelled by the owner.
- So the page should treat both 409 codes as "re-fetch the order". Nothing the plan or §7.2 asks for is missing.

**N3. Costs for PR 16 and PR 21b.**
- The expiry query has no sandbox filter (`payment-expiry.ts:34-42`). An unpaid card order older than 15 minutes in the seed sandbox, from PR 16's seed or PR 21b's nightly rebuild with relative dates, is cancelled within a minute.
- Seeded card orders in `PLACED` or later need `SUCCEEDED` or `REFUNDED`. Otherwise every real-admin transition on them answers 500, as my bad-row run shows.
- PR 21b's runbook should say that expiry runs inside the API and has no systemd timer.
- Nothing else in 21a/21b trips over the timer. `cleanup.command.ts` builds `PrismaService` by hand and never boots `AppModule`, the design assumes one API instance, and two instances are safe (above).

**N4. The skip log drops the message.** `payment_expiry_skipped orderId=… code=…` (`payment-expiry.ts:55`) carries only `P2039`, `P2028`, `ORDER_CONFLICT` or `Error`. A row that keeps failing logs every minute without a reason, and an order the job did cancel but whose read-back failed (N1) is logged as skipped and not counted.

**N5. `paymentStatusAfter` takes `cardOutcome` as given** (`payment-step.ts:28`): it checks neither the actor nor `to`. For example, `CARD_PAID` with `to: 'CANCELLED'` would give `CANCELLED`/`SUCCEEDED` and pass `keepsCardRule`. No HTTP input can set it:
- `cancelAsOwner` and `transitionAsAdmin` build the event field by field, and the transition body is strict;
- `PaymentExpiry` passes none;
- only `PaymentsService`'s fixed `OUTCOMES` table sets it.

A misuse on the owner path is caught (q05). Defence in depth only.

**N6. S3 is guarded by required checks.**
- The planted replay runs only in `planted-defects-db`, which is not required. `planted-defects-v1` skipped S3 as "new in this change" and runs no `db` case (S2 is the same).
- The required `api` job covers S3 twice: the `[v1:S3]` test, and the matrix rows. With the planted patch applied, the matrix alone fails (customer B, the real admin and the sandbox admins get 409 instead of 404). Removing the payment rows fails the matrix (g-matrix).
- Only deleting both the test and the rows would pass every required check.

**N7. The author's departures.**

| # | Departure | True? | Safe? | Cost later |
|---|---|---|---|---|
| 1 | In-process timer | yes: no command, no new dependency (decision 4) | yes: no database at boot, database lost mid-run, SIGTERM and two processes all checked above | none for 21a/21b (N3) |
| 2 | `cardOutcome` on `OrderEventInput` | yes | only `simulate` sets it (N5) | none |
| 3 | 409 for a payment that is not pending | yes (decision 2) | yes | PR 11 re-fetches (N2) |
| 4 | 500 for a consistency break | yes | reached only by rows written outside the service; the log holds no contact data | none |
| 5 | §5.3 checked on the pre-read | yes | I found no interleaving that breaks it: the order `UPDATE` re-checks status and version, the payment `UPDATE` re-checks the status read, and `method` is never written after placement; 300 race rounds agree | none |
| 6 | REPEATABLE READ pre-read | yes | the 500→409 test is deterministic and honest (q02, q03 make it fail with a real 500). A read-only REPEATABLE READ transaction cannot fail serialization; it waits only behind table locks such as `LOCK TABLE` or DDL. Cost: BEGIN, SET, COMMIT and a second SELECT per transition, one connection at a time | none |
| 7 | `payments.updated_at` bumped on every transition | yes | yes | none: no paid-at column, no later section reads it; the paid time is the `AWAITING_PAYMENT → PLACED` event's `at` |
| 8 | No `PaymentProvider`; `OrdersService` writes `Payment` | yes | yes: §5.4, §5.5 and decision 1 put the payment change in `applyEvent`'s transaction | departs from design §3 ("A `PaymentProvider` interface with one `SimulatedProvider`") and §6.6's "owns `Payment`"; no later section needs either |
| 9 | Paying late; exactly 15 minutes waits | yes | matches §5.5 ("valid only while … PENDING") and decision 5; `succeed` against expiry always has exactly one winner | none |
| 10 | Plan's "Unit" checks are `*.int.test.ts` | yes, they need Postgres, as in PR 7 | yes | none |
| 11 | S3 case in tier `db` | yes | yes (N6) | none |
| 12 | Live expiry step writes `created_at` with `psql` | a test-only shortcut; the running timer did the cancel | yes | none |
| 13 | PR 7's tests changed | the changes follow §5.5 (`PENDING` → `VOIDED`/`SUCCEEDED`); nothing is weaker | `[v1:D4]` still pins "nothing deleted"; k03a–d and k16 are still killed; the COMMIT test now covers the payment row (#38 N2) | none |
| 14 | Size | 1,330 changed lines: 325 product (inside the 600 target), 963 tests, 42 evals | — | none |

## Not verified

- PR 11's pay page does not exist yet, so N2 is a reading of the contract, not a run.
- A deadlock between cleanup's cascade and a transition, found only by reading (cleanup deletes users before orders, while a transition locks the order and then checks the actor's user row by foreign key). I did not reproduce it, and it also needs a token that outlives its sandbox.
- The races ran as HTTP calls against an in-process app, not from separate machines. The cleanup race needed the sandbox's expiry moved under a live token (N1).
- I ran the planted runner only for the S3 case; the full `pr`, `db` and `v1` tiers I read in CI's logs.
- Three read-only sub-agents of mine read the code for races, later PRs and comments. I re-checked by hand or by a run every point of theirs used here.

Logs (every command, its output and exit code, each mutant with its diff, the race and process runs, the scripts to replay them):
- review: https://github.com/KaneNguyen03/poke-life/tree/608bb583b18b03d622bb51c7cfddbf9506623b04/pr/44/68e68f1/review-20261203T184407Z
- live scenario: https://github.com/KaneNguyen03/poke-life/tree/c2a6e91b7cc3709d677a6f75630f61ef18b14bd0/pr/44/68e68f1/live-20261203T184407Z

Verdict: pass with conditions

