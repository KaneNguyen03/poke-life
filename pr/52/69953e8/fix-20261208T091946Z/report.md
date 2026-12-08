# PR 52 fix round for the re-review of 43fd571: report (head 69953e8)

- PR https://github.com/KaneNguyen03/poke-life/pull/52, new head `69953e8ee593e09a10a3445c1b975f50ace15ee3` (one commit on `43fd571`).
- Files changed since `43fd571`: `apps/api/src/common/order-events.ts`, `apps/api/test/orders/order-events.int.test.ts`.
- Fix comment: https://github.com/KaneNguyen03/poke-life/pull/52#issuecomment-7511866541
- Logs: https://github.com/KaneNguyen03/poke-life/tree/a8c08fb5f40ac3442fccd511584fb4860415c047/pr/52/69953e8/fix-20261208T085728Z

## S1: fixed in 69953e8

- Handlers are `OrderEventHandler = (change) => void | Promise<void>`; `publish` catches a returned promise's rejection (`result instanceof Promise` → `.catch`) with the same Nest `Logger` line as a synchronous throw. The `publish` doc says what is true now. No new package.
- Red on `43fd571`: the built bus alone exits with code 1 after an async handler rejects, and its second publish never runs; the new test reports `Unhandled Rejection` and no log; lint refuses `subscribe(async (change) => …)` (`no-misused-promises`).
- Green on `69953e8`: the probe logs the rejection, runs the second publish and exits 0; the new test passes (201, row committed, logged, next event reaches every handler including the rejecting one); the test file's async handler passes lint.
- With the catch removed, the S2 test (`expected 500 to be 201`) and the new test both fail; without only the promise catch, the new test fails. R3 and R8 also fail.

## N2: test added

- The new test stops the rejecting handler and places another order: the stopped handler gets nothing more. R5 (the stop function does nothing) fails it. R6 (the gateway never unsubscribes) is not pinned (it needs the app closed mid-test).

## N3: doc line

- `subscribe`'s doc: a handler added during a publish runs in that publish; the same function subscribed twice runs once, and either stop function removes it. Behaviour unchanged.

## Verification

- Fresh clone of `69953e8` (with `main` `6afdcb3`), each heavy step started at load ≤ 4: npm ci, lint, typecheck, unit (contracts 11, domain 191, api 116, web 238), build, lint, db:reset, test:int 267/267, test:e2e 12/12, `npm audit --omit=dev --audit-level=high` exit 0.
- CI on `69953e8`: every check passes, `qa-scripts` included. CI workflow https://github.com/KaneNguyen03/poke-life/actions/runs/48023909758; guards https://github.com/KaneNguyen03/poke-life/actions/runs/48026271203; qa-scripts https://github.com/KaneNguyen03/poke-life/actions/runs/48023909731; planted defects https://github.com/KaneNguyen03/poke-life/actions/runs/48023909756.
- PR body: 40 lines above CodeRabbit's block; figures at `69953e8` (2076 changed lines without the lockfile, 634 production, 1442 tests; test:int 267/267); plan-scope exit 0.

## Not done or not verified

- R6 (gateway unsubscribe on shutdown) unpinned.
- No live run this round (only the bus changed; the brief did not ask for one); the last live run is at `ff4f0b4`.
- CodeRabbit's note on `69953e8`: `AuthController` clears the slot's refresh cookie on any refresh error other than `REFRESH_RACE`, so a transient server error during a socket-started refresh signs the slot out. Existing behaviour of the auth module on `main`, not changed here; not fixed.
- N1, N4, N5, N6 per the brief.
