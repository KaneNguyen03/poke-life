# Review 6226533495 on #52

- Reviewed commit: `71bda5dd026861c379b28e5bed65d599fa57e924`
- Submitted: 2026-12-07T17:44:24Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/52#pullrequestreview-6226533495

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 71bda5dd026861c379b28e5bed65d599fa57e924, run in a scratch clone on codebox (`main` 25b0b9b is an ancestor of the head; the merge tree, 254f54a, is the tree I tested).

**Verdict: pass with conditions.** The PR does what plan PR 13 and the coordinator's decisions ask. Every check passed in my clone, and the live scenario passed (75 ms). My room matrix with real sockets matched, cell for cell, the table I derived from §8, §6.3 and §6.5 before reading the gateway. Every committed change publishes exactly once, and refusals and replays publish nothing. Five things should change on this PR, none of which lets one visitor read another's order today:
- The default Socket.IO namespace `/` accepts anonymous sockets from any Origin.
- One throwing bus subscriber takes the whole API down.
- Three rules pass their tests even when broken: `order.unwatch` joining a room, a token in the query string, and the order of closing the old socket and opening the new one.

Logs (redacted, with every probe script): https://github.com/KaneNguyen03/poke-life/tree/50a6c3e9d691b19c9ac4e288b621200d580de4b4/pr/52/71bda5d/review-20261207T172838Z

## What I ran

Each heavy step started at a 1-minute load of 4 or less (`logs/03-verify-summary.log`).

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0; `npm ls --all` exit 0 (nothing invalid or extraneous) |
| Lint, typecheck, unit, build, lint | `npm run lint` / `typecheck` / `test` / `build` / `lint` | all exit 0; unit: contracts 11, domain 191, api 116, web 238 |
| Integration | `npm run db:reset` then `npm run test:int -w @poke-life/api` | 263/263 (the body says 262: it was counted at 72e64f5) |
| E2E ×3 | `npm run test:e2e` | 12/12, 12/12, 12/12 |
| Repeat | `playwright test e2e/tracking.spec.ts --repeat-each 10` (load 2.35 at start) | 30/30; "Preparing" shown 63–128 ms after the admin call |
| Live scenario | plan PR 13, by hand on the built apps (below) | pass, 75 ms |
| CI on the head | `gh pr checks 52` | every job green; e2e 12 passed, api 263 passed in the job logs |
| Merge result | `git merge-tree --write-tree origin/main 71bda5d` | 254f54a = the tested tree |
| Scope | `node scripts/guards/plan-scope.mjs --pr 52` | exit 0; 16 paths outside the section, all explained (reasons checked below) |
| Module boundaries | `git diff origin/main...HEAD -- packages/config/eslint` | empty |
| Secrets | `gitleaks git . --log-opts=origin/main..71bda5d`, plus a per-commit scan for addresses, ports and links | no leaks. The only addresses are a loopback, TEST-NET `198.51.100.7`, `evil.example` and the default `localhost:5173`, all in test code |
| Audit | `npm audit --omit=dev --audit-level=high` | exit 0 (one low, `minimatch`, already on `main`) |

**Live scenario** (`logs/14-live-scenario.log`, load 1.02):
1. `npm run db:reset`; start a demo; build a bowl; check out with cash.
2. Keep `/orders/:id` open.
3. "Open admin view" from the menu in a second customer tab, so the order tab never navigates.
4. In the admin tab, `POST /api/v1/admin/orders/:id/transition {to: PREPARING}` answers 200.
5. The customer tab shows "Preparing" 75 ms later, with no navigation, the same URL and the same document. The timeline reads `Placed, Preparing` and the Cancel button is gone.

A Node `socket.io-client` connection to `/rt` without a token is refused `UNAUTHENTICATED`, both directly to the API and through the web's proxy. This replaces the plan's `wscat`.

**Rules derived before reading the gateway** (`logs/02-derived-rules.md`), then run with real sockets against the built API (`logs/15-rooms-*.log`). The orders: X is customer A's order in sandbox 1, S is a seed-sandbox order, R is a real order. Customer B was moved into sandbox 1 so that the "same sandbox" case is real. "recv" means the caller gets `order.updated` without watching; "watch" is the answer to `order.watch`.

