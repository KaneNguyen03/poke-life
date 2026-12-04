## Comment 7410894544 at 2026-12-04T12:02:37Z

https://github.com/KaneNguyen03/poke-life/pull/46#issuecomment-7410894544

### QA fixes for review 6187385988

| Finding | Status | Commit |
| ------- | ------ | ------ |
| S1 a revert of `page` to `main`'s read passes every test (n13) | fixed | `141f1b2` |
| S2 the Tradeoffs correction | fixed by the coordinator in the PR body | n/a |

The new head is `141f1b2`, one commit on `426337a`, and it changes one test file (`apps/api/test/orders/orders.transitions.int.test.ts`, +8 −2). No product code changed. `main` is still `e39fa28`. Logs: https://github.com/KaneNguyen03/poke-life/tree/e4a7f35daf0efcb1d9c163f7d7bb4b67e1e29668/pr/46/141f1b2/fix-20261204T115857Z

**S1.**
- **Red on `426337a`.** With n13 (`page` reads outside any snapshot, as on `main`), `npx vitest run --project int test/payments test/orders test/authz` gave 93 passed, exit 0.
- **The fix pins the rule, not one more mutant.** I used both of your options.
  - The read-race test now runs one order and the owner's list under a lock on each table the read touches, `payments` and `order_events`: four cases.
  - Every case asserts the whole view a torn read could lose: `status: 'PLACED'`, `paymentStatus: 'PENDING'` and `events: [{ from: null, to: 'PLACED' }]`.
- **The mutants, on the new head** (`npx vitest run --project int test/orders/orders.transitions.int.test.ts -t 'one snapshot'`):

  | Mutant | Exit | Failing cases |
  | --- | --- | --- |
  | n01: `find` outside the snapshot | 1 | one order under `payments` (`expected 500 to be 200`) and under `order_events` (the events are missing) |
  | n02: `page` in two snapshots | 1 | the list under `order_events` (`expected 500 to be 200`) |
  | n13: `page` as on `main` | 1 | the list under `payments` (`expected 500 to be 200`) and under `order_events` (the events are missing) |

- **Green.** The transitions file passed five times in a row, 15 passed each time, every run started at a 1-minute load of 4 or less.

**Clean clone of `141f1b2` merged with `origin/main`.** `npm ci`, lint, typecheck, `npm test` (11, 191, 116 and 106), build, lint, `db:reset` and `test:int -w @poke-life/api` (25 files, 245 tests) all exit 0.


