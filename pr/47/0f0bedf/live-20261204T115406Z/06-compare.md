# PR 11 live scenario: plan conditions, expected and actual

Built apps (`npm run build`), `npm run db:reset`, the API started as the harness starts it (`TRUSTED_PROXY_IPS=127.0.0.1,::1`, `dist/main.js`) and `vite preview`. Each browser context sends its own `cf-connecting-ip` (2001:db8:feed:<n>::1).

| # | Condition (plan or brief) | Expected | Actual (04-scenario.txt) | Result |
| --- | --- | --- | --- | --- |
| 1 | Plan step: rice + salmon + edamame (480 kcal) | the plan's bowl, 480 kcal | "Pick 1 sauce", Add to cart disabled: true (no total shown; the builder refuses a bowl without a sauce) | departure, as briefed |
| 2 | Sauce bowl (rice, salmon, edamame, shoyu) | 525 kcal, 100,000 ₫ | 525 kcal, 100,000 ₫ | pass |
| 3 | Checkout pre-fill in a sandbox | Demo guest, 0900 000 000, 1 Demo Street, District 1, Ho Chi Minh City, notice | the same, notice true | pass |
| 4 | Checkout total | 115,000 ₫ | 115,000 ₫ | pass |
| 5 | Simulated card, Place order | /pay/<id>, amount 115,000 ₫ | /pay/01a240a8-…ac68, 115,000 ₫ | pass |
| 6 | Pay | confirmation of the same id, PLACED, cart 0 | same id, PLACED, cart count 0 | pass |
| 7 | Open admin view | a new tab, the sandbox admin | /admin, "Signed in as Demo admin" | pass |
| 8 | Admin list `?status=PLACED`, card order | PLACED, totalKcal 525, totalVnd 115000 (the checkout total), SUCCEEDED, one CUSTOM_BOWL of 4 | 200; PLACED, SIMULATED_CARD, SUCCEEDED, 525, 115000, [[CUSTOM_BOWL, 4]] | pass |
| 9 | Cash on delivery | PLACED with no pay step | /order-placed/<id>, PLACED, /pay/ visited false, simulate calls 0 | pass |
| 10 | Admin list, cash order | PLACED, CASH_ON_DELIVERY, PENDING, 525, 115000 | 200; exactly that | pass |
| 11 | Pass condition | both orders in the admin list as described | rows 8 and 10 | **pass** |
| A1 | Reload of /pay before and after paying | payable 115,000 ₫; then paid, no Pay | payable 115,000 ₫; then "This order is paid." | pass |
| A2 | The same pages in vi | 115.000 ₫ | confirmation, checkout and pay page 115.000 ₫; decline in vi | pass |
| A3 | Second sandbox, new context: /pay/<id> and /order-placed/<id> of the first order | not found | "We cannot find this order." for both | pass |
| A4 | Signed out with a cart, sign in on /checkout as customer@dev.poke | cart kept, no address, no notice | /checkout, cart count 1, address "", notice 0 | pass |
| A5 | Shoyu +1,000 ₫ by psql with /checkout open, Place order | 116,000 ₫ shown, confirm places 116000, one key | stale shows 116,000 ₫; POST /orders 409 then 201; same key true; totalVnd 116000 | pass |

Overall: pass, with the planned departure of row 1. Teardown: both servers stopped by pid, ports free (05-teardown.txt); the shoyu price restored by psql.
