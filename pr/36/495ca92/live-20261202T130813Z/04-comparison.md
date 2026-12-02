# PR 9b live scenario: comparison (head 495ca92, one Chromium context, headless)

Steps: `npm run db:reset` (01-db-reset.txt), `npm run dev`, readyz (02-readyz.txt), then
`node live.mjs` (03-live-run.txt; full log live-steps.txt; every /api response with its request's
x-poke-slot in live-api-responses.txt; the API's own GET /api/v1/products in live-api-products.txt).

| Pass condition | Expected | Actual | Result |
| --- | --- | --- | --- |
| Sections in order | Signature bowls, then Sides | Signature bowls, Sides | pass |
| Bowls / sides on `/` | 6 / 4 | 6 / 4 | pass |
| Each card's kcal and price vs seed literals | classic-salmon 843 kcal 159,000 ₫ … matcha-mochi 160 kcal 35,000 ₫ (10 rows) | all 10 equal (live-menu-en.json) | pass |
| Each card's kcal and price vs GET /api/v1/products, same run | equal | all 10 equal | pass |
| `vi` button: each card shows `nameVi` | e.g. "Cá hồi truyền thống", "Súp miso"; prices `159.000 ₫` | all 10 equal (live-menu-vi.json) | pass |
| After "Try the demo", `current-user` | "Demo guest", guest-<tag>@sandbox.invalid | "Signed in as Demo guest", guest-68e04fc6cf02dd95@sandbox.invalid | pass |
| "Open admin view": admin-session status | 204 | 204 (response 4) | pass |
| New tab: POST /api/v1/auth/refresh, x-poke-slot admin | 200 | 200 (response 5, tab2) | pass |
| New tab shows the admin layout with this sandbox's admin | /admin, "Demo admin", admin-<same tag>@sandbox.invalid | /admin, "Demo admin admin-68e04fc6cf02dd95@sandbox.invalid" | pass |
| Popup blocker notice | none | none | pass |
| After reloading both tabs: tab 1 | still the guest, same email | same | pass |
| After reloading both tabs: tab 2 | /admin, admin layout, same admin | same | pass |
| context.cookies() | poke_rt_customer and poke_rt_admin | both (httpOnly, Secure, SameSite=Lax, Path=/api/v1/auth) | pass |
| Access token in localStorage, sessionStorage, IndexedDB, document.cookie (both tabs) | none | localStorage keys ["poke-locale"] only, no sessionStorage keys, no IndexedDB, document.cookie empty | pass |
| Redaction: every token and poke_rt_ value the run saw, and the JWT start, in this folder | 0 matches | 0 matches (6 values) | pass |

46 of 46 checks pass (live-summary.txt). Screenshots: live-01-menu-en.png, live-02-menu-vi.png,
live-03-demo-guest.png, live-04-admin-tab.png, live-05-tab1-after-reload.png,
live-06-tab2-after-reload.png.

Not shown by headless Chromium: popup blocking (Safari, Firefox), so the fallback link was not
exercised live. The plan says "Tiếng Việt"; the switch is labelled `vi` (PR 9a's header).
Values are never written: no Authorization, Cookie or Set-Cookie header, no token, no cookie value.
Two earlier runs of this script were discarded: the redaction scan matched its own literal
JWT-start needle in live.mjs, and one run did not collect the 201 demo token by value.
