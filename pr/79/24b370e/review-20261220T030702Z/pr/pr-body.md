## Why

Plan PR 18 (design §7.2 step 7, §7.3): two-way support chat in the browser, on 17's routes and `chat.send`.

## What changed

- `features/chat/chat-live.ts`, one store for both sides. Messages merge by id. An own message new to the list takes the first pending or unconfirmed message of its thread with the same text, so 17's echo and its ack draw one copy. A refusal keeps the text with its reason and a quiet "Try again". With neither an ack in **10 s** nor an echo, a message is "Not confirmed", and its "Try again" says it may send twice. A dropped socket shows "out of date" until the reconnect's refetch is done. Unread clears when a thread opens, and only then.
- Drawer: a quiet "Chat with us" (+ "New reply" while unread) in a region named "Support chat", right after the header, so it is the 9th Tab stop. It floats 1 rem above the bottom, never higher than the header's bottom; on a phone builder it floats at the top, clear of the bar. The modal `<dialog>` keeps focus in, closes on Escape and returns focus. A reply is announced once.
- Inbox `/admin/chat`: threads newest first with "Unread", "Load more" on 17's `<lastMessageAt>_<id>` cursor, a conversation keyed by thread (no draft follows the admin to another customer), and out-of-date and failed-list lines with "Try again". 26 strings each in en and vi.

## Scope

- `apps/web/src/app/Shell.tsx` mounts the drawer between the header and `main`; it renders nothing under `/admin`.
- `apps/web/src/app/routes.tsx`: the lazy `admin/chat` route. `apps/web/src/features/admin/layout/AdminLayout.tsx`: its nav link.
- `apps/web/src/shared/realtime/realtime.ts`: `emitWithAck` (refuses at once when not connected), and `onConnect` at once for a subscriber that joins a connected socket (the drawer keeps the customer's socket open).

## Tradeoffs

- **Size: 1,862 changed lines, 1,262 over 600**: source 682, tests 1,128 (each finding of the review red first), locales 52.
- The launcher is a sticky row, not `position: fixed`: a fixed one covered the header's "Sign out" at 390 px with 200 % text, and on a phone builder only the top keeps it clear of a bar 6.9 to 12.1 rem tall.
- Left as they are, for later PRs: a resend after a lost ack can store twice, and the fix is a client key in 17's `chat.send` (N1). `stale` can be cleared by an earlier catch-up (N2). Mounting costs two `GET /chat/thread` (N5). Both views show the latest 50 messages of a long thread.

## Blast Radius

Web only. Every customer page gains the launcher and, signed in, `GET /chat/thread` and an open socket. So `e2e/fixtures.ts` `openLiveOrder` accepts a socket joined earlier, and `e2e/tracking.spec.ts` counts the `PREPARING` frame (same rule).

## Verification

Clean clone of `24b370e` merged with `main` `bdb51d7`, each exit 0: `npm ci`, lint, typecheck, `npm test` (web 609, domain 191, api 117 + 18, contracts 11, config 99), build, lint again, `test:int` 299/299, whole e2e 22/22, the chat spec three times (3/3 each), guards 90/90, `no-exists-only-tests`, `plan-scope`, `pr-title`.

Red first: 13 new unit tests and the B1 and launcher e2e tests fail on `214ab8b`. The review's surviving mutants Q03b, Q04, Q05 (e2e), Q06, Q07b, Q12 and Q13, and 11 more on the new code, each fail a test; the e2e fails without B1's key.

Live, from `npm run db:reset`: unread in the inbox after 161 ms, the reply in the drawer after 144 ms, both kept after both reloads, one copy drawn per send. The real admin's draft did not follow it to a second customer's thread, and the reply went only to that thread. The refusal, the drop and catch-up, and a second demo seeing nothing: all pass. Large text: 40 cells, none scrolls sideways or puts the launcher over the bar or the header. Tables and logs: the verification comment.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

