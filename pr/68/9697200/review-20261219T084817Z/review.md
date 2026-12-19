# Review 6422615561 on #68

- Reviewed commit: `969720076ed982d96eefd3de3e82b8fbb6a82787`
- Submitted: 2026-12-19T08:48:17Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/68#pullrequestreview-6422615561

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 969720076ed982d96eefd3de3e82b8fbb6a82787, run in a fresh scratch clone of that commit merged with `main` `ce873b3` (a fast-forward, so the tested tree is the head's), on the shared build host.

Pass with conditions. Each of S1 to S6 is fixed: my own reproductions from the first round are red on `96b0d47` and green on `9697200`, every check and CI job is green, and the eleven mutants that survived last time are now all killed. Three things should still change on this PR. The shared badge's new `wrap-anywhere` splits words on the customer's `/orders` that used to fit. The out-of-date line never shows for a socket that never connects. Two rules of the fixes are pinned by no test. No Blocker.

## What I ran

Logs: [the re-review folder on `qa-logs`](https://github.com/KaneNguyen03/poke-life/tree/9f8f8b48377c09c36d75ed98a2dba5bf838809a9/pr/68/9697200/review-20261219T084602Z) (`checks/` the commands, `checks/mutants/` one file per mutant and the e2e runs, `live/*-new` on `9697200`, `live/*-old` on `96b0d47`, `scripts/` my scripts). Every heavy step started at a 1-minute load of 6 or less.

| Check | Command | Result |
|---|---|---|
| install | `npm ci` | 0, the lockfile; no package file changed in this PR |
| lint, typecheck | `npm run lint`, `npm run typecheck` | 0, 0 |
| unit | `npm test` | 0: contracts 11, domain 191, api 116, web 503 |
| build, lint after build | `npm run build`, `npm run lint` | 0, 0 |
| integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | 0: 268 of 268 |
| e2e | `npm run test:e2e` | 0: 15 of 15, `admin-orders.spec.ts` among them |
| the new case, three times | `npm run test:e2e -- e2e/admin-orders.spec.ts --repeat-each=3` | 0: 3 passed |
| guards self-test | `node scripts/guards/guards.test.mjs` | 0: 90 of 90 |
| scope | `node scripts/guards/plan-scope.mjs --pr 68` | 0: 22 changed, 12 outside the section, each named in `## Scope` (`realtime.ts` and its test among them) |
| title | `node scripts/guards/pr-title.mjs --title "feat(admin): orders board"` | 0 |
| secrets | `gitleaks git . --log-opts="origin/main..HEAD" --redact` | 0: 9 commits, no leaks |
| comments | added lines of each of the 9 commits | one: `realtime.ts:13`, a doc comment on the exported `Subscriber.onDisconnect`, like its sibling `onConnect`: a public API doc comment, in the keep list |
| private detail | the six new commits, the body, the QA fixes comment, the thread reply, the author's 91 files under `pr/68/9697200/` | none (the logs' numbers that look like ports are process ids and milliseconds) |
| CI | `gh pr checks 68` | every job passed on `9697200`: api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-verdict, secret-scan, typecheck, unit. The first `pr-guards` run on the push (50462779254) failed `plan-scope` because the body did not yet name `realtime.ts`; the run after the body was edited (50462985789) passed. `review-verdict` ran for the author's thread reply. CodeRabbit: skipping |
| body | 36 lines, the six headings in order | its figures match: 1,305 + 25 = 1,330 changed lines, 531 source and 799 test; 503 web unit tests; 15 e2e |

## S1 to S6: my reproductions, red on `96b0d47`, green on `9697200`

The same scripts on both commits, in one scratch clone checked out at each in turn (the API code is the same on both), with only the changes the new cancel dialog needs (`live3.cjs` confirms a dialog when "Cancel" opens one, and reads the line above the columns).

| Finding | Reproduction | `96b0d47` | `9697200` |
|---|---|---|---|
| S1 an order arriving during the first load | `live3.cjs race`: Placed answered, the other four columns held, an order placed, its event received, columns released | not on the board after 5 s | shown |
| S2 API stopped | `live3.cjs down`: API stopped, an order's status changed in the database, API started | no line; caught up 9.5 s after the start | "This board may be out of date. It reconnects and updates by itself." while down; caught up 8.2 s after the start with no reload; the line gone after |
| S2 socket dropped | `live3.cjs socket`: the admin tab's socket closed and refused, an order placed | no line; order shown 19.0 s after the socket came back | the line while down, gone after; order shown 18.4 s after |
| S2 two tabs, the second stale | `live3.cjs stale`, three pairs of moves | the stale tab's `409 ORDER_INVALID_TRANSITION` never shown (×2) | "This order moved meanwhile: the board shows where it is now." on the card in its new column (×2) |
| S3 keyboard | `live4.cjs keys`: three orders, Placed to Delivered, keyboard only | 54 Tabs; focus on the body after each of 9 moves | 38 Tabs; focus on the moved card's heading (`#29`, `#30`, `#31`) after each, with the 3 px ring; the next move is 1 Tab away |
| S4 one-press cancel | `s4.cjs` at 390 px: "Cancel" on a Placed and a Preparing card | one press sent `{"to":"CANCELLED"}` and the card went to Cancelled (both) | one press sent nothing and opened "Cancel order #6?" with "Reason (optional)", not required, focus in it, both buttons 310 px wide; Escape sent nothing and returned focus to "Cancel"; "Cancel order" sent `{"to":"CANCELLED"}` once. The gap is still 8 px, now harmless |
| S5 tests | my eleven first-round survivors (and M5b) ported to the new code | (survived on `96b0d47`) | all twelve killed, below |
| S6 large text | `live4.cjs sweep`: 320 to 390 px, 100 to 200 %, en and vi | empty 0, every column 1, dialog 2 of 40 fail | 0, 0 and 0 of 40 |

## What the fixes could have broken

- **The plan's live scenario**, again from `npm run db:reset` (`live1.cjs`): arrival in Placed 0.48 s after "Place order" with no reload of the admin tab; each step on the customer's tab in 0.16, 0.12 and 0.13 s with `"Preparing"`, `"Out for delivery"`, `"Delivered"` in the live region (Vietnamese `"Đang chuẩn bị"`, `"Đang giao"`), empty on first load and after a reload; the delivered card without buttons; badges inside their cards at 390 px in both languages; the Out for delivery cancel by keyboard refuses a blank reason, sends the typed one, and focus lands on the card's heading. Pass.
- **Whose orders** (`live2.cjs`): unchanged. Demo B never saw demo A's order in any board response or socket frame, and the reverse; each cross-sandbox move answered 404.
- **The customer's pages**: one h1, "Your order", in each loading, 404, 500 and session-check state (`probe6.cjs`); the live region as above, still a plain polite paragraph. The badges: S1 below.
- **The admin navigation**: "Admin" landmark, "Home" and "Orders board", the current one marked.
- **One main action**: with the cancel dialog open from Placed or Preparing, as from Out for delivery, the only `brand` fill is the pressed language button. "Cancel order" is danger-quiet with its x, "Keep it" quiet.
- **Double press**: double, triple and two clicks in one script task each send one request now (the store ignores a second press while a move is in flight). A 500 still reads "Something went wrong. Try again." on the card.

## `realtime.ts`

Seven lines: an optional `onDisconnect` on `Subscriber`, called for every listener on `disconnect`. It is about the smallest change that tells the board its socket dropped. The module's only callers are the board (`board-live.ts`) and the customer's order page (`order-live.ts`); the header does not import it. The customer's subscriber passes no `onDisconnect`, so `subscriber.onDisconnect?.()` does nothing for it. `realtime.test.ts` and `order-live.test.ts` pass, and live, every update still reached the customer's tab. It reports `disconnect` only, not `connect_error`: see S2 below.

## The tests

My first round's survivors, ported to the new code, and seven new wrong changes of my own on the six commits; each alone, `vitest run` on the board's two test files (the realtime and order-live tests for R6, the order page's for M11), then restored (`mutants.py`, `mutants_list.py`, one log each):

| # | Wrong change | Result |
|---|---|---|
| M3 | the dialog's confirm drops the reason | killed |
| M4 | the move request drops the reason | killed |
| M5 | buttons not disabled while a move is in flight | killed |
| M5b | no guard against a second press in the store | killed |
| M6 | arrivals ignored (`onEvent` does nothing) | killed (unit), and the e2e case fails: card not found in Placed |
| M7 | no catch-up fetch on (re)connect | killed |
| M8 | a failed move's error swallowed | killed |
| M11 | the live region gains a second `role="status"` | killed |
| M16 | the board's cache shared between admins | killed |
| M17 | the card's "Cancel" drawn quiet | killed |
| M19 | the dialog loses its name | killed |
| M20 | no refetch after a move | killed |
| R1 | the out-of-date line ignores a failed fetch (`stale={state.socketDown}`) | **survived** unit and e2e |
| R2 | the moved card never clears the focus request (`onFocused()` dropped) | **survived** unit and e2e |
| R3 | the card's heading not focusable (`tabIndex={-1}` dropped) | survived unit; the e2e case fails (`toBeFocused`) |
| R4 | `ORDER_CONFLICT` read as a generic error | killed |
| R5 | a card stays disabled after its move | killed |
| R6 | only a server-side disconnect reported to subscribers | killed |
| R7 | the board starts out of date until its socket connects | **survived** unit and e2e |

With R1, R2, R3 and R7 applied together the whole web suite passes (503 of 503); the e2e case passes with R1, R2 and R7. The e2e case is stable (three passes in a row) and fails when arrivals stop, which answers the first round's S5: CI would now catch a board that stops receiving orders.

## The size

1,330 changed lines against the 600 target: 531 source (the board 314, `board-live.ts` 120) and 799 test. The body's reason is true: this round grew it by 596, most of it the tests S5 asked for. Every part belongs to plan PR 14: the board, its tests and e2e case, and the four items of the customer's pages that the section assigns to it. None of it is a later PR's.

## Blockers

None.

## Should fix

**S1. The badge's wrap option now splits words on the customer's `/orders` that used to fit.** `apps/web/src/shared/ui/classes.ts:55` adds `wrap-anywhere` to the shared option, and `/orders` uses it (`apps/web/src/features/orders/OrdersPage.tsx:89`), where the badge shares a flex row with the order number. `overflow-wrap: anywhere` lets the badge shrink below its word, so it breaks inside it. Measured on both commits (`probe7.cjs`: `/orders` and `/orders/:id`, 320 to 390 px, 100 to 200 %, en and vi):

| Cell | `96b0d47` | `9697200` |
|---|---|---|
| en 320 px 175 % | every badge whole, inside | "Awaiting payment", "Cancelled", "Delivered", "Preparing" split inside the word |
| en 340 px 175 % | whole, inside | "Cancelled" split |
| en 360 px 200 % | whole, inside | four split |
| en 375 px 200 % | whole, inside | "Cancelled", "Delivered", "Preparing" split |
| vi 320 px 200 % | whole, inside | "Chờ thanh toán", "Đang chuẩn bị" split |
| en 320 and 340 px 200 % | four and two badges 3 to 27 px past their parent | every badge split, "Placed" too |

`/orders/:id` is not affected, and no page scrolls sideways on either commit. In five of these cells a word that fit on `96b0d47` is now cut in two on a customer page, for the board's sake. The tests pin only that the class is present. Fix: keep the shared option as it was and put the break where it is needed, on the board's card (where `OrdersBoard.tsx:198` already adds `wrap-anywhere` to the buttons). Alternatively, let the `/orders` badge drop to its own line before it breaks (`shrink-0`). Pin it with a test of the `/orders` badge's classes.

**S2. The out-of-date line never shows for a socket that never connects.** `board-live.ts:60` starts with `socketDown: false`, and `realtime.ts:83` reports `disconnect` only. A socket refused from the start (`connect_error`, `:77`) never connects, so it never disconnects. Measured (`live3.cjs neverup`): the admin tab's socket refused from page load, two attempts; after 6 s, no line; an order placed meanwhile was not on the board 5 s later, and still no line. `96b0d47` behaves the same, so this is the part of the first round's S2 ("show a line … while its socket is down") the fix does not reach. A network that blocks WebSockets (the client allows no other transport) or a refused token would leave a kitchen with a board that looks live and is not. Fix: report `connect_error` to subscribers as `onDisconnect` (one line in `realtime.ts`), or show the line until the first `onConnect`; and pin it (R7 shows no test reads the initial state).

**S3. Two rules of the fixes are pinned by no test.** R1: the line for a failed fetch while the socket is still up (`OrdersBoard.tsx:307`, `orders.isError || state.socketDown`); with `stale={state.socketDown}` every unit and e2e test passes. Without the API stopped altogether, for example a 503 on reads during a database outage, the line is the only sign. R2: the moved card clears its focus request once used (`OrdersBoard.tsx:153`); without it the request stays set, and the card takes focus again each time it remounts, for example when another tab moves the same order on. Both pass 503 unit tests and the e2e case. Fix: compute `stale` in `board-live.ts` from the query's state and test it there, and test that a card's focus request is cleared after use (or add both to the e2e case: a 500 on `GET /admin/orders` shows the line; a later move in another tab leaves focus where it is).

## Notes

**N1. A move's message stays on its card after the board has caught up.** `board-live.ts:89` keeps a failure by order id until that order's next move. Measured: "This order moved meanwhile…" was still on its card two scenarios later, and "Something went wrong. Try again." from a press while the API was down stayed after the API came back and the board refetched. It is still true when read, but it never goes away until a reload.

**N2. The first round's N1 to N5 stand as the author left them**: the 50-newest limit is now named in the body with what happens at 51; no Awaiting payment column; no announcement of an arrival; seed orders for 16; the arrival's layout shift. None is changed by the six commits. I did not repeat the 51-order, card-payment or layout-shift runs (below).

**N3. CodeRabbit on this head.** Asked at 08:09; its incremental review of `96b0d47..9697200` is marked rate limited, so there is no new review and no new finding to class. Its pre-merge "Technical Debt Is Declared" check passed, rightly: each item is named in the body. Its line that the branch "also carries older commits from other pull requests (#66, #67 and harness work)" misreads `main`'s own history under `ce873b3`; it changes nothing. Its first-round inline thread was answered by the author and is fixed (S2 above).

## Checklist

| Item | Result | Evidence |
|---|---|---|
| `scope` | pass | `plan-scope.mjs --pr 68`: 22 changed, 12 outside, each named under `## Scope`; `realtime.ts` with its reason (S2), its test beside it |
| `tests_added` | pass | the board's moves and requests, the dialog, the navigation, the wrap option, the live region and the h1s each have a test that fails without it; my twelve ported survivors are killed and the e2e case fails when arrivals stop. Two rules of the fixes still have none (S3) |
| `failing_first` | pass | the author's QA fixes comment shows 27 wrong changes, each exit 1 with its red test, and the before/after runs; I made 15 of 19 fail by unit test and R3 and M6 by the e2e case |
| `no_comments` | pass | one added comment, the doc comment on the exported `Subscriber.onDisconnect` (`realtime.ts:13`), a public API doc comment in the keep list |
| `no_secrets` | pass | `gitleaks` over 9 commits: no leaks; the six new commits, the body, the comments and the author's 91 saved files hold no private address, port, path or credential |
| `live_scenario` | pass | the plan's scenario from `npm run db:reset` on `9697200`, every condition met (`live/live1`) |

## Runs of my first review that I did not repeat

These rest on `96b0d47`, and the six commits change nothing they measure: the 51-order column (N1), the card order through payment and expiry, the layout shift of an arrival and a move, the breaks of lint, typecheck and build, `npm audit` and the lockfile check (no package file changed).

## Not verified

- Only headless Chromium; no screen reader's speech, no other browser.
- Text size set as the root font size. Tailwind's breakpoints are in `rem` and do not follow that, so cells at 768 px and wider exaggerate. A real text-size setting would drop the board to fewer columns. I left the wide-screen cells out of S1 and found nothing there to report. The phone cells, below every breakpoint, stand.
- On `/pay` and `/order-placed` my held refresh signed the customer out partway, as in the first round, so there I checked each state's h1 count, not its message.
- CodeRabbit's review of this head (rate limited).

```json
{
  "verdict": "pass with conditions",
  "commit": "969720076ed982d96eefd3de3e82b8fbb6a82787",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The badge's wrap-anywhere splits words on the customer's /orders that used to fit",
      "evidence": [
        {
          "file": "apps/web/src/shared/ui/classes.ts",
          "line": 55
        },
        {
          "file": "apps/web/src/features/orders/OrdersPage.tsx",
          "line": 89
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "The out-of-date line never shows for a socket that never connects",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/orders/board-live.ts",
          "line": 60
        },
        {
          "file": "apps/web/src/shared/realtime/realtime.ts",
          "line": 83
        }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "The line for a failed fetch and the clearing of a focus request are pinned by no test",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/orders/OrdersBoard.tsx",
          "line": 307
        },
        {
          "file": "apps/web/src/features/admin/orders/OrdersBoard.tsx",
          "line": 153
        },
        {
          "command": "apply R1 R2 R7; npm test -w @poke-life/web; npm run build -w @poke-life/web; npm run test:e2e -- e2e/admin-orders.spec.ts",
          "output": "Tests 503 passed (503); 1 passed"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "A move's message stays on its card after the board caught up",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/orders/board-live.ts",
          "line": 89
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The first round's N1 to N5 stand as left",
      "evidence": []
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "CodeRabbit was rate limited on this head; its debt check passed",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "plan-scope.mjs --pr 68 exit 0: 22 changed, 12 outside, each named under ## Scope"
    },
    "tests_added": {
      "result": "pass",
      "reason": "each listed behaviour has a test that fails without it; twelve ported survivors killed; the e2e case fails when arrivals stop; two fix rules unpinned (S3)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's 27 wrong changes each exit 1; I made 15 of 19 fail by unit test, M6 and R3 by e2e"
    },
    "no_comments": {
      "result": "pass",
      "reason": "only a public API doc comment on Subscriber.onDisconnect (realtime.ts:13), in the keep list"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over 9 commits: no leaks; commits, body, comments and the author's logs hold nothing private"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "the plan's scenario from npm run db:reset on 9697200: every condition met"
    }
  }
}
```

Verdict: pass with conditions

