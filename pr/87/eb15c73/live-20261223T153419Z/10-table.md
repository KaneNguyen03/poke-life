# Live scenario of plan PR 20 on #87's head eb15c73 (merged with main 1d84330: same tree), no model key

`npm run db:reset` (01-db-reset.txt), the built API under strace with `ANTHROPIC_API_KEY=` and no other
`ANTHROPIC_*` variable (log line `ai_fallback_only reason=ANTHROPIC_API_KEY_not_set`), the built web
under `vite preview`. Steps: `probes/live.mjs` (02-scenario.json, screenshots 03-05).

| Condition (plan PR 20, Live) | Expected | Actual | Result |
| --- | --- | --- | --- |
| Ask for 700 kcal, the first card's kcal | within 660-740 | 700 (answer 700, 700, 700; source fallback) | pass |
| Use the first card: builder total equals the card's kcal | 700 kcal | "700 kcal" | pass |
| Order it: admin `totalKcal` | 700 | 700 (GET /admin/orders?status=PLACED, 200) | pass |
| The 4th request in a minute shows the rate-limit message | 429 and the message | statuses 200, 200, 200, 429; status line "You have asked for suggestions too often. Wait a minute, then ask again; there is a daily limit too. Your choices are kept." | pass |
| API outbound connections (whole session, all probes) | 0 | 72 connect() calls, all to this checkout's Postgres on 127.0.0.1; 0 sendto() | pass |

Overall: pass.

## N2 with a real catalog change (20-n2-*.json, 20/21 screenshots)

The 5 PROTEIN ingredients archived in the database before the builder loads (15 rows shown), restored
after; then a 650 kcal ask.

| | main 1d84330 | head eb15c73 |
| --- | --- | --- |
| GET /ingredients after the answer | 0 | 1 |
| POST /ai/bowl-suggestions | 1 | 1 |
| Status said | "Finding bowls…", "Suggestions for 650 kcal: 3" | the same |
| First card's row | "Brown rice", "Ponzu ×2" (tuna ×3 missing) | "Brown rice", "Tuna ×3", "Ponzu ×2" |
| Builder after "Use this bowl" | rows brown-rice 1, ponzu 2; "An ingredient is no longer on the menu. Remove it."; no kcal; "Add to cart" disabled | rows brown-rice 1, tuna 3, ponzu 2; 650 kcal; no unknown line; "Add to cart" enabled |
| Ordinary ask, no catalog change: GET /ingredients on load / after the answer | 1 / 0 | 1 / 0 |
