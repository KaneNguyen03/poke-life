# Live run on dd7ba73: the plan's scenario once, and the review's I3 and I3b

Built apps (`npm run db:reset`, `npm run build`), the API as the harness starts it (`TRUSTED_PROXY_IPS=127.0.0.1,::1`, `dist/main.js`) and `vite preview`; one sandbox, one browser context with its own `cf-connecting-ip`.

| # | Condition | Expected | Actual (04-scenario.txt) | Result |
| --- | --- | --- | --- | --- |
| L02 | sauce bowl (the briefed departure from the plan's 480 kcal) | 525 kcal, 100,000 ₫; checkout 115,000 ₫ | 525 kcal, 100,000 ₫; 115,000 ₫ | pass |
| L03–L04 | card, Place order, Pay | /pay/<id> 115,000 ₫, then /order-placed/<id> PLACED, cart 0 | as expected | pass |
| L06 | cash | PLACED, no pay step, cart 0, stored empty cart | one POST /orders, PLACED, cart 0, `{"state":{"lines":[]},"version":1}` | pass |
| L07 | admin list `?status=PLACED` from the admin tab | card: PLACED, SIMULATED_CARD, SUCCEEDED, 525, 115000, one CUSTOM_BOWL of 4; cash: PLACED, CASH_ON_DELIVERY, PENDING, 525, 115000 | exactly that | pass |
| I3 | first POST committed (201), the browser got a 502 HTML page; Place order again | the same key, one order | message shown; second press: 2 POSTs, same key true; orders 2 -> 3 | pass |
| I3b | first POST committed (201), the browser got a 500 INTERNAL problem; Place order again | the same key, one order | message shown; second press: 2 POSTs, same key true; orders 3 -> 4 | pass |

On 4ff6693 the reviewer saw keys k1 -> k2 and two orders for I3 and I3b; `02-red-e2e-at-4ff6693.txt` in the fix folder shows the same with the e2e test (`Expected: 1`, `Received: 2`).

Overall: pass. Teardown: both servers stopped by pid, ports free (05-teardown.txt).
