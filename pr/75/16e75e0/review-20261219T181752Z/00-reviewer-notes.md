# PR 75 review notes (working file)

Head 16e75e05e8a5adaca02af6c8b8e01f154681f6ff, main 905cfc5 (head already contains main: merge is a fast-forward).
Scratch <scratch> (clone + logs). Load gate: start at 1-min load <= 6 (typecheck started at 6.54, slip).

## Runs (clean clone, merged with main)
- npm ci 0; lint 0 (2m26); typecheck 0; npm test 0 (web 44/537, api 16/116, domain 4/191, contracts 2/11); build 0; lint after build 0
- plan-scope --pr 75: exit 0, 24 changed, 9 outside, each explained in ## Scope; pr-title 0; module-table 0 (15 rows)
- gitleaks origin/main..HEAD --redact: 8 commits, no leaks; no tracked .env
- db:reset 19.0 s (first), 11.5 s (warm); db 9,574,067 bytes; 373 orders (344 DELIVERED, 29 CANCELLED), 560 lines, 1434 events, 373 payments; order tables 1,204,224 bytes; DB TimeZone Etc/UTC
- test:int: 29 files, 278 tests, exit 0 (3m28)
- CI on head: 22 pass, CodeRabbit skipping; planted-defects log: CAUGHT p72 (58/58); e2e job 19 passed incl stats.spec; api job 29 files

## Findings so far
- Seed numbers run backwards in time: #1 = yesterday, #373 = 60 days ago (corr -0.9997). Board columns sort by number desc, limit 50: a demo admin's Delivered column shows only 21-30 Oct (the oldest 10 days); Cancelled 29 (all).
  orders.ts:189 (daysBefore yields yesterday first) + createMany at :252 assigns numbers in array order.
- Author's saved build log (qa-logs 91768ed) holds this machine's DB address:port at pr/75/16e75e0/build-20261219T171528Z/verify/07-db-reset.log:27 and verify/13-e2e.log:63; body says "Ports and machine paths are masked".
- docs/architecture.md:269 (head) still says the seed sandbox holds no orders on main (plan PR 16 adds them).
- CodeRabbit pre-merge check "Technical Debt Is Declared": warning, the nightly seed rebuild (design §11.3 housekeeping, plan 21b) not named in body.
- Contract accepts year 0000 (z.iso.date); Postgres has no year 0 -> check API answer.
- planted catches: stats->users only; stats->orders, orders->users, catalog->users, payments->users, chat->users: no match. defect.patch applies (git apply --check 0).

## Verification continued
- e2e whole suite 19/19 (db:reset first); guards self-test 90/90; planted self-test 29/29 (module-folder test ok)
- run.mjs --only p72: CAUGHT 3:8 Module "stats" may not import module "users" (1/1, exit 0); rule off for src/modules/stats/** (scratch eslint.config.js): SURVIVED 0/1 exit 1; tree restored
- db:reset with seed orders 17.1 s, 18.7 s (cold 19.0, warm 11.5); without seedOrders 13.8 s, 14.5 s; order tables 131 kB -> 1.20 MB
- Live (logs/live): attempt 1 failed in my script (goto+reload right after: lost rotation, design 6.2 accepted edge case); attempt 2 from db:reset: A today 0 -> 150,000; Delivered 169 -> 170; total 42,736,000 -> 42,886,000; B unchanged 0 / 169. PASS
- scenario2: real/A/B 200, customer 403 FORBIDDEN, signed out 401. All 6 metrics EQUAL to my SQL (+7h offset, ingredient kcal) for 30d, 11-28..12-02, 11-30, 12-01, 12-02, 11-26..12-04, each as real/A/B. B's order invisible to A; A admin transition on B's order 404.
- movement: delivered 40k -> revenue +40k, DELIVERED +1, avg, top; cancelled -> CANCELLED +1 only; card awaiting -> AWAITING_PAYMENT +1 only
- ranges: 1 day 200; 365, 366 200; 367 400; from>to 400; 2026-13-01 400; 02-30 400; garbage 400; missing to 400; extra key 400; repeated from 400; quote injection 400; 0001-01-01 200; 9999-12-31 200; 1975 offset change 200; 0000-01-01 -> 500 INTERNAL (no internals in body)
- fresh demo: own orders 0, customer history [], board Delivered 50 (#373 10-21 .. #320 10-30), Cancelled 29, others 0; cleanup of expired demo: deleted 1, users 16 -> 14, seed orders 373, seed users 6
- dev servers restarted with TRUSTED_PROXY_IPS=127.0.0.1,::1 (e2e's setting) after 5 demos/hour spent
- page (logs/page): solid brand controls = ["Show"] in loading, data, empty, 400, 500, light and dark; colours: rect/bar on card 4.92 light 6.15 dark; bar on track 4.13 / 5.53; aria: table "Revenue per day" 31 rows, no img; 390 targets nav 65/118/81/91 x44, From/To 173x44, Show 95x44; Show focus by Tab: solid 3px rgb(31,90,166) offset 3px; address kept after Show and reload, Back restores default; large text 80 cells (5 widths x 4 sizes x en/vi x light/dark, 366-day range): 0 overflow
- signed out and demo customer tab at /admin/stats -> /admin/login, no stats request
- screenshot: board top shows #374 (Dec 20) then #373.. dated Oct 21
- dev servers stopped (pids 660282 tree, 686767 tree); ports free
