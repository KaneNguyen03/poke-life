## Comment 7385509748 at 2026-12-03T16:49:35Z

https://github.com/KaneNguyen03/poke-life/pull/44#issuecomment-7385509748

## Build evidence for 68e68f1

Each break was applied to the committed code of `68e68f1`. Its tests were run from `apps/api` once the 1-minute load was 4 or less, then the file was restored. Every log, with its diff and the exit code, is in [the saved build log](https://github.com/KaneNguyen03/poke-life/tree/4f9db246d8e36ecf5d9afe291ebaee5feb5179d6/pr/44/68e68f1/build-20261203T164824Z).

| # | Break | Tests run | Exit | Caught by |
| - | ----- | --------- | ---- | --------- |
| m1 | Decline mapped to `ORDER_CANCELLED` (`VOIDED`, not `FAILED`) | unit `payment-step.test.ts`; int `payments.simulate` | 1 / 1 | "system declines … leaves FAILED"; "gives CANCELLED and FAILED on a decline" |
| m2 | Payment update through `this.prisma`, not `tx` | int `orders.transitions` | 1 | "keeps neither the status change, its event nor the payment change when the transition fails at COMMIT" |
| m3a | `CASH_COLLECTED` dropped | unit `payment-step`; int `orders.transitions`, `payments.consistency` | 1 / 1 | "admin delivers … CASH … leaves SUCCEEDED"; the admin route table; the cash results test |
| m3b | `REFUNDED` skipped on a paid cancel (rule relaxed too) | unit `payment-step`; int `payments.consistency` | 1 / 1 | the 4 `REFUNDED` rows; "refunds a paid card order cancelled from PLACED / PREPARING / OUT_FOR_DELIVERY" |
| m4 | Consistency check removed | unit `payment-step`; int `payments.consistency` | 1 / 1 | the 3 rule rows of `REFUSED`; "refuses to move a card order in PLACED whose payment is PENDING with 500 INTERNAL" |
| m5 | Simulate scope without `userId` (lookup and `where`) | planted runner `--only v1-s3-simulate-anyones-order` | 0 (`CAUGHT`) | "simulating someone else’s order returns 404 … [v1:S3]" |
| m6a | State checked before ownership | int `authz-matrix` | 1 | `POST /payments/:orderId/simulate as customerB: expected 404, got 409` (and the next five callers) |
| m6b | Simulate acting as `owner` | int `payments.simulate` | 1 | "pays on succeed …" (`expected 409 to be 200`) and 3 more |
| m7a | Cutoff `<=` | int `payments.expiry` | 1 | "expires at 16 minutes, keeps 14 and exactly 15 …" (`expected 2 to be 1`) |
| m7b | 16-minute cutoff | int `payments.expiry` | 1 | "expires an order placed 16 minutes before the fake clock"; the boundary test (`expected +0 to be 1`) |
| m7c | Job stops at its first failure | int `payments.expiry` | 1 | "goes on past a candidate whose update fails"; "cancels each order once when two runs overlap" |
| m8 | Timer runs once at bootstrap | unit `payment-expiry.scheduler.test.ts` | 1 | "does not run at bootstrap, then runs once a minute" |
| m9 | Payment rows removed from the matrix | int `authz-matrix` | 1 | `POST /payments/:orderId/simulate: no row in the matrix` |
| m10 | `PaymentExpiryScheduler` not provided | unit `payment-expiry.scheduler.test.ts` | 1 | "is registered in AppModule …" (`Nest could not find PaymentExpiryScheduler`) |
| m11 | Scheduler never starts (`onApplicationBootstrap` renamed) | unit `payment-expiry.scheduler.test.ts` | 1 | "is registered in AppModule …" (`expected "run" to be called 1 times, but got 0`) |
| m12 | Payment written after the transaction | int `orders.transitions` | 1 | "keeps neither the status change nor its event when the payment write fails" |
| m13 | Pre-read without one snapshot (before the fix in this PR) | int `orders.transitions` | 1 | "answers 409 ORDER_CONFLICT, not 500, when another transition commits between reading the order and its payment" (`{ status: 500, code: 'INTERNAL' }`) |

Other runs on this head:

- Clean clone of `68e68f1` merged with `origin/main` `f05dde9`. `npm ci`, `lint`, `typecheck`, `test` (11 + 191 + 110 + 60), `build`, `lint` again, `db:reset` and `test:int -w @poke-life/api` (25 files, 237 tests) all exit 0.
- The built API with no database (`DATABASE_URL` on port 1): `/healthz` 200 at boot and after 75 s, and the process stays up. The first expiry tick logged `payment_expiry_failed` exactly 60 s after start.
- The planted runner: `CAUGHT v1-s3-simulate-anyones-order`, 1/1, exit 0.
- `gitleaks git . -c .gitleaks.toml --log-opts="origin/main..HEAD"`: no leaks. `plan-scope`: exit 0.
- New test paths for #41's feature map, which have no label yet: `apps/api/test/payments/` and `apps/api/src/modules/payments/`.
- CI on `68e68f1` is all green: [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/47151980034), [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/47151980036), [planted-defects](https://github.com/KaneNguyen03/poke-life/actions/runs/47151979968) (`planted-defects-db` 21/21 caught, including this case), [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/47151979966), [docs](https://github.com/KaneNguyen03/poke-life/actions/runs/47151980001) and [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/47151980033).


## Comment 7385583760 at 2026-12-03T16:52:15Z

https://github.com/KaneNguyen03/poke-life/pull/44#issuecomment-7385583760

On CodeRabbit's two architecture notes (review of `7b497b3`): I'm leaving both unchanged on `68e68f1`.

- **Rolling back to the merge-base API.** Nothing is deployed before plan PR 21a, so there is no older API serving this database to roll back to, and no rows to reconcile (#38's N7). The deploy and rollback runbook belongs to PRs 21a and 21b.
- **`actorId: null` on simulate events.** This is deliberate. Design §5.4 gives `AWAITING_PAYMENT → PLACED`, and a declined card's `AWAITING_PAYMENT → CANCELLED`, to `system` only. If the route acted as `owner`, `succeed` would get 409; break m6b in the [evidence](https://github.com/KaneNguyen03/poke-life/pull/44#issuecomment-7385509748) shows this. Recording who started a simulation would need a column, and this PR adds no migration (#38's N4).