| Caller | X recv | X watch | S recv | S watch | R recv | R watch |
| --- | --- | --- | --- | --- | --- | --- |
| anonymous | refused at the handshake | | | | | |
| customer A | yes | OK | no | NOT_FOUND | no | NOT_FOUND |
| customer B (sandbox 1) | no | NOT_FOUND | no | NOT_FOUND | no | NOT_FOUND |
| real admin | yes | OK | yes | OK | yes | OK |
| sandbox-1 admin | yes | OK | yes | OK | no | NOT_FOUND |
| sandbox-2 admin | no | NOT_FOUND | yes | OK | no | NOT_FOUND |

Every cell matches the derived table, including the new orders' own events (`from: null`). Sending every event to `admins:real` matches `scopeFor(realAdmin, 'read')` on `main`, which returns `{}` and so filters nothing.
- An unknown id answers `NOT_FOUND`, the same as another customer's order.
- A malformed id, an extra key, or a raw room name as the payload each answer `VALIDATION_FAILED` (strict schema).
- An unknown client event (`join`) gets no handler.
- Every payload had exactly the keys `at, id, status`.

**Handshake** (`logs/12-handshake-*.log`; the same results directly and through the web proxy):
- Refused `UNAUTHENTICATED`:
  - no token, an empty token, a non-string token;
  - a bad signature, the same claims signed with another key, `alg: none`, a payload swapped to `ADMIN` with the old signature;
  - only the refresh cookie, only an `Authorization` header, a token in the query string;
  - an expired token (HTTP `GET /me` with it: 401).
- Refused `FORBIDDEN`: an Origin outside `WEB_ORIGINS`, no Origin, `Origin: null`, the allowed Origin with a trailing slash, and the API's own origin.
- Polling is off: `GET /api/v1/socket.io/?EIO=4&transport=polling` answers 400 `Transport unknown`, and `/socket.io/` is a plain 404.
- A token whose session has signed out is still accepted, by HTTP (`GET /me` 200) and by the socket alike. That is design §6.2: a revocation takes effect at the next refresh, within 15 minutes.
- Expiry, measured at a real expiry (`logs/17-expiry-long.log`): a handshake 995 ms before `exp` is accepted, and that socket and an older one are both closed 3–5 ms after `exp` (`io server disconnect`). A handshake 1.5 s after `exp` is refused.
- No token appears in the API's output during accepted and refused handshakes: 0 JWT-shaped strings, and neither the held token nor its signature, at the default Nest log level that the e2e and the live run use.
- The HTTP side is unchanged: `verify()` is now `verifyToken()?.actor ?? null`, and the unchanged `access-tokens.test.ts` (another secret, a changed payload, `alg none`, garbage, expiry) passes.
- The guard's `ws` branch cannot be taken by an HTTP request, because Nest sets the context type from the transport. M9 below shows that the HTTP authorization matrix still fails when the branch is widened.

**Publishing** (`logs/16-publish.log`): exactly one event each for:
- a new cash order;
- a customer cancel;
- an admin transition;
- a simulated payment success;
- a card order plus a decline (2);
- the expiry job (47 s after backdating the order).

None for: the idempotent replay (200), the same key with another body (422), the refused second cancel (409), an illegal admin transition (409), a cancel from Out for delivery without a reason (400), and the second simulate (409). All 11 stored `OrderEvent` rows were published once, with their own `at`. A change that fails at commit is covered by the author's deferred-trigger tests; their break B4 and my M7 fail them.

