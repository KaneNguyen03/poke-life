## Evidence for 4a6cd39

Logs, with every command and its exit code: [build](https://github.com/KaneNguyen03/poke-life/tree/b6f9614e9b89045f34c0888b6610e7c31d6281a2/pr/46/4a6cd39/build-20261204T020616Z) and [live](https://github.com/KaneNguyen03/poke-life/tree/f83adc58f2856bfef7e87c67289b2da055a365b5/pr/46/4a6cd39/live-20261204T020616Z). Ports, database names and URLs are masked.

### Red on `d80528b`, green on this head

Each new test was written first and run against `main`'s product code. Then the same test ran on the fix.

| Note | Test | On `d80528b` | Here |
| --- | --- | --- | --- |
| N1, read race | `orders.transitions`: "reads one order / the owner's list from one snapshot when cleanup deletes an order between its row and its payment, then answers 404 for it" (a `LOCK TABLE payments` holds the read between its two statements while the order is deleted) | `expected 500 to be 200` | pass |
| N1, lock | `orders.transitions`: "answers 409 ORDER_CONFLICT, not 500, when a transition waits on a locked order past the 5 s transaction limit, and writes nothing" (`SELECT … FOR UPDATE` held for 5.5 s) | `{ status: 500, code: 'INTERNAL' }` | 409 `ORDER_CONFLICT`; the order is still `PLACED` v0 with 1 event; the retry gives 200 |
| N4, count | `payments.expiry`: "counts a cancel that committed even when its order is deleted as it commits" (a deferred trigger deletes the order at `COMMIT`) | `expected +0 to be 1` | pass |
| N4, log | `payments.expiry`: "goes on past a candidate whose update fails, and logs its order id". The only warn call must match `^payment_expiry_skipped orderId=<id> code=\S+ error=\w+$`, without the trigger's message | no `error=` field | pass |
| N5 | `payment-step.test.ts`: four new `REFUSED` rows (system pays into a cancel, system places on a decline, owner pays, owner declines); every row now names its actor | the new rows do not throw | 28/28 |
| N8 | `authz-matrix`: "gives every route that changes state the writes limit, apart from the named exceptions" | `PATCH /me` and `POST /demo/sandboxes/current/admin-session` have no limit | pass, once both carry `writes` |
| N8, r5b | The reviewer's mutant: a new owner route `POST /payments/:orderId/qa-unlimited` with no limit, plus its matrix row | the old test passes (exit 0) | the new test fails (exit 1) and names the route |

### Mutants on this head

One wrong change per fix. Each is caught by its test, with exit 1 every time (`mutants/summary.txt`).

| Mutant | Caught by |
| --- | --- |
| `find` without the snapshot | the "one order" read: `expected 500 to be 200` |
| `page` without the snapshot | the "owner's list" read: `expected 500 to be 200` |
| `P2028` not mapped | the lock test: `{ status: 500, code: 'INTERNAL' }` |
| Read-back after the commit (as on `main`) | the count test: `expected +0 to be 1` |
| The skip line also logs `String(error)` | the log test |
| `fitsCardOutcome` dropped | 4 `REFUSED` rows: `expected [Function] to throw` |
| `@RateLimit('writes')` removed from `PATCH /me` | the N8 test |
| r5b: a new unlimited write route plus its matrix row | the N8 test |

### Full sequence on a clean clone of `4a6cd39` merged with `origin/main` `d80528b`

- `npm ci`, lint, typecheck, `npm test`, build, lint again, `db:reset` and `test:int`: all exit 0. Unit: 11, 191, 114 and 60. Integration: 25 files, 242 tests.
- The first `npm test` failed once, on `rate-limiter.test.ts` "a request stays cheap with the map full": 55 ms against its 50 ms limit, at a load near 6. This PR does not touch that file, and the re-run passed. Both runs are in `clean-clone.txt`.

### Live: PR 8's scenario once more (`npm run db:reset`, `npm run dev`, curl)

| Step | Expected | Seen |
| --- | --- | --- |
| Card order, one `miso-soup` | 201, `AWAITING_PAYMENT`, `PENDING` | 201, `AWAITING_PAYMENT`, `PENDING`, 40,000 |
| `succeed` | `PLACED`, `SUCCEEDED` | 200, `PLACED`, `SUCCEEDED` |
| A second order, then `decline` | `CANCELLED`, `FAILED` | 200, `CANCELLED`, `FAILED` |
| A third order with `created_at` moved back 16 minutes, and no call | the timer cancels it | `CANCELLED VOIDED` 60 s later; the log line is `payment_expiry … expired=1`; `GET /orders/:id` and `GET /orders` both answer 200 |

