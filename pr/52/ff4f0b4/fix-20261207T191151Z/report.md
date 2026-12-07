# PR 52 fix round: report (head ff4f0b4)

- PR: https://github.com/KaneNguyen03/poke-life/pull/52, new head `ff4f0b4ad64761c81545de043521f98d58373f6e` (one commit on `71bda5d`).
- Files changed since `71bda5d`: `apps/api/src/common/order-events.ts`, `apps/api/src/modules/realtime/realtime.gateway.ts`, `apps/api/src/modules/realtime/realtime.gateway.int.test.ts`, `apps/api/test/orders/order-events.int.test.ts`, `apps/web/src/shared/realtime/realtime.test.ts` (+145 −34). No package change; `npm audit --omit=dev --audit-level=high` exit 0.
- Fix comment with red and green evidence: https://github.com/KaneNguyen03/poke-life/pull/52#issuecomment-7492908890

## Per finding

| Finding | Result | How |
|---|---|---|
| S1 `/` open | fixed, `ff4f0b4` | `afterInit` adds a refusing middleware on `/` (`FORBIDDEN` for every handshake). Chosen over an Engine.IO `allowRequest` Origin check because the requirement also refuses an allowed Origin with a valid token, which only a namespace check can; a refused client joins no namespace, so the server holds no socket (test: `of('/').sockets.size` 0, `engine.clientsCount` back to 0). Red on `71bda5d`: probe, the three cases `connected` and still connected after 50 s; new test `expected 'connected' to be 'FORBIDDEN'`. Live at `ff4f0b4`: the three cases refused, direct and through the web proxy. |
| S2 throwing subscriber | fixed, `ff4f0b4` | `OrderEvents` is now a set of handlers; `publish` catches each handler's error, logs it with the Nest `Logger` (message + stack, no token), and goes on. Test: the throwing request answers 201 with its row committed, the error is logged, and the next event reaches the thrower and the handler after it. Red on `71bda5d` (test adapted to its API): error not logged, `Error: injected subscriber failure` unhandled. Reverting the catch on `ff4f0b4`: `expected 500 to be 201`. |
| S3 unwatch | fixed (test), `ff4f0b4` | the matrix records the server socket's `order:{id}` membership after each message. M4 and M4b survived the `71bda5d` tests (11/11) and fail the new matrix. |
| S4 query token | fixed (test), `ff4f0b4` | `query: { token }` without `auth` refused. M14 survived (11/11), now fails (`expected 'connected' to be 'UNAUTHENTICATED'`). |
| S5 socket order | fixed (test), `ff4f0b4` | the fake `io()` records whether an earlier socket is still open at creation. M6 survived (web 62/62), now fails (`[[true,false],[false,true]]`). |
| N5 timer | added, `ff4f0b4` | a socket that leaves before expiry: its server socket's `disconnect` is not called at expiry. M12 survived (11/11), now fails (`disconnect` called 1 time). |
| N6 | body | `order-cancel.ts:39`: no server path answers `ORDER_INVALID_TRANSITION` to a cancel while the order is still cancellable (`orders.service.ts:123` refuses only on the status it reads; owner cancels only from AWAITING_PAYMENT or PLACED; `ORDER_TRANSITIONS` has no edge into AWAITING_PAYMENT and only AWAITING_PAYMENT → PLACED). Same as the reviewer's derivation; no change. |
| N9 | body | figures at `ff4f0b4`: 2012 changed lines without the lockfile (623 production, 1389 tests), `test:int` 266/266; commits named by SHA. Body is 40 lines above CodeRabbit's generated block. |

The S3, N5 checks use the gateway's namespace through `@WebSocketServer() server` (new), so on `71bda5d` they stop with a `TypeError`; the S4 case passes there since that behaviour was right. Their red is the mutant.

## Verification

- Fresh clone of `ff4f0b4` (merged with main 25b0b9b), each heavy step started at load ≤ 4: npm ci, lint, typecheck, unit (contracts 11, domain 191, api 116, web 238), build, lint, db:reset, test:int 266/266, test:e2e 12/12, audit exit 0.
- 25 mutant and break runs on that clone, each exit 1: the reviewer's M1, M2, M3, M4, M4b, M6, M7, M8, M12, M13, M14, M15; S1 and S2 reverted; my B1, B2, B3a, B3b, B4, B5, B6, B7, B8, B9, B11. B8e, B10a, B10b (e2e) are on code and tests unchanged since `71bda5d`, not re-run.
- Live at `ff4f0b4` (load 3.96): admin transition 200; Preparing 138 ms later, no navigation, same document, Cancel gone; `/rt` without a token `UNAUTHENTICATED`; `/` refused `FORBIDDEN` three ways, direct and through the web proxy.
- Logs: fix https://github.com/KaneNguyen03/poke-life/tree/3b7e834add7fbb0d2e26559df83e7e1c3d83bed0/pr/52/ff4f0b4/fix-20261207T185431Z (`summary.md`, `seq/`, red and mutant logs); live https://github.com/KaneNguyen03/poke-life/tree/901862b4e7b36d0c4b12690fd5dab82e744c74c8/pr/52/ff4f0b4/live-20261207T185431Z; CI failure and local Allure self-test https://github.com/KaneNguyen03/poke-life/tree/fa0a44e483e74c49860015a291c5e4e110d48fb1/pr/52/ff4f0b4/fix-20261207T190618Z

## CI on ff4f0b4

- CI workflow https://github.com/KaneNguyen03/poke-life/actions/runs/47895715344: lint, typecheck, unit, api, build, e2e, migrate-diff, audit pass. Guards https://github.com/KaneNguyen03/poke-life/actions/runs/47896487681 pass; planted defects https://github.com/KaneNguyen03/poke-life/actions/runs/47895715456 pass; defect-register, docs-links, CodeRabbit pass.
- **qa-scripts fails** (required): https://github.com/KaneNguyen03/poke-life/actions/runs/47895715461. Printed: `FAIL Allure guard and video self-test (got 1, want 0)`, `qa scripts self-test: 209/210 passed`. The inner `node --test scripts/qa/allure.test.mjs` output is not in the log. Not re-run, per the brief. This commit touches nothing under `scripts/` or `.github/`; the job passed on `71bda5d`; locally at `ff4f0b4` `node --test scripts/qa/allure.test.mjs` passes 34/34. The PR stays BLOCKED until that job is re-run.

## Not done here

- CodeRabbit's new body finding on `ff4f0b4` (trivial): an `order.watch` still waiting for its database check can re-join the room after a later `order.unwatch`. Lifecycle, not authorization (only a permitted watcher can join); nothing sends these events yet. Left for the PR that first sends them, like N4.
- N1, N2, N3, N4, N8, N10 per the brief.

## Not verified

- Firefox and WebKit; production routing (PR 21a); the cause of the qa-scripts self-test failure in CI.
