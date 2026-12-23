# Live scenario, plan PR 20, with no model key, on head eb15c73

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
| The 4th request in a minute shows the rate-limit message | 429 and the message | statuses 200, 200, 200, 429; status line "You have asked for suggestions too often. Wait a minute, then ask again; there is a daily limit too. Your choices are kept." (05-fourth-request.json) | pass |
| Outbound connections of the API | 0 | 6 `connect()` calls, all to this checkout's Postgres on 127.0.0.1; 0 `sendto()` with an address (no DNS) (09-outbound.txt) | pass |

## Item 2: a catalog changed after the page loaded (06-catalog-changed.json)

The five proteins were archived in this checkout's database before the builder loaded, so the page
loaded with 0 protein rows; they were restored after it loaded, then 700 kcal was asked for. The
fallback's three cards each name a protein the page did not know.

| | This head | `main`'s web build, same steps (main-contrast/) |
| --- | --- | --- |
| `/api/v1/ingredients` reads after the answer | 1 | 0 |
| Card rows | "Sushi rice ×2, Salmon, Ponzu ×2"; "Brown rice, Shrimp ×2, Tofu ×2, Ponzu ×2"; "Sushi rice, Tuna ×2, Avocado ×2, Ponzu ×2" | the same rows without the protein: "Sushi rice ×2, Ponzu ×2"; "Brown rice, Ponzu ×2"; "Sushi rice, Avocado ×2, Ponzu ×2" |
| Status line, as the live region changed | "Finding bowls…", "Suggestions for 700 kcal: 3" | the same |
| After "Use this bowl" on the first card | builder total 700, 0 unknown-ingredient lines, "Add to cart" enabled | no total; "An ingredient is no longer on the menu. Remove it." and "Pick 1 protein"; 1 unknown-ingredient line; "Add to cart" disabled |

A card that still names an unknown ingredient after the re-read cannot be produced with the real
API (the solver and `/ingredients` read the same active rows), so that path is covered by the unit
test and e2e test 4 with a stubbed answer, not here.

## Item 3: an answer that arrives while the panel is closed (07-closed-answer.json)

The suggestions request was held 2 s in the browser (`route.continue()` after 2 s, the API's real
answer). "Show suggestions" was pressed and the panel closed at once. Read from the page's own
markup and Playwright's ARIA snapshot; no screen reader was run.

| Moment | `aria-expanded` | Status region | In the ARIA snapshot of the panel |
| --- | --- | --- | --- |
| Closed, waiting | false | `<p role="status" data-answer="loading" class="sr-only">Finding bowls…</p>` | `status: Finding bowls…` |
| Closed, answer arrived | false | `<p role="status" data-answer="answered" class="sr-only">Suggestions for 600 kcal: 3</p>` | `status: "Suggestions for 600 kcal: 3"` |
| Reopened | true | `<p role="status" data-answer="answered" class="font-semibold">Suggestions for 600 kcal: 3</p>`, 3 cards | |

Text changes of the region (MutationObserver): "Finding bowls…" at 47 ms (panel open), "Suggestions
for 600 kcal: 3" at 2090 ms (panel closed); none when the panel reopened.

Overall: **pass**. Teardown: the API, its strace and both previews were stopped by pid; both ports
free (08-teardown.txt).
