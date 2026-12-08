# Review 6236298839 on #52

- Reviewed commit: `43fd57165a7231df5d5d2ef7cdd1fb9c7b81c201`
- Submitted: 2026-12-08T07:51:36Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/52#pullrequestreview-6236298839

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 43fd57165a7231df5d5d2ef7cdd1fb9c7b81c201, run in a scratch clone on codebox (the head merged with `main` 6afdcb3 gives the tree I tested, 3c38705; the head did not move while I worked).

**Verdict: pass with conditions.** Every finding of my review of `71bda5d` is closed by its own failing sequence:
- **S1:** the default namespace `/` is refused.
- **S3, S4, S5 and N5:** M4, M4b, M14, M6 and M12 now each fail a test.
- **S2:** closed for a handler that throws synchronously.
- **N6 and N9:** the body answers the `order-cancel.ts:39` note and gives the new figures.

The full chain, the live scenario, the room matrix and the publish table are unchanged and green.

One thing should change on this PR. The new bus contains a handler that throws, but not a handler whose promise rejects: that still ends the API process after the change has committed. The repository's lint steers every async handler PR 14 and PR 17 will write into exactly that shape.

Logs (redacted, with every probe script): https://github.com/KaneNguyen03/poke-life/tree/7bd6adc0978901c350750fd50c6a981fe1aae4f7/pr/52/43fd571/review-20261208T073127Z

## Earlier findings, each by its own failing sequence

| # | What I ran at the head | Result |
| --- | --- | --- |
| S1 `/` open | `probe-main-ns.mjs` (20 sockets, no token, `Origin: https://evil.example`, held 70 s), directly and through the web proxy. Then `/` with a valid token, and with a valid token from another Origin; `/foo`, `/rt/`, `/RT` (`12-handshake-*.log`, `13-main-namespace-*.log`) | **closed**: `{"refused:FORBIDDEN":20}`, 0/20 connected after 70 s, both ways; `/` refused `FORBIDDEN` all three ways; `/foo`, `/rt/`, `/RT` refused `Invalid namespace`. What is left at the Engine.IO level: N1 |
| S2 throwing subscriber | the gateway's handler made to throw once, on a spare port (`32-throw-sync.log`) | **closed for a synchronous throw**: `POST /orders` 201 with its row committed; the API is alive; the next three transitions each reach the socket; logged as `[OrderEvents] order.status_changed handler failed for order <id>` plus the stack, with no token (0 JWT-shaped strings in that output). A promise that rejects is not covered: S1 below |
| S3 unwatch | M4 (unwatch joins) and M4b (never leaves) | **closed**: both fail the matrix (`40-mutants.log`) |
| S4 query token | M14 | **closed**: fails `authenticates with the handshake token only …` |
| S5 socket order | M6 | **closed**: fails the web test `[[true,false],[false,true]]` |
| N5 timer | M12 | **closed**: fails `drops the expiry timer of a socket that leaves before its token expires` |
| N6 | body against `orders.service.ts:123` and §5.4 | **answered**: the body's reasoning is mine, and correct |
| N9 | `git diff --numstat origin/main...HEAD` without the lockfile; the 40-line body rule (`build-plan-pr`) | **matches**: 2,012 lines (623 production, 1,389 tests), `test:int` 266; the body is 40 lines above CodeRabbit's block |

## What I ran

