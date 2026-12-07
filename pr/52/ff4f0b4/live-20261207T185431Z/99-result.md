# PR 13 live scenario (builder, fix round), head ff4f0b4

Fresh clone of `ff4f0b4` merged with main (25b0b9b), built by the full sequence; `npm run db:reset` (01-reset.txt, exit 0),
then the built API (`node dist/main.js`, PORT 21454) and `vite preview` (22454). "Open admin view" is clicked on the
order-placed page, before "See this order", as in the first run.

| Condition | Expected | Actual | Result |
|---|---|---|---|
| `npm run db:reset` | exit 0 | exit=0 | pass |
| Admin call moves the order | 200, PREPARING | 200 in 73 ms, PREPARING (13-admin-after.txt) | pass |
| Customer tab shows "Preparing" within 2 s | ≤ 2000 ms | 138 ms after the admin call started, load 3.96 (05-load-before.txt) | pass |
| No reload | no navigation, same document | navigations 0, same URL, marker kept (12-customer-after.txt) | pass |
| Cancel gone | 0 | 0 | pass |
| `/rt` without a token refused | refused | `connect_error "UNAUTHENTICATED", active=false`, direct (06) and through the web proxy (07) | pass |
| `/` refused (QA S1) | refused, nothing kept | no token / valid token / `Origin: https://evil.example`: each `refused FORBIDDEN`, `connected=false` 2 s later, direct (08) and through the web proxy (09) | pass |

`wscat` is not installed and is not to be: the checks use socket.io-client 4.8.4 from the lockfile.

Overall: pass.

Screenshots (PNG, listed in not-kept.txt by save-log.sh): 10-customer-before (Order #1, Placed, Cancel order),
11-admin-before (admin tab), 12-customer-after (Preparing, timeline Placed > Preparing, no Cancel), 13-admin-after.
