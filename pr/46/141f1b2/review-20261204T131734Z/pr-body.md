## Why

#44's two reviews left notes on order reads and the expiry job: N1, N4 and N5 in [review 6176678809](https://github.com/KaneNguyen03/poke-life/pull/44#pullrequestreview-6176678809), N8 in [review 6179243094](https://github.com/KaneNguyen03/poke-life/pull/44#pullrequestreview-6179243094). PRs 12–14 build on this code, so they are fixed now.

## What changed

- **N1, the read race.** `find` and `page` read the order view in one REPEATABLE READ snapshot. An order that cleanup deletes between its row and its payment now gives its last committed view, not 500; the next read answers 404. `applyEvent` reads its result back inside its own transaction, while it still holds the order row.
- **N1, the lock.** An expired interactive transaction (Prisma `P2028`, for example a row lock held past 5 s) answers 409 `ORDER_CONFLICT`. That code already says "the order changed meanwhile; reload it", which is the advice: fetch the order and try again. A read that expires the same way (behind a table lock) answers 503 `UNAVAILABLE`, try again. No new code.
- **N4.** With the read-back inside the transition, the job counts every cancel that committed, even one deleted just after. A skip line is `payment_expiry_skipped orderId=… code=… error=<class name>`, never the error's message.
- **N5.** `paymentStatusAfter` takes the actor and refuses a `cardOutcome` unless `system` sends `CARD_PAID` to `PLACED` or `CARD_DECLINED` to `CANCELLED`.
- **N8.** The matrix test finds every non-GET route itself and expects `writes`, unless a named exception gives another class and says why: sign-in, register, sandbox creation, refresh, logout, quote and two test fixtures. It exposed two writes with no limit at all: `PATCH /me` and `POST /demo/sandboxes/current/admin-session` now carry `writes` (design §6.1).

## Scope

The fix route, 9 files:
`apps/api/src/modules/orders/orders.service.ts`, `apps/api/src/modules/orders/payment-step.ts`, `apps/api/src/modules/orders/payment-step.test.ts`, `apps/api/src/modules/payments/payment-expiry.ts`, `apps/api/src/modules/users/users.controller.ts`, `apps/api/src/modules/demo/demo.controller.ts`, `apps/api/test/orders/orders.transitions.int.test.ts`, `apps/api/test/payments/payments.expiry.int.test.ts`, `apps/api/test/authz/authz-matrix.int.test.ts`

## Tradeoffs

- Each order read is now a short transaction (`BEGIN`, `SET TRANSACTION`, the reads, `COMMIT`): a few more round trips per read, and Prisma's 5 s limit, past which it answers 503.
- A starved pool answers 500 `INTERNAL` after about 1 s, as on `main`: the pg pool's 1 s connect timeout gives up before Prisma's 2 s `maxWait`, so this path never reaches `P2028`.
- In the read race, the answer is the order as the snapshot saw it (200), not 404. The order existed when the read began; the next read answers 404.
- `PATCH /me` and the admin-session route count toward the 60 writes per minute per user. The web calls each once per action.

## Blast Radius

The API only: order reads, transitions, the expiry job's count and log line, and two routes' rate limit. No migration, dependency, error code or `packages/domain` change.

## Verification

- **Red then green.** Each note's new test fails on `d80528b` (500, `expected +0 to be 1`, no `error=` field, unrefused card outcomes, two unlimited routes) and passes here. The reviewer's mutant r5b passes the old N8 test and fails the new one. [Evidence](https://github.com/KaneNguyen03/poke-life/pull/46#issuecomment-7398620705)
- **Mutants.** Eight wrong changes, one or more per fix, each caught by its test (exit 1).
- **Clean clone** of `141f1b2` (with `origin/main` `e39fa28` merged in, at the coordinator's request): lint, typecheck, unit (11, 191, 116 and 106 tests), build, lint, `db:reset` and `test:int` (25 files, 245 tests) all pass. CodeRabbit's read-timeout note: [red, fix, mutant](https://github.com/KaneNguyen03/poke-life/pull/46#issuecomment-7399499109).
- **Live, PR 8's scenario** ([log](https://github.com/KaneNguyen03/poke-life/tree/f83adc58f2856bfef7e87c67289b2da055a365b5/pr/46/4a6cd39/live-20261204T020616Z)): card order 201 `AWAITING_PAYMENT`, `succeed` 200 `PLACED` `SUCCEEDED`, `decline` 200 `CANCELLED` `FAILED`, and a third order aged 16 minutes is `CANCELLED` `VOIDED` by the timer 60 s later; `GET` and the list answer 200.
- **QA rounds:** [6184328726](https://github.com/KaneNguyen03/poke-life/pull/46#issuecomment-7404541736) and [6187385988](https://github.com/KaneNguyen03/poke-life/pull/46#issuecomment-7410894544). Every order read now runs under a lock on `payments` and on `order_events`, and must return status, payment and events intact. Reads outside a snapshot, in two snapshots or as on `main` fail it, and `admin` may not send a card outcome.
- **CI** is green on `141f1b2`: [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/47329660203), [planted](https://github.com/KaneNguyen03/poke-life/actions/runs/47329660134), [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/47329660723).

🤖 Generated with [Claude Code](https://claude.com/claude-code)


<!-- This is an auto-generated comment: release notes by coderabbit.ai -->
<!-- coderabbit-ai-generated:v1 -->

## Summary by CodeRabbit

* **Bug Fixes**
  * Order reads now return a consistent snapshot during concurrent updates. If a read takes too long, the service reports temporary unavailability.
  * Order changes that conflict with concurrent updates are rejected without partially changing the order, payment, or event history.
  * Payment transitions now ensure card outcomes match the resulting order status and are submitted by the system.
  * Payment expiry is still counted when an order is deleted during cancellation.
* **Rate Limits**
  * Write-rate limits now apply to additional account and admin-session actions.
<!-- end of auto-generated comment: release notes by coderabbit.ai -->

