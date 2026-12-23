# Closing re-review of #87 at 5086f15 (merged with main 1d84330: same tree), no model key

`npm run db:reset` (01), the built API under strace with `ANTHROPIC_API_KEY=` and no other `ANTHROPIC_*`
variable (07: `ai_fallback_only reason=ANTHROPIC_API_KEY_not_set`), the built web under `vite preview`.

## Plan PR 20's live scenario (probes/live.mjs)

| Condition | Expected | Actual | Result |
| --- | --- | --- | --- |
| 700 kcal: the first card's kcal | 660-740 | 700 (answer 700, 700, 700; fallback) | pass |
| Builder total after "Use this bowl" | the card's kcal | 700 kcal | pass |
| Admin `totalKcal` of the order | 700 | 700 | pass |
| 4th request in a minute | 429 and the message | 200, 200, 200, 429; the rate-limit message | pass |
| API outbound connections, whole session | 0 | 15 connect(), all to this checkout's Postgres on 127.0.0.1; 0 sendto() (06) | pass |

## B1: the builder's first GET /ingredients held, "Show suggestions" pressed during the hold (20-b1-head.json)

| Hold : press | Answer shown | Said | Cards (items each) | Builder rows | Reads |
| --- | --- | --- | --- | --- | --- |
| 5 s : 0.3 s | 5.19 s | Finding bowls…, Suggestions for 600 kcal: 3 | 3 (3, 4, 4) | 20 | 1 |
| 5 s : 0.5 s | 5.16 s | the same | 3 (3, 4, 4) | 20 | 1 |
| 8 s : 0.3 s | 8.12 s | the same | 3 (3, 4, 4) | 20 | 1 |
| 8 s : 0.5 s | 8.14 s | the same | 3 (3, 4, 4) | 20 | 1 |
| 5 s : 2.0 s / 4.0 s / 4.8 s | 5.17-5.19 s | the same | 3 (3, 4, 4) | 20 | 1 |
| 8 s : 4.0 s / 7.6 s | 8.13-8.19 s | the same | 3 (3, 4, 4) | 20 | 1 |
| 5 s : 6.0 s (after the hold) | 6.33 s | the same | 3 (3, 4, 4) | 20 | 1 |

Nothing stuck: "Loading the ingredients…" gone at the end in every case.

## X2, a mutant the tests do not catch (20-b1-x2.json)

The re-read skipped while the page has no list (`catalog.data !== undefined &&` added to the condition): with
holds of 5 s and 8 s, the panel says "No bowl on the menu fits 600 kcal with this diet right now. Try another
target or diet." at 0.5-0.8 s, then "Suggestions for 600 kcal: 3" after the hold. The final state is the same
(3 cards, 20 rows), and all 27 unit and 8 e2e tests pass.
