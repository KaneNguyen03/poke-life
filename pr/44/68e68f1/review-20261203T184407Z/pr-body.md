## Why

Plan PR 8: card orders start `AWAITING_PAYMENT` and then pay, decline or expire, and every transition moves the payment (§5.4, §5.5). This closes v1 S3, where any signed-in user could `PATCH` an order and its payment to `Finished`.

## What changed

- `POST /payments/:orderId/simulate` (`owner(order)`, 200, `writes` limit) takes `{ outcome: "succeed" | "decline" }` (`packages/contracts/src/payments.ts`) and returns the order. Ownership is checked first, so any other caller gets 404 whatever the order's state. Anything but a pending card payment gets 409 `ORDER_INVALID_TRANSITION`. Otherwise the route calls `applyEvent` as `system`.
- `applyEvent` reads the order and its payment from one REPEATABLE READ snapshot and maps the transition to a payment status (`orders/payment-step.ts`, via `nextPaymentStatus`). It writes the payment in the same transaction, conditional on the status it read; a miss is 409 `ORDER_CONFLICT`. A payment that cannot take the event, or that would break §5.3's card rule, gets 500. `cardOutcome` tells a decline (`FAILED`) from an expiry (`VOIDED`).
- `PaymentExpiry.run()` cancels, one by one, card orders unpaid for more than 15 minutes by the global `Clock`. It logs and skips any failure. `PaymentExpiryScheduler` runs it every minute in the API: never at boot, never twice at once, with the timer `unref()`ed, and it waits for the run in flight in `onModuleDestroy`. Placement accepts `SIMULATED_CARD`.

## Scope

- `apps/api/src/app.module.ts`: registers `PaymentsModule`.
- `packages/contracts/src/index.ts`: exports `payments.ts`. The package exports only `.`, and PR 11 imports these schemas.
- `evals/planted/cases/v1-s3-simulate-anyones-order/` and `docs/quality/v1-defects.md`: the S3 case and the regenerated register.

## Tradeoffs

- In-process timer: there is no command or systemd timer, because PR 21b's timers cover only cleanup and the reset, and `@nestjs/schedule` would change the lockfile. No test shows `onModuleDestroy` finishing before Prisma disconnects.
- A `succeed` between minute 15 and the next run still pays (§5.5: "valid only while the payment is PENDING"). An order exactly 15 minutes old waits for the next run (strict `<`, as in sandbox cleanup).
- Departures:
  - There is no `PaymentProvider`, because there is one simulated provider. `applyEvent` writes `Payment` (§5.5 against §6.6).
  - §5.3 is checked on the pre-read, not inside the transaction; both conditional updates keep it true.
  - The pre-read uses REPEATABLE READ because Prisma reads the payment in a second statement, and a race gave 500.
  - A payment that is not pending gets 409 `ORDER_INVALID_TRANSITION`.
- The plan's "Unit" checks need Postgres, so they are `*.int.test.ts` files in `apps/api/test/payments/`. The PR changes about 1,330 lines: 325 product, 963 tests and 42 evals.

## Blast Radius

The API only. Cash payments now become `VOIDED` on cancel and `SUCCEEDED` on delivery; nothing is deployed, so nothing needs reconciling. I updated the PR 7 tests that pinned `PENDING` or refused card orders.

## Verification

- The plan's checks: a decline gives `CANCELLED` and `FAILED`; a paid order cancelled from `PREPARING` gives `REFUNDED`; a cancelled cash order gives `VOIDED`; a delivered cash order gives `SUCCEEDED`; the job expires an order at 16 minutes on a fake clock; someone else's order gets 404 `[v1:S3]`, and the planted case is `CAUGHT`. The matrix has rows for both fixtures. Each of 17 breaks fails a named test: [evidence](https://github.com/KaneNguyen03/poke-life/pull/44#issuecomment-7385509748).
- Clean clone of `68e68f1` merged with `origin/main`: lint, typecheck, unit (11, 191, 110 and 60 tests), build, lint, `db:reset`, and `test:int` (25 files, 237 tests) all exit 0. The built API with no database answers `/healthz` 200, and its first tick logs `payment_expiry_failed` at 60 s. All CI checks are green on this head ([CI](https://github.com/KaneNguyen03/poke-life/actions/runs/47151980034), [planted](https://github.com/KaneNguyen03/poke-life/actions/runs/47151979968)).
- Live ([log](https://github.com/KaneNguyen03/poke-life/tree/28195d82bf8d558abebf53898e9fa51059ccf04f/pr/44/68e68f1/live-20261203T163148Z)), one `miso-soup`, 40,000 ₫. Card order: 201 `AWAITING_PAYMENT` `PENDING` ✓. `succeed`: 200 `PLACED` `SUCCEEDED`, by `system` ✓. Second order, `decline`: 200 `CANCELLED` `FAILED` ✓. Addition: a third order with `created_at` moved back 16 minutes was `CANCELLED` `VOIDED` 57 s later, with no call, and its last event is by `system` ✓.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

