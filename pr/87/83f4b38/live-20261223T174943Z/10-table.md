# Re-review of #87 at 83f4b38 (merged with main 1d84330: same tree), no model key

`npm run db:reset` (01), the built API under strace with `ANTHROPIC_API_KEY=` and no other `ANTHROPIC_*`
variable (07: `ai_fallback_only reason=ANTHROPIC_API_KEY_not_set`), the built web under `vite preview`.

## Plan PR 20's live scenario (`probes/live.mjs`)

| Condition | Expected | Actual | Result |
| --- | --- | --- | --- |
| 700 kcal: the first card's kcal | 660-740 | 700 (answer 700, 700, 700; fallback) | pass |
| Builder total after "Use this bowl" | the card's kcal | 700 kcal | pass |
| Admin `totalKcal` of the order | 700 | 700 | pass |
| 4th request in a minute | 429 and the message | 200, 200, 200, 429; the rate-limit message | pass |
| API outbound connections, whole session | 0 | 29 connect(), all to this checkout's Postgres on 127.0.0.1; 0 sendto() (06) | pass |

## N2 with a real catalog change (20-n2-head.json)

5 proteins archived before the builder loads (15 rows), restored after; a 650 kcal ask: 1 POST, 1 GET
/ingredients, 3 cards whole, builder 650 kcal with tuna 3, no unknown line, "Add to cart" enabled. An
ordinary ask: 0 extra reads. Same as at eb15c73.

## The re-read's bound (30-bound-*.json; the browser's network routed)

| Case | Result |
| --- | --- |
| Re-read takes 2.9 s (twice) | answer at 3.05 s, both cards whole, builder knows the ingredient |
| Re-read takes 3.1 s (twice) | answer at 3.07-3.12 s, the card with the new ingredient dropped, builder does not know it |
| Re-read hangs 5 s, then answers | answer at 3.09 s; the request is not aborted (it finishes at 5.5 s); the late list changes nothing (cards and builder as before); next press goes through |
| Presses during a failing, hanging, 2 s re-read, with the panel closed, with the target moved | no POST during the re-read; the next press after it goes through; each status said once |
| Page left during a hanging re-read, then back | the next press goes through |
| The builder's own first GET /ingredients takes 5 s or 8 s; "Show suggestions" pressed at 0.2-0.5 s | head: answer at 3.3 s "No bowl on the menu fits 600 kcal…" (all three cards dropped); at 11 s and 14 s the builder still says "Loading the ingredients…" with 0 rows, although the GET finished at 5.1 s / 8.2 s; only a window focus event loads it (20 rows). eb15c73: answer at 5.3 s / 8.2 s with 3 cards, builder 20 rows |

## Read counts (40-fresh-head.json, 41-reload-head.json)

First load 1, language switch 0, leave and return 1, focus 1, ordinary ask 0; three reloads of /build: 1, 1, 1. Same as eb15c73.

## Ordinary GET /ingredients (4,911 bytes) under Chrome's network presets (50-network-presets.json)

No throttling 13-94 ms; Fast 4G 177-193 ms; Slow 4G / Fast 3G 604-659 ms; Slow 3G settings (2,000 ms latency, 400 kbps) 2,130-2,158 ms.
