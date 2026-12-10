# 0006. The socket is authenticated by the handshake's access token, and by nothing else

- **Status:** Accepted, 2026-11-29 (design approved, [decision 7](../decisions.md)); built in
  plan PR 13 (#52)

## Context

The live order page and the admin board need server pushes. A browser holds two sessions
([0003](0003-session-slots-and-refresh-rotation.md)), and the refresh cookies are scoped to
`/api/v1/auth`, so a socket cannot and should not read them. An anonymous socket would let anyone
listen to order traffic.

## Decision

Socket.IO runs on the API process, namespace `/rt` under the API's path, WebSocket transport
only. A client connects with `auth: { token: <access JWT> }`, the token of its own tab's slot. The
handshake middleware admits it only when the `Origin` is in `WEB_ORIGINS` and the token verifies;
the identity of the socket is that token's, for its whole life. The server disconnects the socket
when the token expires, and the client refreshes over HTTP and reconnects. The default namespace
refuses every handshake. Rooms are `user:{id}`, `admins:{scope}` and `order:{id}`; joining an
order room is checked by the `ORDER_WATCH_POLICY` port. The socket only notifies: `order.updated`
carries an id, a status and a time, and the page fetches the order again over HTTP.

## Consequences

- A role change or revocation reaches a socket within one access-token lifetime (15 minutes).
- No cookie, query string or socket message can change who a socket is.
- One API instance needs no Redis adapter; a second instance would (design §8).
- The web must never treat an event as data; [Architecture](../architecture.md#rules-enforced-by-nothing-today)
  lists that rule among those no check enforces.

## Links

- [v2 design](../v2-design.md#8-realtime) §8, §6.2 ("Sockets use the access token of their own tab")
- [Architecture: following an order live](../architecture.md#flow-2-following-an-order-live)
- Pull request #52 (plan PR 13), and its QA fix that refuses the default namespace
