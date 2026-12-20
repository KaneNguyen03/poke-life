## Why

Plan PR 18 (design §7.2 step 7, §7.3): two-way support chat in the browser, on 17's routes and `chat.send`.

## What changed

- `features/chat/chat-live.ts`, one store for both sides. Messages merge by id, so a `chat.message` that lands while the history loads shows once. A send is pending until its ack. `{ok: false, code}` keeps the text with its reason and a quiet "Try again". No ack in **10 s** shows "Not sent", and the mark goes if the message lands after all. A dropped socket shows "out of date" until the reconnect's refetch is done. Unread clears when a thread opens, and only then.
- Drawer: a quiet "Chat with us" (+ "New reply" while unread) opens a modal `<dialog>`: focus stays in it, Escape closes it, focus returns. Replies are announced once in a status line.
- Inbox `/admin/chat`: threads newest first with "Unread", "Load more" on 17's `<lastMessageAt>_<id>` cursor; a new message moves its thread up, rows merge by id. 26 strings each in en and vi.

## Scope

- `apps/web/src/app/Shell.tsx` mounts the drawer after the footer, beside `main`; it renders nothing under `/admin`.
- `apps/web/src/app/routes.tsx`: the lazy `admin/chat` route. `apps/web/src/features/admin/layout/AdminLayout.tsx`: its nav link.
- `apps/web/src/shared/realtime/realtime.ts`: `emitWithAck` (the socket had no send; it refuses at once when not connected, so nothing goes out late), and a subscriber that joins an already connected socket now gets `onConnect` at once. The drawer keeps the customer's socket open, so without it the order page lost its catch-up fetch.

## Tradeoffs

- **Size: 1,428 changed lines, 828 over 600**: source 639, tests 737 (every failure path and live rule of the brief, each red once), locales 52.
- The launcher sits in the page flow after the footer, not floating, so it never covers the builder's sticky bar.
- A lost ack and a failed store look alike after 10 s (17 has no idempotency key): a resend before the message lands stores it twice.
- Left for a later PR: older messages of a long thread (both views show the latest 50, 17's page size).

## Blast Radius

Web only. Every customer page gains the launcher row and, signed in, one `GET /chat/thread` and an open socket. So `e2e/fixtures.ts` `openLiveOrder` accepts a socket joined on an earlier page, and `e2e/tracking.spec.ts` counts the `PREPARING` frame (the first socket now also hears the order's earlier update). Its rule is unchanged.

## Verification

Clean clone of `ec47e0d` merged with `main` (`bdb51d7`): `npm ci`, lint, typecheck, `npm test` (web 587, domain 191, api 117 + 18, contracts 11, config 99 with the Allure map self-test green on #78), build, lint again, `test:int` 299/299, whole e2e 20/20, the chat case three runs out of three: each exit 0. Guards self-test 90/90, `no-exists-only-tests`, `plan-scope`: exit 0.

Red once: 45 wrong changes, each failing its unit test, and the chat e2e case with the inbox not fetching a new thread.

Live (`npm run db:reset`, two tabs): question in the inbox, unread, after 584 ms; reply in the drawer after 263 ms; both after both reloads; the 6th in 10 s refused with its reason, text kept; API stopped and started: both show out of date, then catch up; a second demo sees nothing. All rows pass.

Large text 320–390 px × 100–200 % × en/vi: 40 of 40 cells with no sideways scroll; targets ≥ 44 px at 390; focus ring 3 px, offset 3 px. Tables, logs and the mutants: the verification comment.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

