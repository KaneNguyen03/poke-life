## Why

Plan PR 13 (design §8): the order page changes status without a reload, over an authenticated socket that PR 14 (admin board) and PR 17 (chat) reuse without touching `realtime` or `orders`.

## What changed

- **API**: `/rt` gateway on `/api/v1/socket.io` (websocket only). Handshake `auth.token` checked by `AccessTokens` (no second verifier), Origin in `WEB_ORIGINS`, refusal `UNAUTHENTICATED` (refresh, retry) or `FORBIDDEN` (stop), disconnect at token expiry. Rooms `user:{id}`, `admins:{scope}` from `scopeFor(actor, 'read')`, `order:{id}` after `orders` says owner or in scope (`order.watch`/`order.unwatch` with acks, closed table `SOCKET_EVENT_POLICIES`).
- **orders** publishes each committed status change after commit, new orders included (`from: null`), on an rxjs bus in `common/`; `realtime` sends `order.updated {id, status, at}` to the order, owner and admin rooms. `EDGES` unchanged.
- **Web**: `shared/realtime` keeps one socket per tab and slot, open while signed in and subscribed, closed after the last subscriber or on any session change. The order page marks its order and the history stale on its event and on every connect.

## Scope

- `package.json`, `package-lock.json`, `apps/api/package.json`, `apps/web/package.json`: the four Socket.IO packages, and `ws` pinned to 8.23.1 under `engine.io-client` (GHSA-37g9-w4hg-h9qr; agreed by Kane).
- `apps/api/src/app.module.ts`, `packages/contracts/src/index.ts`: register `RealtimeModule`; export `socket.ts`.
- `apps/api/src/common/actor.ts`, `apps/api/src/common/order-events.ts`, `apps/api/src/common/order-watch.ts`: what crosses between `orders`, `auth` and `realtime` (decision 2).
- `apps/api/src/modules/auth/access-tokens.ts`, `apps/api/src/modules/auth/access-tokens.module.ts`: `verifyToken` adds the expiry; binds `TOKEN_VERIFIER`.
- `apps/api/src/modules/http/policy.guard.ts`: Nest runs global guards on gateway messages; a socket authenticates at its handshake.
- `apps/api/test/orders/order-events.int.test.ts`: needs the payments expiry job, which a test under `orders/` may not import.
- `apps/web/src/shared/api/client.ts`, `apps/web/src/shared/api/client.test.ts`: `accessToken(rejected?)` through the existing refresh.
- `apps/web/vite.config.ts`: `ws: true` on the `/api` proxy, which `vite preview` inherits.

## Tradeoffs

- 1887 changed lines without the lockfile: 598 production, 1289 tests. A split would be API (contracts, gateway, publish) then web (hub, order page, e2e).
- The web never sends `order.watch`: `user:{id}` already carries a customer's orders. The watch events are for PR 14/17, tested on the server.
- Bundle 526 → 570 kB (gzip 159 → 174 kB), socket.io-client.

## Blast Radius

Every status change also emits on the socket, after commit; HTTP answers are unchanged. `PolicyGuard` passes `ws` contexts. PR 21a must route `/api/v1/socket.io/` with the WebSocket upgrade.

## Verification

- Fresh clone of `72e64f5` + `main`, each step at load ≤ 4: lint, typecheck, unit (web 238, api 116, domain 191, contracts 11), build, lint, `db:reset`, `test:int` 262/262, `test:e2e` 12/12. `npm audit --omit=dev --audit-level=high` exits 0.
- Plan's unit checks in `realtime.gateway.int.test.ts` (no-token handshake refused; B cannot join A's room, sandbox 2's admin gets no sandbox-1 event; expired token disconnects, via the injected `Clock`), with origin, cookie-only, the event table × 6 callers and the 3-field payload. Publish: 4 `applyEvent` callers and a new order once after commit; a rollback at commit and a replay none.
- `tracking.spec.ts --repeat-each 10`: 30/30; Preparing shown 65–261 ms after the admin call. 13 breaks each fail their test (table in the first comment). Logs: qa-logs link to follow.
- Live (qa-logs link to follow): admin transition 200; customer tab shows Preparing 59 ms later at load 3.94, no navigation, same document, Cancel gone; `/rt` without a token refused `UNAUTHENTICATED` (a Node socket.io-client 4.8.4 script, as `wscat` is not installed). Pass.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
