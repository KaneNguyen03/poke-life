# Live scenario, plan PR 20, with no model key, on head 83f4b38

The API was this head's build, started with `ANTHROPIC_API_KEY=''` and every `ANTHROPIC_*` variable
removed (it logged `ai_fallback_only reason=ANTHROPIC_API_KEY_not_set`), under
`strace -f -e trace=connect,sendto`. The web was this head's build under `vite preview`.
`npm run db:reset` first (01-reset.txt, exit 0).

| Condition | Expected | Actual | Result |
| --- | --- | --- | --- |
| Demo started, target 700 | 201, 700 | 201, slider 700 (03-700-card.json) | pass |
| First card's kcal within 660-740 | 660 ≤ kcal ≤ 740 | 700 ("Salmon bowl"; cards 700, 700, 700; source fallback) | pass |
| Builder total after "Use this bowl" equals the card's | equal | card 700, builder 700 | pass |
| Ordering it shows that `totalKcal` in the admin tab | 700 | `GET /api/v1/admin/orders?status=PLACED` from the admin tab: 200, `totalKcal` 700 (04-admin-total.json) | pass |
| The 4th request in a minute shows the rate-limit message | 429 and the message | 200, 200, 200, 429; "You have asked for suggestions too often. Wait a minute, then ask again; there is a daily limit too. Your choices are kept." (05-fourth-request.json) | pass |
| Outbound connections of the API | 0 | 9 `connect()` calls, all to this checkout's Postgres on 127.0.0.1; 0 `sendto()` with an address (09-outbound.txt) | pass |

## A catalog changed after the page loaded (06-catalog-changed.json)

The five proteins were archived before the builder loaded (0 protein rows on the page) and restored
after it loaded; then 700 kcal was asked for. One `/api/v1/ingredients` read after the answer; the
three cards whole ("Sushi rice ×2, Salmon, Ponzu ×2"; "Brown rice, Shrimp ×2, Tofu ×2, Ponzu ×2";
"Sushi rice, Tuna ×2, Avocado ×2, Ponzu ×2"); the live region said "Finding bowls…", "Suggestions
for 700 kcal: 3"; after "Use this bowl": builder 700, 0 unknown-ingredient lines, "Add to cart" on.

## The re-read's bound (11-reread-limit.json)

The real API's answer at 700 kcal, its third card replaced in the browser by one that names an
unknown ingredient; the re-read routed to fail (connection reset) or to hang.

| Re-read | `/ingredients` requests | Answer shown after it arrived | Said | Cards |
| --- | --- | --- | --- | --- |
| fails | 1 | 30 ms | "Finding bowls…", "Suggestions for 700 kcal: 2" | Salmon bowl, Shrimp & Tofu bowl |
| hangs | 1 | 3,007 ms | "Finding bowls…", "Suggestions for 700 kcal: 2" | Salmon bowl, Shrimp & Tofu bowl |

## An answer that arrives while the panel is closed (07-closed-answer.json)

The request was held 2 s in the browser; "Show suggestions" pressed and the panel closed at once.
Read from the page's markup and Playwright's ARIA snapshot; no screen reader was run.

| Moment | Status region | In the panel's ARIA snapshot |
| --- | --- | --- |
| Closed, waiting | `<p role="status" data-answer="loading" class="sr-only">Finding bowls…</p>` | `status: Finding bowls…` |
| Closed, answer arrived (2,076 ms) | `<p role="status" data-answer="answered" class="sr-only">Suggestions for 600 kcal: 3</p>` | `status: "Suggestions for 600 kcal: 3"` |
| Reopened, 3 cards | `<p role="status" data-answer="answered" class="font-semibold">…</p>`, no text change | |

Overall: **pass**. The API, its strace and the preview were stopped by pid; both ports free.
