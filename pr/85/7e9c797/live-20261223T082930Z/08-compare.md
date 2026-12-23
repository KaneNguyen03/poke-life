# PR 20 live scenario, keyless, head 7e9c797

| Condition (plan PR 20 and the brief) | Expected | Seen (05-browser.txt) | Result |
|---|---|---|---|
| Starts with `npm run db:reset` | exit 0 | 01-reset.txt exit=0 | pass |
| No key | fallback-only | 03-no-key.txt: `ai_fallback_only reason=ANTHROPIC_API_KEY_not_set` | pass |
| Ask for 700 kcal: first card's kcal | 660 to 740 | 700 kcal (`source: "fallback"`, 3 cards, badge on each) | pass |
| Slider by keyboard | 4 x ArrowRight from 600 gives 700 | 700 | pass |
| Use the first card: builder total equals card kcal | equal | 700 kcal = 700 kcal | pass |
| A bowl already being built (edamame) | replaced, and the panel says so | note "“Use this bowl” replaces the bowl you are building."; rows after: rice x2, salmon x1, ponzu x2 | pass |
| Order it: `totalKcal` in the admin tab | 700 | admin tab GET /admin/orders?status=PLACED: totalKcal=700 | pass |
| Empty answer (every base made unavailable, then restored) | plain message, no cards | 200; "No bowl on the menu fits 600 kcal with this diet right now. Try another target or diet."; 0 cards | pass |
| 4th request in a minute | rate-limit message | 200, 200, 200, 429; message shown; slider 600 and Vegan pressed kept; no 5th request after 3 s | pass |
| Signed-out visitor | sign-in line, no form | "Sign in or try the demo to get bowls suggested for your calorie target."; 0 sliders | pass |
| Outbound requests of the API | 0 | 0, in 4 recorded processes (06-outbound.txt); the recorder's positive control saw fetch, http.get and https.get (06b) | pass |
| Teardown | ports free | 07-teardown.txt: ports free | pass |

Scenario: pass.