Each heavy step started at a 1-minute load of 4 or less (`03-verify-summary.log`).

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci`; `npm ls --all` | exit 0; exit 0 |
| Lint, typecheck, unit, build, lint | `npm run lint` / `typecheck` / `test` / `build` / `lint` | all exit 0; unit: contracts 11, domain 191, api 116, web 238 |
| Integration | `npm run db:reset`; `npm run test:int -w @poke-life/api` | 266/266 |
| E2E ×3 | `npm run test:e2e` | 12/12, 12/12, 12/12 |
| Repeat | `playwright test e2e/tracking.spec.ts --repeat-each 10` (load 3.84 at start) | 30/30; Preparing after 68–184 ms |
| Live scenario | the plan's PR 13 scenario on the built apps (`live.mjs`) | pass: Preparing **61 ms** after the admin call, at load 1.92 (a first run at load 5.4 gave 124 ms); no navigation, same URL and document, Cancel gone; `/rt` without a token refused `UNAUTHENTICATED` directly and through the proxy |
| Room matrix | `probe-rooms.mjs`: six callers × X (sandbox 1), S (seed), R (real) | identical, cell for cell, to my first review and to the table I derived from §8, §6.3 and §6.5. Payload keys `at,id,status` only. Unknown and others' ids `NOT_FOUND`; a malformed id, an extra key or a room name answers `VALIDATION_FAILED` |
| Handshake cases | `probe-handshake.mjs`, directly and through the proxy | as in the first review: every token case (none, empty, bad signature, other key, `alg none`, swapped payload, cookie only, bearer only, query string, expired) refused `UNAUTHENTICATED`; every Origin case `FORBIDDEN`; polling 400 |
| Publish table | `probe-publish.mjs` | one event each for a new order, a cancel, an admin transition, a payment, a decline and the expiry job (47 s); none for the replay, the reused key, the refused cancel, the illegal transition, the missing reason or the second simulate; 11 stored events, 11 published |
| Flood, reorder | `probe-events.mjs A C` | 11 events → 11 fetches, ending on PREPARING, no error or empty state; two transitions 10 ms apart delivered newest first → OUT_FOR_DELIVERY |
| API restart | `probe-restart.mjs` (`afterInit` changed) | down 30 s: 7 reconnect attempts, 0 fetches; rejoined 5.1 s after the restart, 1 fetch; next transition shown after 116 ms |
| CI | `gh pr checks 52` and the job logs | all green on the first attempt: api 266, e2e 12, qa-scripts 222/222 |
| Scope | `node scripts/guards/plan-scope.mjs --pr 52` | exit 0; 33 changed, 16 outside, all explained as before. `ff4f0b4` touched only files already in the section or already named |
| Gates | `git diff origin/main...HEAD -- packages/config/eslint`; manifests and lockfile since 71bda5d; `npm audit --omit=dev --audit-level=high` | eslint config unchanged; no manifest or lockfile change; audit exit 0 |
| Secrets | `gitleaks git . --log-opts=origin/main..HEAD`; per-commit scan for addresses and links | no leaks. Only a loopback, TEST-NET and `evil.example` in tests, plus a templated URL that `main`'s harness brought in through the merge (`git diff origin/main HEAD -- scripts` is empty) |
| Merge | `git merge-tree --write-tree origin/main 43fd571` | 3c38705 = the tested tree |

### Mutants

Each was run alone, then reverted (`40-mutants.log`).

**New, on the lines `ff4f0b4` changed:**

| # | Change | Command | Result |
| --- | --- | --- | --- |
| R1 | the `/` middleware lets a handshake with a token through | `vitest run --project int src/modules/realtime` | killed (`expected 'connected' to be 'FORBIDDEN'`) |
| R2 | the catch moved outside the loop over handlers | `vitest run --project int test/orders/order-events` | killed |
| R3 | a handler error swallowed without a log | same | killed (`Mock` not called with the message) |
| R4 | `order.watch` joins a room under another name than the one events go to | int realtime | killed by the room matrix |
| R5 | the stop function `subscribe` returns does nothing | int order-events and int realtime | **survived** (8/8, 13/13) |
| R6 | the gateway drops its stop function, so it never unsubscribes | same | **survived** |
| R7 | the refusal registered on a namespace other than `/` | int realtime | killed |
| R8 | `publish` logs the first handler error and stops there | int order-events | killed |

**From my first review, run again:** M1, M2, M3, M4, M4b, M5, M6, M7, M8, M10, M11, M12, M13, M14 and M15 are all killed, the five earlier survivors included.

### The bus, reviewed as a new change

Using `probe-bus.mjs` (`30-bus-semantics.log`, `35-bus-*.log`) and the API with a patched handler:

- A **synchronous** throw is contained (above).
- A **promise that rejects** ends the process: S1.
- A handler added during a publish runs in that same publish. One function subscribed twice runs once, and stopping either subscription removes it for both (N3).
- A handler that throws on every event, at 1,000 events a second, costs 5.9% of one core (0.3% for a quiet handler) and 569 bytes of log per event (N4).
- At boot, the gateway subscribes in `afterInit`, during module registration, before the expiry scheduler starts. At shutdown, `onModuleDestroy` calls the stop function, after which a publish finds no handler. R6 shows that no test pins this (N2).
- The interface is still `common/order-events.ts`, and `EDGES` is unchanged. Nothing in the repository still refers to the old `Subject`: no type, import or doc line; `docs/v2-design.md` speaks only of "an in-process event bus".

**`@WebSocketServer() server` and the `/` middleware.** The member is read only by the tests (`realtime.gateway.ts:72`; no production code uses it). `RealtimeModule` does not export the gateway, and no message handler touches it, so no client message reaches anything new. The `/` middleware leaves `/rt` as it was: the room matrix and the handshake cases above are identical to the first review.

## Blockers

None.

## Should fix

**S1. A bus handler whose async work rejects still ends the API process, after the change has committed.**

`publish` (`apps/api/src/common/order-events.ts:24`) catches only what `handler(change)` throws synchronously (`:27`). A handler is typed `(change) => void` (`:38`), so a promise it starts is invisible to the bus. When that promise rejects, Node's default unhandled-rejection mode ends the process; the API registers no handler for it.

Shown by:
- `33-throw-async.log`: the gateway's handler starts, once, `void Promise.reject(new Error(…))`. `POST /orders` then fails with `UND_ERR_SOCKET` after 110 ms although its order was committed (1 row), the process exits, and the socket drops.
- `30-bus-semantics.log`, on the bus alone: `publish returned normally`, then `process exit code 1`, and the second publish never ran.

Why it matters: PR 14 and PR 17 build on this bus, and a handler that reads or writes anything is async.
- The repository's lint refuses `events.subscribe(async (change) => …)` (`@typescript-eslint/no-misused-promises`: "Promise returned in function argument where a void return was expected").
- It accepts `events.subscribe((change) => { void work(change.orderId); })` (`34-lint-async-handler.log`).

So the lint-clean way to write an async handler is exactly the shape that kills the process. The doc comment at `:21` ("A handler that throws is logged and skipped, so the request whose change committed still answers") is then true only of synchronous handlers.

Fix: type the handler `(change) => void | Promise<void>`; in `publish`, inside the `try`, catch a returned promise with the same log (`if (result) result.catch((error: unknown) => { … })`). Add a test where an async handler rejects: the request answers 2xx, the error is logged, and the next event reaches every handler. No package is needed.

## Notes

**N1. The Engine.IO connection under a refused handshake stays open for 45 s.**
- Shown by `31-engine-api.log` and `31-engine-web.log`: a raw WebSocket client that keeps its connection after a refusal is closed by the server after exactly 45 s (Socket.IO's `connectTimeout`). That holds in all ten cases, directly and through the proxy: `/` with no token, a valid token or another Origin; `/rt` with no token, or with a token from another Origin; `/foo`, `/rt/`, `/RT`; and a client that never asks for a namespace, with no Origin at all.
- No Socket.IO socket is held. This is what `/rt` refusals already did at `71bda5d`.
- The new test's `engine.clientsCount` returns to 0 only because its client closes itself (`realtime.gateway.int.test.ts:193`).
- Hardening, if wanted: an Engine.IO `allowRequest` that checks `Origin` at the upgrade, and a shorter `connectTimeout`.

**N2. The bus's unsubscribe is not pinned.** R5 (the stop function does nothing) and R6 (the gateway never unsubscribes) pass every test. PR 14 and PR 17 will rely on it, for example per connection; a test that a stopped handler no longer runs would pin it.

**N3. Edges of the bus.** A handler added during a publish runs in that same publish. The same function subscribed twice runs once, and stopping either subscription removes it for both. That is harmless for the gateway, and worth one line in the `subscribe` doc for the next users.

**N4. A handler that fails on every event floods the log.** At 1,000 events a second, 569 bytes per event is about 2 GB an hour, at 5.9% of one core (`35-bus-throw-cost.log`). Real event rates are far lower; there is no rate limit on the log line.

**N5. CodeRabbit's watch/unwatch race (on `ff4f0b4`), reproduced.**
- With my temporary integration test (`probes/zz-race.int.test.ts`, `36-watch-race.log`), `order.watch` then `order.unwatch` sent back to back leave the socket in `order:{id}` after both acks in **50 of 50** tries, for the owner and for the real admin. The `leave` runs while the watch still awaits its database check (`realtime.gateway.ts:132` against `:121`).
- For a caller who may not watch (another customer, an unknown id), 0 of 50.
- The owner left in the room still receives exactly one event per transition, because its user room already carries the order. So the race gives nobody anything they could not read already.
- Nothing in the web sends either event today. It is right to leave it for the first PR that sends `order.unwatch`, with a test of this shape.

**N6. My earlier notes stand.** N1, N2, N3, N4, N8 and N10 of the first review (the cancel notice after a late event, the sign-out race that belongs to the N6 follow-up, the 47 s silence after a token network error, no per-visitor limit, the `Origin` header for Node clients, the report-map labels) concern code `ff4f0b4` did not touch.

## Not verified

- Production routing (PR 21a), and browsers other than Chromium.
- Runs from the first review that I did not repeat, because the fix's diff cannot reach them:
  - the real token-expiry run (15 minutes): the expiry timer and the web are unchanged, and the timer's clearing is now pinned by a test (M12 killed);
  - the CDP session-change runs, `npm run dev`, and the e2e mutants E1/E2: the web is unchanged;
  - the 200-socket and `order.watch` cost probe: that path is unchanged.
- Whether PR 14 or PR 17 will in fact write async handlers. S1 rests on lint's rules and the bus's type, not on their code.

```json
{
  "verdict": "pass with conditions",
  "commit": "43fd57165a7231df5d5d2ef7cdd1fb9c7b81c201",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "A bus handler whose promise rejects still ends the API process after the change committed",
      "evidence": [
        { "file": "apps/api/src/common/order-events.ts", "line": 27 },
        { "file": "apps/api/src/common/order-events.ts", "line": 38 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/7bd6adc0978901c350750fd50c6a981fe1aae4f7/pr/52/43fd571/review-20261208T073127Z/logs/33-throw-async.log" },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/7bd6adc0978901c350750fd50c6a981fe1aae4f7/pr/52/43fd571/review-20261208T073127Z/logs/34-lint-async-handler.log" }
      ]
    },
    { "id": "N1", "severity": "note", "title": "A refused or namespace-less Engine.IO connection stays open 45 s (connectTimeout), any Origin", "evidence": [{ "file": "apps/api/src/modules/realtime/realtime.gateway.int.test.ts", "line": 193 }] },
    { "id": "N2", "severity": "note", "title": "The bus's unsubscribe is not pinned (R5, R6 survive)", "evidence": [{ "file": "apps/api/src/common/order-events.ts", "line": 41 }] },
    { "id": "N3", "severity": "note", "title": "A handler added during a publish runs in it; one function subscribed twice shares one stop", "evidence": [{ "file": "apps/api/src/common/order-events.ts", "line": 38 }] },
    { "id": "N4", "severity": "note", "title": "A handler failing on every event logs 569 bytes per event (5.9% of a core at 1,000/s)", "evidence": [] },
    { "id": "N5", "severity": "note", "title": "CodeRabbit's watch/unwatch race reproduces 50/50 for permitted callers and gives them nothing new; right to leave", "evidence": [{ "file": "apps/api/src/modules/realtime/realtime.gateway.ts", "line": 121 }] },
    { "id": "N6", "severity": "note", "title": "The first review's N1-N4, N8 and N10 stand; the fix does not touch their code", "evidence": [] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope exit 0; 33 changed, 16 outside section 13, each named under ## Scope with a reason that holds; ff4f0b4 touched only files already in the section or already named" },
    "tests_added": { "result": "pass", "reason": "ff4f0b4 adds the / refusal, query-token, room-membership, expiry-timer and throwing-subscriber tests and the web socket-order check" },
    "failing_first": { "result": "pass", "reason": "the author's fix log shows each new test red on 71bda5d or on its mutant; I made M4, M4b, M6, M12, M14, R1-R4, R7 and R8 fail them" },
    "no_comments": { "result": "pass", "reason": "ff4f0b4 adds two doc comments on the bus's public methods (order-events.ts:20, :37), which are on the keep list" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over origin/main..HEAD finds nothing; the per-commit scan finds only test-range addresses and a templated URL from main's merged harness" },
    "live_scenario": { "result": "pass", "reason": "the plan's scenario at the head: Preparing 61 ms after the admin call at load 1.92, no navigation, Cancel gone; /rt without a token refused directly and through the proxy" }
  }
}
```

Verdict: pass with conditions

