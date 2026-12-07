# PR 13 live scenario (builder), head 56ce386

Built API (`node dist/main.js`, PORT 21639) and `vite preview` (22639), after `npm run db:reset` (01-reset.txt, exit 0).
Steps: start a demo, place a cash order, "Open admin view" (the button is on the order-placed page, so it is
clicked there, before "See this order"), keep `/orders/:id` open, move the order to Preparing with
`POST /api/v1/admin/orders/:id/transition` from the admin tab (fetch with that tab's own access token).

Run A (runA-load10/) ran at a 1-minute load of 10.46 and proves nothing about timing; run B ran at 3.94.

| Condition (plan) | Expected | Actual (run B, 05-two-tabs.txt, 12-customer-after.txt) | Result |
|---|---|---|---|
| `npm run db:reset` | exit 0 | exit=0 | pass |
| Admin call moves the order | 200, PREPARING | 200 in 29 ms, order status PREPARING | pass |
| Customer tab shows "Preparing" within 2 s | ≤ 2000 ms | "Preparing" shown 59 ms after the admin call started (load 3.94) | pass |
| No reload | same document, no navigation | marker kept: true; navigations since before: 0; same URL: true | pass |
| Cancel gone | 0 Cancel buttons | Cancel order button count: 0 | pass |
| Connection to `/rt` without a token refused | refused | `connect_error "UNAUTHENTICATED", active=false` direct to the API (06) and through the web proxy (07) | pass |

`wscat` is not installed and is not to be: the no-token check is `no-token.cjs`, using the socket.io-client 4.8.4
in the lockfile, with an allowed Origin, so the refusal is the token's.

Overall: pass.

Screenshots: 10-customer-before (Order #3, Placed, Cancel order button), 11-admin-before (admin tab, Demo admin),
12-customer-after (Preparing, timeline Placed > Preparing, no Cancel), 13-admin-after (admin tab unchanged).
05a-two-tabs-first-attempt-failed.txt: the first script looked for "Open admin view" on the order page, where it is not.