**The web socket follows the session** (CDP frames, `logs/18-session-change.log`):
- (a) Sign out, then B starts a demo in the same tab: A's socket closed at 2690 ms and B's opened at 2920 ms. B's socket got no frame of A's order after a later transition.
- (b) Another account signs in on the same slot from a second tab: A's socket closed before B's opened, and B received nothing of A's order.
- (c) The session ends by itself (the event's fetch answers 401 and the refresh is refused): one refresh request, then the socket closed 46 ms after the event.

**Expiry with two tabs, refresh loops, restart and floods:**
- Two tabs of one slot at a real expiry: both sockets were closed at the same moment, both came back with **one** refresh between them, and both showed the next transition after 87 and 141 ms (`17-expiry-long-rerun.log`).
- With every handshake answered `UNAUTHENTICATED`: 1 retry at load, then 0 refreshes in 60 s.
- API killed for 30 s: 7 reconnect attempts and 0 order fetches. After the restart the socket rejoined in 3.2 s, the page fetched once on connect, and the next transition showed after 213 ms (`24-api-restart.log`).
- Eleven `order.updated` in about 100 ms: 11 fetches (each cancels the one before), ending on the server's PREPARING with no error, empty or loading state in between.
- Events that do not parse (a 4th field, a bad status, id or `at`, another event name, a bare payload), or that name another order: 0 fetches.
- Two transitions 10 ms apart, with their events delivered newest first: the page ends on OUT_FOR_DELIVERY (`19-events.log`).

**`npm run dev`** (`logs/26-*.log`): the order page shows Preparing 156 ms after the transition, through the dev proxy, and Vite's HMR sockets connect (`{"type":"connected"}`).

**Production:** nothing in this PR assumes a shared origin. The hub connects to `VITE_API_ORIGIN` + `/rt` on path `/api/v1/socket.io`, so in production it reaches the API host cross-origin, through the tunnel. PR 21a must pass that path's WebSocket upgrade, and the web origin must be in `WEB_ORIGINS`.

**Packages** (`logs/04-lockfile-diff.log`):
- `apps/api`: `@nestjs/websockets` and `@nestjs/platform-socket.io` 12.6.3 (= `@nestjs/core`) and `socket.io` 4.8.4 (= what `@nestjs/platform-socket.io` pins), plus `socket.io-client` 4.8.4 as a dev dependency.
- `apps/web`: `socket.io-client` 4.8.4.
- All exact; no fifth name.
- The lockfile changes only those packages and their own dependencies: 23 entries added, 0 removed, and the only changed entries are the `apps/api` and `apps/web` manifests. There is one `ws` (8.23.1) and one `socket.io`, and no added entry has an install script.
- The overrides are `effect` (unchanged) and exactly `engine.io-client.ws = 8.23.1`.
- `ws` is Node-only: engine.io-client's `browser` field maps its WebSocket transport to the native browser one, and the built bundle has no `ws` code. The gateway tests' Node client runs through `ws` 8.23.1 (`npm ls`: `engine.io-client → ws@8.23.1 overridden`).
- The bundle is 569,519 bytes (gzip 171,888), consistent with the body.

**Cost of one signed-in visitor** (`logs/22-cost.log`):
- 200 sockets: +6.5 MB RSS.
- 1,000 `order.watch` a second on one socket for 5 s: all answered, about 30% of one core (averaged over 8 s), one database count each; a concurrent `GET /orders/:id` stayed at 6–10 ms.

### Breaks (mine, none of the author's fourteen)

Each was applied alone in the clone, then I ran the command shown and reverted (`logs/20-mutants.log`, `logs/23-e2e-mutants.log`).

| # | Change | Command | Result |
| --- | --- | --- | --- |
| M1 | `Origin` check accepts a missing header | `vitest run --project int src/modules/realtime` | killed |
| M2 | a refresh cookie accepted in place of the token | same | killed |
| M3 | events no longer sent to `admins:real` | same | killed |
| M4 | `order.unwatch` **joins** the named room instead of leaving it | same | **survived** (11/11) |
| M4b | `order.unwatch` never leaves | same | **survived** |
| M5 | the web hands over an event without parsing it | `vitest run src/shared/realtime src/features/orders src/shared/api` (web) | killed |
| M6 | on a session change the new socket opens before the old one closes | same, and `playwright test e2e/tracking.spec.ts -g 'next visitor'` | **survived** both |
| M7 | the expiry job's `applyEvent` does not publish | `vitest run --project int test/orders/order-events` | killed |
| M8 | a handler added to the gateway, not to `SOCKET_EVENT_POLICIES` | `vitest run --project int src/modules/realtime` | killed |
| M9 | the guard's `ws` branch widened to `http` too | `vitest run --project int test/authz src/modules/http` and the unit tests | killed by both |
| M10 | the hub sends a token after its session ended (both checks removed) | web vitest | killed |
| M10b | only the socket-identity check kept | web vitest | survived, equivalent: `follow()` closes the socket synchronously on any user change |
| M11 | the page fetches on the first connection only | web vitest | killed |
| M12 | the expiry timer never cleared | int realtime | **survived** |
| M13 | an admin may watch only its write scope | int realtime | killed |
| M14 | the handshake also takes `query.token` | int realtime | **survived** |
| M15 | the expiry disconnect fires 60 s late | int realtime | killed |

Departures checked by breaking them:
- 7.1: without the guard's `ws` branch, 4 gateway tests fail ("The route declares no policy"), so the change is needed. I found no smaller way: a policy on the gateway would make the guard read a socket as an HTTP request.
- 7.2: with `@MessageBody()` in place of `@Unparsed()`, 4 tests fail ("@Body() needs a zodDto type"). Both handlers parse with `watchOrderSchema` first (`realtime.gateway.ts:112`, `:125`), so no message reaches a handler unparsed.
- 7.6: the author's two decision-11 changes each fail the new one-page test. Fetching again only after `ORDER_INVALID_TRANSITION` fails at `tracking.spec.ts:155` (held fetch 0, expected 1); bypassing the newer-request guard fails at `:179` (`Cancelling…` not found).
- 7.7: not fetching after `ORDER_INVALID_TRANSITION` (E3) now passes all 6 e2e tests of `orders.spec.ts` and `tracking.spec.ts`. Only the `order-cancel` unit test fails (`[true, false, false, false]`).
- A bus subscriber that throws once: see S2.

## Blockers

None.

## Should fix

**S1. The default namespace `/` accepts anonymous sockets from any Origin, and they never expire.**
- Where: `apps/api/src/modules/realtime/realtime.gateway.ts:83`. The handshake check is middleware on the `/rt` namespace only, while the Engine.IO server at `/api/v1/socket.io` also serves Socket.IO's default namespace `/`, which has no middleware.
- Shown by `node probe-main-ns.mjs api 70` (`logs/13-main-namespace.log`): 20 sockets with no token and `Origin: https://evil.example` → `{"connected":20}`; after 70 s, 20/20 still connected (past the 45 s connect timeout that bounds a bare Engine.IO connection). The handshake probe gives the same result through the web proxy.
- Why it matters: design §8 says "Anonymous sockets are not allowed", and decision 5 refuses an Origin outside `WEB_ORIGINS`. Nothing is emitted on `/` today, but:
  - any page on any site, or any script, can hold unlimited sockets on the API without an account;
  - anything later emitted to the default namespace (a gateway without `namespace`, or a server-wide `emit`) would reach them.
- Fix: in `afterInit`, refuse the default namespace, for example `namespace.server.of('/').use((_socket, next) => { next(refusal('FORBIDDEN')); })`. Or check `Origin` once at the Engine.IO level (`allowRequest`). Add a test that `/` with and without a token is refused.

**S2. A bus subscriber that throws takes the whole API down, after the change has committed.**
- Where: `OrderEvents.publish` (`apps/api/src/common/order-events.ts:21`) calls `Subject.next` synchronously. rxjs 7 reports a subscriber's error by rethrowing it in a `setTimeout` (`reportUnhandledError`), which is an uncaught exception, and the API sets no handler.
- Shown by: I made the gateway's subscriber throw once and started that build on a spare port (`logs/21-throwing-subscriber.log`). The `POST /orders` whose publish threw failed with `UND_ERR_SOCKET` after 115 ms although its order was committed (1 row), the API process exited, and every socket dropped, so no later event was delivered.
- What happens at boot and shutdown: the gateway subscribes in `afterInit`, during `registerModules`, before the expiry scheduler starts in `onApplicationBootstrap`. After `onModuleDestroy` the `Subject` has no subscriber, so a late publish does nothing.
- Why it matters: today's only subscriber is unlikely to throw. But PR 14 and PR 17 build on this bus and this gateway, and one bad subscriber would turn a committed write into a dropped request and a process restart for everyone.
- Fix: have the bus catch, per subscriber, and log, for example a `subscribe(handler)` on `OrderEvents` that wraps the handler in `try/catch` with the Nest `Logger`. Add a test where a subscriber throws, the request still answers 2xx, and the next event is still delivered.

**S3. `order.unwatch`'s effect is untested: a gateway whose `unwatch` joins the named room passes every test.**
- Where: `realtime.gateway.ts:127`; the matrix row is `realtime.gateway.int.test.ts:313`, checked at `:329`.
- Shown by M4 (`socket.join` in place of `socket.leave`): `vitest run --project int src/modules/realtime` exits 0, 11/11. M4b (never leave) also survives.
- Why it matters: with M4 any customer could follow any order, which is exactly what decision 6 forbids. The closed table (decision 7) checks only the acks, so it cannot see a handler that answers OK and joins a room. PR 17 will add rows to the same table.
- Fix: in the matrix, after each row, transition the order and assert which callers received the event, or assert the server socket's `rooms` after each message.

**S4. Decision 5's "the handshake token and only that" is not pinned for the query string.**
- Where: `realtime.gateway.ts:137`; the test is `realtime.gateway.int.test.ts:156`.
- Shown by M14 (the gateway also reads `socket.handshake.query.token`): 11/11 pass. The test covers the cookie and the bearer header only.
- Why it matters: a token in the URL ends up in proxy and access logs.
- Fix: add a handshake with `query: { token }` and no `auth` to the refused cases.

**S5. Decision 9's order ("closes the old session's socket before the new one opens") is not pinned, though the test's title says it is.**
- Where: `apps/web/src/shared/realtime/realtime.test.ts:236`.
- Shown by M6 (create the new socket, then close the old): the web unit tests pass 62/62 and `tracking.spec.ts -g 'next visitor'` passes. The test's own listener runs after the hub's listener, so it sees the old socket closed whatever the order.
- Fix: have the fake `io()` record, at creation, whether every earlier socket is already closed, and assert that.

## Notes

**N1. A cancel conflict followed by the order's event can end on a contradictory notice.**
- What happens: when `order.updated` arrives while the page is fetching after a `409 ORDER_CONFLICT`, `followOrder`'s `cancelQueries` (`apps/web/src/features/orders/order-live.ts:21`) cancels the cancel flow's `order.refetch()` (`OrderPage.tsx:225`). That refetch resolves with the reverted data (PLACED), so `afterRefetch` keeps "We could not confirm that the order was cancelled. Try again." The page then shows Preparing with no Cancel button and that notice.
- Shown by `logs/19-events.log` (E). With no event (E2), the same flow ends on "This order can no longer be cancelled."
- It is rare: the event usually arrives before the 409. There is no lost data, no loop and no empty state.
- Fix if wanted: in `confirm`, ignore a refetch that did not complete, or skip the cancel in `followOrder` when the query already has data.

**N2. CodeRabbit's sign-out race, reproduced at a real expiry** (`logs/17-expiry-long.log`, L3).
- What happened: the socket's refresh reached the server (200), and I held its answer. Sign out completed (204) and "Try the demo" showed. When the held answer arrived, the tab signed in again as A and showed A's order.
- This path is on `main`: `rotate` → `startSession` adopts the session without checking that a logout happened meanwhile (`apps/web/src/shared/api/client.ts:164`), and any request-started refresh can take it.
- The socket adds one automatic refresh per token expiry, with no user action. The race still needs the refresh's answer to arrive after logout's, which the server's family lock makes unusual (logout waits for the rotation). Because logout revokes the family, the reopened view lasts at most 15 minutes.
- The PR does not widen it in decision 13's sense: a token read for one session is never sent on another's socket (M10 killed). It belongs to the N6 follow-up: bind a refresh's completion to the session that started it.

**N3. CodeRabbit's network-error point, measured** (`logs/17-expiry-long-rerun.log`, L2).
- When the refresh after an expiry fails on the network, `realtime.ts:55`–`62` never calls `send`. The socket stayed silent for 47 s, until the server's 45 s connect timeout.
- A real transition 5 s into that window showed only 41 s later, and the page showed the old status as current, with no indicator, meanwhile.
- Fix if wanted: on a token failure, disconnect and reconnect after a short back-off.

**N4. No per-visitor limit on sockets or `order.watch`.** The cost is small (see "Cost of one signed-in visitor" above). The web never sends `order.watch`, so for now it is surface without a caller. PR 14 and PR 17 should put a rate limit on it when they use it, as §8 does for `chat.send`.

**N5. Clearing the expiry timer is correct but not pinned.** M12 survives. `realtime.gateway.ts:103` matters because the web opens a new socket on each order page it mounts.

**N6. Decision 11 asked for an answer to CodeRabbit's note on #50's `order-cancel.ts:39`.** I found none in the body, the comments or the commits. Derived from §5.4 and the code, the answer is no:
- `ORDER_INVALID_TRANSITION` comes only from `canTransition` on the status read in the same `applyEvent` call (`apps/api/src/modules/orders/orders.service.ts:123`).
- An owner may cancel from AWAITING_PAYMENT and PLACED.
- A payment-rule failure is a plain `Error` (500).
- Statuses only move forward, so an order that was not cancellable never becomes cancellable again.

So "a refusal followed by a fetched PLACED" cannot come from the server, and `order-cancel.ts` needs no change. The PR did not touch timeline ordering or the `${viewer}:${orderId}` remount key, so their pins are n/a.

**N7. PR 12's e2e tests, compared assertion by assertion.**
- "Kitchen started meanwhile" keeps every old assertion: the 409, the notice, `data-status` PREPARING, the "Preparing" text, and no cancel controls. It now holds the cancel while the admin moves the order, because the event alone would hide Cancel. The status it checks now comes from the socket, so this test no longer pins the fetch after `ORDER_INVALID_TRANSITION` (E3 above). The unit test on `orderMovedUnderneath` and the new CONFLICT e2e still do.
- In "next visitor", `seen` changed from `toBe(1)` to `toBeGreaterThanOrEqual(1)`, because the socket's fetch on connect can be held too. It still asserts that nothing of Alice shows while the order fetch is held.

**N8. Departure 7.5:** a missing Origin is refused. So PR 17's "two small Node socket clients" and any health probe must send an allowed `Origin` header. Worth one line in PR 17's brief.

**N9. Size and the body's figures.**
- 1,901 changed lines without the lockfile at the head (598 production, 1,303 tests); the body's 1,887 and 262 were counted at 72e64f5.
- I read all of the production code and the tests in full.
- The author's split (API, then web) would have given two PRs of about 1,000 and 900 lines, each easier to review and still over the 600 target.

**N10. For the coordinator, not against the PR:** the two new test files (`realtime.gateway.int.test.ts` and `shared/realtime/realtime.test.ts`) fall to a general feature label in the report map, which is outside this section.

The scope reasons hold:
- A test under `src/modules/orders/` may not import `payments` (the boundary rule covers every file there, tests included).
- The guard and raw-param changes are needed (7.1, 7.2).
- `order-watch-scope.ts` in `orders` follows decision 2: the module that owns the rule implements the `common/` interface, and `EDGES` is unchanged.

Every added comment is a doc comment on an exported symbol, or a vendor rule with its link (`realtime.gateway.ts:53`, `vite.config.ts:10`).

## Not verified

- Production routing (PR 21a): there is no tunnel here.
- Browsers other than Chromium.
- The sign-out race and the network-error stall under natural timing. I forced both, with a held response and an aborted request, at a real token expiry.
- A transaction failing at commit for the four `applyEvent` callers other than the admin transition. The author's trigger test covers the admin transition and placement, and all four share the one publish after `$transaction`.
- The advisory GHSA-37g9-w4hg-h9qr itself. `npm audit` is clean with the override; I did not test `ws` 8.21 without it.

```json
{
  "verdict": "pass with conditions",
  "commit": "71bda5dd026861c379b28e5bed65d599fa57e924",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The default namespace / accepts anonymous sockets from any Origin, and they never expire",
      "evidence": [
        { "file": "apps/api/src/modules/realtime/realtime.gateway.ts", "line": 83 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/50a6c3e9d691b19c9ac4e288b621200d580de4b4/pr/52/71bda5d/review-20261207T172838Z/logs/13-main-namespace.log" }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "A bus subscriber that throws takes the API process down after the change committed",
      "evidence": [
        { "file": "apps/api/src/common/order-events.ts", "line": 21 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/50a6c3e9d691b19c9ac4e288b621200d580de4b4/pr/52/71bda5d/review-20261207T172838Z/logs/21-throwing-subscriber.log" }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "order.unwatch joining the named room passes every test (M4, M4b)",
      "evidence": [
        { "file": "apps/api/src/modules/realtime/realtime.gateway.int.test.ts", "line": 329 },
        { "command": "vitest run --project int src/modules/realtime (with socket.join in unwatch)", "output": "exit 0, Tests 11 passed (11)" }
      ]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "A handshake token taken from the query string passes every test (M14)",
      "evidence": [
        { "file": "apps/api/src/modules/realtime/realtime.gateway.int.test.ts", "line": 156 },
        { "command": "vitest run --project int src/modules/realtime (gateway also reads handshake.query.token)", "output": "exit 0, Tests 11 passed (11)" }
      ]
    },
    {
      "id": "S5",
      "severity": "should-fix",
      "title": "Opening the new socket before closing the old one passes the unit and e2e tests (M6)",
      "evidence": [
        { "file": "apps/web/src/shared/realtime/realtime.test.ts", "line": 236 },
        { "command": "vitest run src/shared/realtime src/features/orders src/shared/api; playwright test e2e/tracking.spec.ts -g 'next visitor' (with M6)", "output": "exit 0, Tests 62 passed (62); 1 passed" }
      ]
    },
    { "id": "N1", "severity": "note", "title": "An event during the fetch after ORDER_CONFLICT leaves a 'Try again' notice with no Cancel button", "evidence": [{ "file": "apps/web/src/features/orders/order-live.ts", "line": 21 }] },
    { "id": "N2", "severity": "note", "title": "A socket-started refresh answered after sign-out signs the tab in again; the path is on main (N6 follow-up)", "evidence": [{ "file": "apps/web/src/shared/api/client.ts", "line": 164 }] },
    { "id": "N3", "severity": "note", "title": "A network error on the token after expiry leaves the socket silent for 47 s", "evidence": [{ "file": "apps/web/src/shared/realtime/realtime.ts", "line": 62 }] },
    { "id": "N4", "severity": "note", "title": "No per-visitor limit on sockets or order.watch (small measured cost)", "evidence": [] },
    { "id": "N5", "severity": "note", "title": "Clearing the expiry timer is correct but unpinned (M12)", "evidence": [{ "file": "apps/api/src/modules/realtime/realtime.gateway.ts", "line": 103 }] },
    { "id": "N6", "severity": "note", "title": "No answer to CodeRabbit's order-cancel.ts:39 note; derived answer: no server path, no change needed", "evidence": [{ "file": "apps/api/src/modules/orders/orders.service.ts", "line": 123 }] },
    { "id": "N7", "severity": "note", "title": "PR 12's kitchen e2e no longer pins the fetch after ORDER_INVALID_TRANSITION; a unit test still does", "evidence": [] },
    { "id": "N8", "severity": "note", "title": "Node socket clients (PR 17) must send an allowed Origin", "evidence": [] },
    { "id": "N9", "severity": "note", "title": "1,901 changed lines without the lockfile; body figures counted at 72e64f5", "evidence": [] },
    { "id": "N10", "severity": "note", "title": "Coordinator: two new test files fall to a general label in the report map", "evidence": [] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope exit 0; the 16 paths outside section 13 are each named under ## Scope, and the reasons hold (boundary rule on tests under src/modules, guard and raw param needed per D1 and D2)" },
    "tests_added": { "result": "pass", "reason": "gateway int test, publish int test, web hub, order-live and client unit tests, and tracking.spec.ts cover the new behaviour" },
    "failing_first": { "result": "pass", "reason": "the author's breaks table shows each new test failing on its break; I made 11 of my 17 mutants and the author's two decision-11 changes fail them" },
    "no_comments": { "result": "pass", "reason": "every added comment is a doc comment on an exported symbol or a vendor rule with its link" },
    "no_secrets": { "result": "pass", "reason": "gitleaks on the 8 commits finds nothing; the per-commit scan finds only a loopback, TEST-NET, evil.example and localhost:5173 in test code" },
    "live_scenario": { "result": "pass", "reason": "the plan's scenario at the head: Preparing shown 75 ms after the admin call with no navigation, and /rt without a token refused directly and through the proxy" }
  }
}
```

Verdict: pass with conditions

