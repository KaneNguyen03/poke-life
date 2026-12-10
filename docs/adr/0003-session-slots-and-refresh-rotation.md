# 0003. Two session slots per browser, and a refresh token that rotates on every use

- **Status:** Accepted, 2026-11-29 (design approved, [decision 7](../decisions.md)); built in
  plan PR 4b (#25) and, on the web, plan PR 9a (#32)

## Context

The demo shows a customer view and an admin view side by side in one browser (design §6.5). One
cookie per browser would let the second sign-in replace the first. v1 kept both tokens in
`localStorage` (v1 inventory S6), and its logout cleared every user's refresh token instead of the
caller's (S2).

## Decision

A browser holds up to two independent sessions, `customer` and `admin`, each in its own
`httpOnly` refresh cookie (`poke_rt_customer`, `poke_rt_admin`) scoped to `/api/v1/auth`. The
slot of a tab follows from its route (`/admin/*` is `admin`), and the auth routes take
`X-Poke-Slot` and touch only that slot's cookie; a slot accepts only its role. The access token is
a 15-minute JWT kept in memory. The refresh token is stored as a hash, and every refresh replaces
it: a replaced token presented within 10 seconds gets `409 REFRESH_RACE` and is left alone, and one
presented later is reuse, which revokes the whole family (`401 REFRESH_REUSED`). The web serialises
refreshes per slot with a Web Lock and hands the new token to the slot's other tabs over a
`BroadcastChannel`.

## Consequences

- A role change or a revocation blocks the next refresh; an access token already issued stays
  valid until it expires, at most 15 minutes later.
- A lost rotate response signs that slot out after the grace window; the design accepts it.
- The socket uses the access token of its own tab, so it follows the same slot
  ([0006](0006-socket-authenticated-by-handshake-token.md)).
- Web and API must share one registrable domain for the `SameSite=Lax` cookie to be sent, which
  constrains where the web is hosted ([0009](0009-web-on-cloudflare-pages-api-behind-tunnel.md)).

## Links

- [v2 design](../v2-design.md#62-authentication) §6.2
- [Architecture: a demo visitor's sandbox](../architecture.md#flow-3-a-demo-visitors-sandbox-and-its-two-session-slots)
- Pull requests #25 (plan PR 4b) and #32 (plan PR 9a)
