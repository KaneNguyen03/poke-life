# Review 6412527040 on #68

- Reviewed commit: `96b0d4777dead8e3c27dbf7443589c95258b644f`
- Submitted: 2026-12-18T14:49:13Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/68#pullrequestreview-6412527040

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 96b0d4777dead8e3c27dbf7443589c95258b644f, run in a fresh scratch clone of that commit merged with `main` `ce873b3` (a fast-forward: the merge tree `90a33b84` equals the head's tree), on the shared build host.

Pass with conditions. The board does what the plan's section asks, the sandboxes stay apart, the domain's moves are exact, the customer's pages gained their live region and h1s without losing anything, and every check is green. But an order that lands during the board's first load is never shown, the board hides when it is out of date or when a stale move was refused, and focus, the one-click cancel, the tests of its live behaviour and two large-text cells should change on this PR (S1 to S6). No Blocker.

## What I ran

Every check exited 0 unless the row says otherwise. Logs: [the review folder on `qa-logs`](https://github.com/KaneNguyen03/poke-life/tree/d1133525c92ee38dac4cfe33df4d91b50325e060/pr/68/96b0d47/review-20261218T144800Z) (`checks/` for the commands, `checks/mutants/` one file per mutant, `live/` each scenario's `run*.txt` and `results*.json`, `scripts/` my scripts).

| Check | Command | Result |
|---|---|---|
| install | `npm ci` | 0, the lockfile only; `npm install --package-lock-only` then changes nothing |
| lint | `npm run lint` | 0 |
| typecheck | `npm run typecheck` | 0 |
| unit | `npm test` | 0: contracts 11, domain 191, api 116, web 487 |
| build | `npm run build` | 0; the board is its own lazy chunk (`OrdersBoard-*.js`, 4.83 kB) |
| lint after build | `npm run lint` | 0 |
| integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | 0: 268 of 268 |
| e2e | `npm run test:e2e` | 0: 14 of 14; none opens `/admin/orders` |
| guards self-test | `node scripts/guards/guards.test.mjs` | 0: 90 of 90 |
| scope | `node scripts/guards/plan-scope.mjs --pr 68` | 0: 17 changed, 10 outside the section, each named in `## Scope` |
| title | `node scripts/guards/pr-title.mjs --title "feat(admin): orders board"` | 0 |
| secrets | `gitleaks git . --log-opts="origin/main..HEAD" --redact` | 0: 3 commits, no leaks; no `.env` tracked |
| comments | `git diff origin/main...HEAD`, each commit alone, added lines with `//`, `/*`, `{/*`, `<!--` | none |
| private detail | each commit's message and diff, the body, both PR comments, the author's 19 files on `qa-logs` `pr/68/` | none (the logs mask paths and ports) |
| audit | `npm audit --omit=dev` | 1 low (`minimatch`), already on `main`; this PR changes no package |
| CI | `gh pr checks 68` | every job passed on `96b0d47`; `review-verdict` skipped (CodeRabbit's review) |
| body | 37 lines, the six headings in order | figures match the diff: 711 + 23 = 734 lines, 390 source, 344 test |

Heavy steps waited for a 1-minute load of 6 or less, except three (see Not verified).

## The plan's live scenario (PR 14), from `npm run db:reset`

One browser context, a customer tab and the admin tab "Open admin view" opened, my own script (`live1.cjs` in the logs).

| Condition | Expected | Seen | Result |
|---|---|---|---|
| Start | `npm run db:reset` | exit 0 | pass |
| Admin navigation | links to `/admin` and `/admin/orders` | landmark "Admin", "Home" `aria-current="page"` on `/admin`, "Orders board" current once clicked | pass |
| First order arrives | in Placed, no reload | in `PLACED` 0.95 s after "Place order", 0 navigations of the admin tab | pass |
| Customer `/orders/:id`, first load | live region empty | Placed; accessibility tree: paragraph, live polite, `""` | pass |
| "Start preparing", "Send out for delivery", "Mark delivered" | customer shows each step; live region holds its word | 0.15, 0.15, 0.11 s; `"Preparing"`, `"Out for delivery"`, `"Delivered"` | pass |
| Reload of the delivered order | region not filled | `""` | pass |
| Second order, customer tab in Vietnamese | the word in Vietnamese | `"Đang chuẩn bị"`, then `"Đang giao"` | pass |
| Board and that order's page at 390 px, vi and en | every badge wraps inside its card, no sideways scroll | 4 captures: overflow 0 px, every badge inside, `white-space: normal` | pass |
| The final card (delivered) | no buttons | 0 buttons | pass |
| Cancel from Out for delivery, keyboard only (390 px, en) | a reason is asked | see item 7; the request carried the reason, the customer tab showed Cancelled, `"Cancelled"` in the live region and "Reason: The rider could not reach the address" | pass |

Pass: every condition holds. The only live regions on `/orders/:id` are this paragraph and the header's cart link (`aria-atomic`, unchanged); the timeline has none, so a status is not spoken twice.

## What the brief asked beyond the plan, measured

**2. Whose orders** (`live2.cjs`). Demos A and B in two contexts, each with its admin view, and `admin@dev.poke` (the dev seed's real admin) in a third. A placed order X, B placed Y. A's board showed X only, B's Y only, the real admin's both. Over every `GET /api/v1/admin/orders` response and every socket frame each admin tab received, X never reached B and Y never reached A; B's socket received only its own `order.updated`. `POST /admin/orders/X/transition` with B's token: `404 NOT_FOUND`, and A on Y the same. The real admin's "Start preparing" on X reached A's board in 1.4 s. The page asks `/admin/orders?status=<status>` and renders every row it gets (`OrdersBoard.tsx:62`), so the rule is the API's `scopeFor`; this PR changes no file under `apps/api/**` or `packages/**`.

**3. Legal moves and a stale board** (`live3.cjs`).

- The buttons come from the domain's table (`adminMoves`, `OrdersBoard.tsx:47-54`), which matches §5.4 cell by cell: Placed "Start preparing", "Cancel"; Preparing "Send out for delivery", "Cancel"; Out for delivery "Mark delivered", "Cancel" (with a reason); Delivered and Cancelled none; Awaiting payment none.
- Two admin tabs, the second's board held stale: its old "Start preparing" got `409 ORDER_INVALID_TRANSITION`, and no message ever showed; the card jumped to its real column (S2). Its old "Cancel" after the first tab's "Start preparing" got 200 and cancelled an order that was already Preparing, which §5.4 allows.
- A customer who cancels a Placed order: the card moved to Cancelled 0.5 s later, with no buttons.
- Double click and triple click on "Start preparing": 1 request. Two `click()` calls in one script task: 2 requests, the second `409 ORDER_CONFLICT` (the API's version check); a person cannot click twice in one task.
- The API answering 500: "Something went wrong. Try again." on the card after 0.19 s, the card stays, its buttons come back, a second press works.
- The API stopped: the press showed the same line after 7.5 s (the refetch's retries). Nothing on the board said it was out of date (S2). I changed an order's status in the database while the API was down; after the API started again the board showed it, 17.3 s after the start command, with no reload.
- The socket dropped and refused for a while (its frames closed in the admin tab): an order placed meanwhile was missed, then shown 18.6 s after the socket was let through, with no reload and no sign before that.
- An order placed while the board's first load is in flight is never shown (S1).
- A card order: while it awaits payment it is in no column and no admin event is sent; paid, it arrives in Placed; its payment expired (`created_at` set 16 minutes back), it arrives in Cancelled after 12.4 s with no buttons.
- 51 Placed orders in one sandbox: the column shows 50, `#78` to `#29`; the oldest, `#28`, the one waiting longest, is not on the board, and nothing says so (N1).

**4. The one-click cancel.** From Placed or Preparing, "Cancel" sends the cancel at once. §7.3 asks a reason only from Out for delivery, and §5.4 needs none there, so no reason is right; but nothing asks either (S4). At 390 px "Cancel" sits 8 px to the right of "Start preparing", both 44 px tall.

**5. The customer's order pages.** The live region: above, empty on load and after a reload, one word per update, `aria-live="polite"` on a paragraph (no second `status` role). One h1, "Your order", in every state I reached live: `/orders/:id` loading, 404, 500 and the session check; `/order-placed/:orderId` loading, 404 and 500; `/pay/:orderId` in each state. "Your order" is true on the three pages: each is one order, being loaded, not found or failed. `statusBadgeClass` has three callers, all with `{ wrap: true }` (board, `/orders`, `/orders/:id`); no class ends in `!`; the default keeps `whitespace-nowrap`.

**6. One main action** (§7.4.1). Computed `brand` backgrounds on visible links and buttons: empty board, with orders, dialog open, each only the pressed language button, which §7.4.1 does not count. "At most one … or none": a board whose every card has a next step cannot make each one solid, so none is §7.4.1. The dialog's "Cancel order" is danger-quiet with its x icon (danger text, surface fill, `line-strong` border), "Keep it" quiet, as §7.4.6 draws them.

**7. Keyboard and assistive technology.**

- The navigation: a `navigation` landmark named "Admin", `aria-current="page"` and a 2 px `brand` bar on the current link, both links reached by Tab with the 3 px focus ring.
- The dialog: named "Cancel order #2?"; focus on Reason when it opens; Tab: "Cancel order", "Keep it", then the browser's own controls, then Reason, as a native modal `<dialog>` does (the board behind is inert); Escape closes it and focus returns to the card's "Cancel"; a blank reason sets `aria-invalid="true"` and `aria-describedby` points to "Write why the order is cancelled.".
- Three orders moved Placed to Delivered by keyboard alone: 9 moves, 56 Tabs. After every move focus is on the body (S3). Chromium keeps the Tab position, so the next Tab lands near where the card was (3 to 5 Tabs within one order, 9 to 12 to the next order's first move).
- An arrival is announced to no one (N3).

**8. Large text and layout** (`live4.cjs`, `probe5.cjs`). Root font size 100 to 200 %, 320 to 390 px, en and vi:

| State | Cells where something goes wide |
|---|---|
| empty board | 0 of 40 |
| an order in every column | 1 of 40: en 320 px 200 %, no page scroll, but 3 badges and 3 "Cancel" buttons paint 9 to 19 px past their card's edge (S6) |
| reason dialog open | 2 of 40: en 320 and 340 px at 200 %, the dialog scrolls sideways by 29 and 9 px, "Cancel order" is 237 px wide (S6) |

Layout shift, measured with a `layout-shift` observer: an arrival 0.106 at 390 px (every column below moves down) and 0.039 at 1440; a move 0.106 at 390 (inside the 500 ms after the click, not counted) and 0.051 at 1440 (counted: the refetch landed later). Twenty orders in Placed at 1440: one long column, page 6,935 px tall, no sideways scroll. The admin's email: at 390 px it breaks after "admin-" at 100 %, inside "invalid" at 150 % and after "@" at 200 %; it reads, and the admin home otherwise gains only the navigation row.

## Break it on purpose

One change at a time in the clone, the command CI runs, then `git checkout` of the file; the tree was clean after each.

| Job | Change in `OrdersBoard.tsx` | Command | Exit |
|---|---|---|---|
| lint | an unused `const` | `npm run lint -w @poke-life/web` | 1: `no-unused-vars` |
| typecheck | `const label: number = MOVE_LABELS[to]` | `npm run typecheck -w @poke-life/web` | 2: TS2322 |
| build | an import from a missing file | `npm run build -w @poke-life/web` | 1 |
| unit | M1 below | `vitest run` | 1 |

Twenty wrong changes, each alone, against the test files named (`mutants.py` and one log per mutant):

| # | Wrong change | Tests run | Result |
|---|---|---|---|
| M1 | a third button on a Placed card | `OrdersBoard.test.tsx` | killed |
| M2 | a Cancel on a Delivered card | `OrdersBoard.test.tsx` | killed |
| M3 | the dialog's confirm drops the reason (`run(reasoned.to)`) | `OrdersBoard.test.tsx` | **survived** |
| M4 | the move request drops the reason (`{ to }`) | `OrdersBoard.test.tsx` | **survived** |
| M5 | buttons not disabled while a move is in flight | `OrdersBoard.test.tsx` | **survived** |
| M6 | an arrival dropped (`onEvent` does nothing) | `OrdersBoard.test.tsx` | **survived** |
| M7 | no catch-up on (re)connect (`onConnect` does nothing) | `OrdersBoard.test.tsx` | **survived** |
| M8 | a failed move's error swallowed | `OrdersBoard.test.tsx` | **survived** |
| M9 | live region filled on first load | `OrderPage.test.tsx`, `SignInFirst.test.tsx` | killed |
| M10 | live region never updated | same | killed |
| M11 | the live region gains a second `role="status"` | same | **survived** |
| M12 | `/pay` without its h1 while loading | `PayPage.test.tsx` | killed |
| M13 | the wrap option returning `nowrap` | `classes.test.ts`, the board's and both order pages' tests | killed |
| M14 | "Orders board" pointing to `/admin/stats` | `AdminLayout.test.tsx` | killed |
| M15 | Placed and Preparing columns swapped | `OrdersBoard.test.tsx` | killed |
| M16 | the board's cache shared between admins (viewer dropped from the key) | `OrdersBoard.test.tsx` | **survived** |
| M17 | the card's "Cancel" drawn quiet, not danger-quiet | `OrdersBoard.test.tsx` | **survived** |
| M18 | the navigation loses its label | `AdminLayout.test.tsx` | killed |
| M19 | the dialog loses its name (`aria-labelledby` dropped) | `OrdersBoard.test.tsx` | **survived** |
| M20 | no refetch after a move | `OrdersBoard.test.tsx` | **survived** |

9 killed, 11 survived. With the 11 survivors applied together, the whole web suite passes (`npm test -w @poke-life/web`, 487 of 487), and so does the e2e suite against a build of them (`npm run test:e2e`, 14 of 14). No test is circular: the expected words and statuses are written in the tests, and only `adminMoves` is read from the domain's table, which is the rule itself.

So nothing in CI would catch a board that stops receiving arrivals, stops catching up after a reconnect, sends a cancel without its reason, or swallows a failed move: the tests render `BoardView` to static HTML and never run `OrdersBoard`'s subscription or its `move` (S5). The API still refuses a reasonless cancel (400) and a second move (409), so M3 to M5 cost a message, not a wrong state.

## Blockers

None.

## Should fix

**S1. An order that arrives while the board's first load is in flight is never shown.** `OrdersBoard.tsx:280-285`: on `order.updated` and on each connection the board calls `invalidateQueries` alone. While the first fetch is still pending (no data yet), TanStack Query does not cancel it; it hands back the pending promise, so the event, and the connection's catch-up, are absorbed by a fetch whose Placed column was read before the order existed. Repro (`live3.cjs`, `race`): a new admin tab whose `status=PLACED` request is answered at once and whose other four are held; an order is placed; the tab's socket receives its `order.updated`; the four are released: 5 s later the order is not on that board, while the other admin tab shows it in Placed. Nothing fetches again until the next event, so in a quiet kitchen the order waits unseen. The window is the first load, usually a fraction of a second, longer on a slow phone. This is CodeRabbit's "unverified" finding, now reproduced. Fix: cancel the query before invalidating, as `followOrder` already does (`apps/web/src/features/orders/order-live.ts:21`), and pin it with a test that delivers an event during the first fetch.

**S2. The board does not say when it is out of date, and drops a stale move's refusal.** Two gaps with one cost, a kitchen acting on a board that no longer matches the orders:

- `OrdersBoard.tsx:239`: an error is shown only when there is no data. With the API stopped, the board kept its 3 cards, actionable, and showed nothing for as long as it was down. With the socket dropped, it showed nothing for 18.6 s and missed an arrival meanwhile. CodeRabbit's inline finding is right.
- `OrdersBoard.tsx:153-163` with `:289-298`: `move` waits for the refetch before it throws, so when the order has changed column the card has already remounted in its new column, and `setFailure` (`:159`) lands on the unmounted card. Two tabs, the second stale: its "Start preparing" got `409 ORDER_INVALID_TRANSITION`, and no message showed at any time, only the card jumping (three runs, `results-part1.json`). The error that does show, for a 500 or the API down, is the generic "Something went wrong. Try again.", also for a 409 where trying again cannot work.

Fix: show a line above the columns while the board's last fetch failed or its socket is down (cleared by the next good fetch), and keep a move's failure outside the card (keyed by order id, or a page-level alert), with a message for `ORDER_INVALID_TRANSITION` and `ORDER_CONFLICT` saying the order moved meanwhile.

**S3. After every move, keyboard focus falls to the page (WCAG 2.4.3).** `OrdersBoard.tsx:261`: each column renders its own list, so a moved card remounts in its new column and the focused button is gone. Measured: 9 moves (three orders, Placed to Delivered, keyboard only) took 56 Tabs, and after each move `document.activeElement` was the body. In Chromium the next Tab lands near where the card was; a screen reader user is left on the document with no word of where the order went. The body names this as debt, but it is a failure every keyboard user meets on the board's main task, and 2.4.3 is level A. Fix: after a successful move, focus the moved card in its new column (its heading with `tabIndex={-1}`, or its next button), and pin it with a test.

**S4. "Cancel" on a Placed or Preparing card cancels at once, 8 px from "Start preparing".** `OrdersBoard.tsx:201-204`. §7.3 and §5.4 need no reason there, and the body reads it that way, which is right about the reason. But a cancel is final (Cancelled is terminal), it voids or refunds the payment and the customer's tab shows it at once, and the board neither asks nor offers an undo. At 390 px the two buttons are 8 px apart (`Start preparing` at x 32 to 182, `Cancel` at x 190 to 310, both 44 px tall), so one slip of a thumb cancels a customer's order. The customer's own cancel on `/orders/:id` asks first ("Cancel order", then "Yes, cancel it" or "Keep it", §7.4.1), and WCAG 3.3.4 (AA) asks that an action that changes stored data be reversible, checked or confirmed. Fix: one confirming step for every cancel, for example the same dialog with the reason optional below Out for delivery, or an inline "Yes, cancel it" / "Keep it" as the customer has.

**S5. No test runs the board's live behaviour or its requests.** `OrdersBoard.test.tsx` renders `BoardView` to static markup, so the 11 survivors above pass every unit and e2e test together: arrivals ignored (M6), no catch-up on reconnect (M7), a cancel sent without its reason (M3, M4), no guard against a second click (M5), a failed move swallowed (M8), the dialog without its name (M19), and the cache shared between admins (M16). The plan names "live arrivals" as this PR's change, and with decision 21 a merge to `main` deploys the web, so a later PR (15, 16 and 18 each edit `AdminLayout.tsx` or the routes) could break arrivals with CI green. Fix: a unit test that mounts `OrdersBoard` with a fake client and a stubbed `subscribe` (an event and a connection each fetch again; a move posts `{ to, reason }` once and shows its failure), or an e2e case in `e2e/**`, which this section lists: place an order in the customer tab and expect it in the admin tab's Placed column without a reload. Either kills M6; the unit test also kills M3 to M8.

**S6. Large text: the reason dialog scrolls sideways, and badges and buttons paint past their card, at 320 px and 200 %.** The body's "40 of 40" holds for the state it measured (one order out for delivery, one delivered). The brief asks for the board empty, with an order in every column and with the dialog open. With the dialog open, at 320 and 340 px, 200 %, English, the dialog (`overflow: auto`) is 256 and 276 px wide while its "Cancel order" is 237 px plus the row's padding, so it scrolls sideways by 29 and 9 px (`OrdersBoard.tsx:126`). With an order in every column, at 320 px, 200 %, English, the page does not scroll, but "Preparing", "Delivered" and "Cancelled" (one word each, so the wrap option cannot help) and each "Cancel" end 9 to 19 px past their card's edge (`:168`, `:179`, `:194-207`): the card's padding leaves 192 px. Vietnamese meets every cell. Fix: let the dialog's buttons take the full width below 400 px or shrink (`min-w-0`, `wrap-anywhere`), and let a badge and a button break inside a long word on a card; or name these three cells in the body, as the brief allows.

## Notes

**N1. A column shows its 50 newest orders; at 51 the oldest leaves the board silently.** `OrdersBoard.tsx:62` sends no `cursor` and no `limit`, so the API's page of 50 applies, newest first. Measured: 51 Placed orders, the column held `#78` to `#29`; `#28`, the order waiting longest, was not on the board and nothing said so. The body names the limit; it does not say that the order dropped is the oldest waiting one. A sandbox's visitor will not reach 51; the real admin, who sees every sandbox, can. CodeRabbit's architecture finding is right. The API already takes a `cursor`, so "Load more" or oldest-first in the three working columns is a small change when it is needed.

**N2. No "Awaiting payment" column.** The reason is true: no admin move leaves Awaiting payment (§5.4, the domain's table), and it is safe: measured, an unpaid card order is in no column and sends no admin event, it arrives in Placed when paid and in Cancelled when its payment expires, so the kitchen misses nothing it can act on. §7.3 says "columns by status" and §7.4.1's table has no row for the board; neither forbids this. 16's "orders per status" reads the API, not the board, so it costs 16 nothing.

**N3. An arrival is announced to no one.** The board has no live region; a screen reader user hears nothing when an order lands in Placed. §7.3 does not ask for it.

**N4. For 16: seed-sandbox orders on every sandbox board.** 16 seeds 60 days of orders in the seed sandbox, which every sandbox admin reads (§6.5). Any of them in Placed, Preparing or Out for delivery will show buttons that the API refuses with `403 DEMO_READ_ONLY`, shown as "Something went wrong. Try again."; `OrderView` has no sandbox field for the board to tell them apart. 16 should seed only Delivered and Cancelled orders, or the board should learn which orders it may move.

**N5. An arrival shifts the board.** At 390 px a new card at the top of Placed pushes every column below it down: a layout shift of 0.106 with no input, above the 0.1 that Core Web Vitals calls good. On a live board that is the arrival itself, so I note it only.

## The author's departures

| Departure | Is the reason true? | Is it safe? | Cost to 15, 16 or 18 |
|---|---|---|---|
| Five columns, no Awaiting payment | yes: no admin move leaves it (§5.4) | yes, measured (N2) | none |
| 50 newest, no "Load more" | yes: the API's page of 50 | in a sandbox, yes; at 51 the oldest waiting order leaves silently (N1) | none: 16's seed orders have lower numbers, so a visitor's orders still show first |
| One-click cancel from Placed and Preparing | yes for the reason (§7.3) | no: final, 8 px from the next move, unconfirmed (S4) | none |
| The email line may break | yes: it made admin pages scroll sideways | yes: it breaks inside the address at 150 % and still reads | 15, 16 and 18 add links to the navigation row below it, which wraps |
| The dialog's Tab order | yes: a native modal `<dialog>`; the board behind is inert | yes | none |
| No e2e case | the live scenario shows the arrival, but no CI job does (S5) | no | each of 15, 16 and 18 edits `AdminLayout.tsx` or the routes with nothing to catch a broken arrival |
| Three runs above the load bar | not checkable; I repeated every run | yes | none |
| Focus falls to the page after a move | yes, as named | no (S3) | none |
| 734 changed lines against 600 | yes: 711 + 23; 390 source (306 the board), 344 test | yes: it reads in one sitting | none |

## Scope and hygiene

- Every changed path is in the section's paths (`apps/web/src/features/admin/orders/**`, `classes.ts` and its new test, `routes.tsx` as admin routes, both locale files) or named under `## Scope` with a reason that holds, a test beside a named file counted (`plan-scope.mjs`, exit 0). Nothing under `theme.css`, the rest of `shared/ui`, the header, the menu, builder, cart or checkout pages (only `PayPage.test.tsx`, which the section names), `apps/api/**`, `packages/**` or any `eslint.config.*`.
- The body: 37 lines, `## Why`, `## What changed`, `## Scope`, `## Tradeoffs`, `## Blast Radius`, `## Verification` in that order; it names what it leaves; its line counts and test counts match the diff and my runs. Its large-text sentence is narrower than it reads (S6).
- No added comment in any of the three commits. No private address, port, path or credential in the commits, the body, the two PR comments or the author's 19 saved files.
- CodeRabbit reviewed `96b0d47` (one review, one inline comment). Inline "Show the refresh error when the board already has data": right, reproduced (S2). Architecture "orders beyond the first page": right, measured at 51 (N1). "Avoid losing notifications during the initial board fetch", marked unverified: right, reproduced (S1). Its pre-merge check "Technical Debt Is Declared": right that each item is named; it did not check the page size, which is 50 (`MAX_PAGE_SIZE`).

## Checklist

| Item | Result | Evidence |
|---|---|---|
| `scope` | pass | `plan-scope.mjs --pr 68`: 17 changed, 10 outside, each explained; exit 0 |
| `tests_added` | fail | the moves' buttons, the dialog's reason, the navigation, the wrap option, the live region and the h1s have tests that fail without them (9 of my mutants killed); the board's arrivals, its catch-up, its move request and its failure line have none (11 survivors pass unit and e2e together): S5 |
| `failing_first` | pass | the author's comment shows 20 wrong changes, each exit 1 with its first red test; I made M1 fail, and 8 more |
| `no_comments` | pass | no added comment in any commit |
| `no_secrets` | pass | `gitleaks` over 3 commits: no leaks; each commit, the body, the comments and the author's logs scanned for addresses, ports, paths and tokens: none |
| `live_scenario` | pass | the plan's scenario from `npm run db:reset`, every condition met, log `live1/` |

## Not verified

- Only headless Chromium: no Firefox or Safari focus behaviour, and no screen reader's speech (I read the accessibility tree instead).
- Text size was set as the root font size, not by browser zoom or the phone's text setting.
- On `/pay` my held refresh signed the customer out midway, so I checked that page's h1 count in each state, not its message.
- The author's own load figures, and CodeRabbit's "Verify" (its billing notice).
- A board with hundreds of sandboxes or across a sandbox's expiry.
- My own load bar: the first `npm run lint` started at a 1-minute load of 10.2 by my mistake, the unit run at 7.6 and the first `live3` part at 7.8 after more than 8 minutes above 6; none timed out.

Logs: [d113352…/review-20261218T144800Z](https://github.com/KaneNguyen03/poke-life/tree/d1133525c92ee38dac4cfe33df4d91b50325e060/pr/68/96b0d47/review-20261218T144800Z).

```json
{
  "verdict": "pass with conditions",
  "commit": "96b0d4777dead8e3c27dbf7443589c95258b644f",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "An order that arrives during the board's first load is never shown",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/orders/OrdersBoard.tsx",
          "line": 280
        },
        {
          "file": "apps/web/src/features/orders/order-live.ts",
          "line": 21
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "The board hides that it is out of date, and drops a stale move's refusal",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/orders/OrdersBoard.tsx",
          "line": 239
        },
        {
          "file": "apps/web/src/features/admin/orders/OrdersBoard.tsx",
          "line": 159
        }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "Keyboard focus falls to the page after every move (WCAG 2.4.3)",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/orders/OrdersBoard.tsx",
          "line": 261
        }
      ]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "Cancel from Placed or Preparing is final with one press, 8 px from the next move",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/orders/OrdersBoard.tsx",
          "line": 203
        }
      ]
    },
    {
      "id": "S5",
      "severity": "should-fix",
      "title": "No test runs the board's arrivals, catch-up, move request or failure line",
      "evidence": [
        {
          "command": "apply mutants M3-M8, M11, M16, M17, M19, M20 together; npm test -w @poke-life/web; npm run build -w @poke-life/web; npm run test:e2e",
          "output": "Tests 487 passed (487); 14 passed (1.6m)"
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/d1133525c92ee38dac4cfe33df4d91b50325e060/pr/68/96b0d47/review-20261218T144800Z"
        }
      ]
    },
    {
      "id": "S6",
      "severity": "should-fix",
      "title": "At 320 px and 200 % the reason dialog scrolls sideways and badges and buttons pass their card's edge",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/orders/OrdersBoard.tsx",
          "line": 126
        },
        {
          "file": "apps/web/src/features/admin/orders/OrdersBoard.tsx",
          "line": 179
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "At 51 orders the oldest waiting order leaves its column silently",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/orders/OrdersBoard.tsx",
          "line": 62
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "No Awaiting payment column: true and safe",
      "evidence": []
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "An arrival is announced to no one",
      "evidence": []
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "For 16: seed-sandbox orders in a working status would show moves the API refuses",
      "evidence": []
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "An arrival shifts the board by 0.106 at 390 px",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "plan-scope.mjs --pr 68 exit 0: 17 changed, 10 outside the section, each named under ## Scope"
    },
    "tests_added": {
      "result": "fail",
      "reason": "the board's arrivals, catch-up, move request and failure line have no test; 11 mutants pass unit and e2e together (S5)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's comment shows 20 wrong changes, each exit 1 with its red test; I made M1 and 8 more fail"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no added comment in any of the three commits"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD: no leaks; commits, body, comments and the author's logs hold no private address, port, path or credential"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "the plan's scenario from npm run db:reset: every condition met (live/live1)"
    }
  }
}
```

Verdict: pass with conditions

