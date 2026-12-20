# Review 6427553848 on #79

- Reviewed commit: `214ab8ba4b4de28f77f4c8916045013c4709b546`
- Submitted: 2026-12-20T01:33:37Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/79#pullrequestreview-6427553848

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 214ab8ba4b4de28f77f4c8916045013c4709b546, run in a fresh scratch clone on the project's shared build host (the head merged with `main` `bdb51d7`: the same tree, `3fd8ee5`).

**Verdict: fail.** Everything the plan asks for passes, live and in CI: the drawer, the inbox, unread, paging, the shared socket and the e2e changes. But the inbox's reply box keeps a draft when the admin opens another customer's thread, and "Send" then delivers that reply to the other customer (B1). Five Should-fix items follow, each with a small fix inside 18's own paths.

Logs (redacted): [pr/79/214ab8b/review-20261220T012939Z](https://github.com/KaneNguyen03/poke-life/tree/9819d6d08c780a5ce088a005402c29765edfb325/pr/79/214ab8b/review-20261220T012939Z): `checks/` (each command), `mutants/` and `mutants-e2e/` (each wrong change: diff, command, exit, output), `live/` (each probe's log and results), `probe/` and `scripts/` to replay.

## What I ran

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0, lockfile only |
| Lint | `npm run lint` | exit 0 |
| Types | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0: web 587/587, domain 191, api 117 + 18, contracts 11, config 99 |
| Build, then lint again | `npm run build`, `npm run lint` | exit 0, exit 0; `ChatInbox` is its own 2.5 kB lazy chunk |
| Integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | 299/299, exit 0 |
| e2e, whole suite | `npm run test:e2e` | 20 passed, exit 0 |
| e2e chat, three runs | `npx playwright test e2e/chat.spec.ts` ×3 | 1 passed each, exit 0 ×3 |
| Scope | `node scripts/guards/plan-scope.mjs --pr 79` | exit 0: route plan PR 18; 8 paths outside, all named under `## Scope` |
| Title | `node scripts/guards/pr-title.mjs --title "feat(chat): customer drawer and admin inbox"` | exit 0 (break: `feat(chat): Customer drawer.` exit 1) |
| Guards | `node scripts/guards/guards.test.mjs`; `node scripts/guards/no-exists-only-tests.mjs` | 90/90; 111 checked, 0 refused |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD" --redact` | 9 commits, no leaks |
| Private details | scan of the 9 commits (messages and added lines) and the author's 42 files under `qa-logs` `pr/79/` | commits: 0; logs: 4 `Datasource` lines, each already masked |
| Comments | `git diff -U0 origin/main...HEAD`, grep `//`, `/*`, ` * `, `#` | 3 hits, all doc comments on exported APIs: `realtime.ts` `Subscriber.onConnect` and `emitWithAck`, `e2e/fixtures.ts` `openLiveOrder` |
| Merge commit | `git diff --name-only ec47e0d 214ab8b` | only `packages/config/allure/index.js` and `index.test.js` (#78); no file of this PR; the 20 PR files are byte-identical to `ec47e0d` |
| Merge result | `git merge-tree --write-tree origin/main 214ab8b` | `3fd8ee5`, the tested tree |
| CI | `gh pr checks 79` | every job green on `214ab8b`; e2e "20 passed" with no retry; unit counts as above |
| Body | 39 lines, the six fixed headings | figures match: 1,428 = 639 source + 737 tests + 52 locales (`git diff --numstat`); test counts as mine |
| Live | the plan's scenario from `npm run db:reset`, and probes for items 2 to 6 of the brief (below) | see "Live" |

### Breaking it on purpose (one change at a time, restored after each; `logs/mutants*`)

Unit runs: `npx vitest run --root apps/web` on the three chat test files, or `realtime.test.ts`. e2e runs: `npm run build -w @poke-life/web`, then `npx playwright test` on the named specs.

| # | Wrong change | Exit | Result |
|---|---|---|---|
| Q01 | a pending message is not shown until its ack | 1 | killed ("shows as pending until its ack") |
| Q02 | an `INTERNAL` refusal leaves the message pending for ever | 1 | killed |
| Q03 | a live `chat.message` appended without the merge by id | 1 | killed, but only by the no-ack test, not by a "shown once" assertion |
| Q03b | the acked message appended without the merge by id, so the sender sees it twice (17 sends the echo before the ack) | 0, and chat e2e 0 | **survived** (S1) |
| Q04 | no read marker for a message read live in an open thread or drawer (`chat-live.ts:168` removed) | 0, and chat e2e 0 | **survived** (S2) |
| Q05 | the inbox hides "Unread" once the pointer is over a thread | 0 | **survived** (S2) |
| Q06 | a reconnect fetches the customer's messages with the drawer closed, moving the read marker without opening | 0, and chat e2e 0 | **survived** (S2) |
| Q07a | the drawer hidden only under `/admin/`, so it shows on `/admin` | 1 | killed |
| Q07b | the drawer shown to an `ADMIN` account signed in on the customer slot | 0 | **survived** (N4) |
| Q08 | "Load more" drops the cursor | 1 | killed |
| Q09 | `emitWithAck` sends on a socket that exists but is not connected | 1 | killed |
| Q10 | the at-once `onConnect` dropped | 1, and order e2e 1 | killed: the realtime test, and 4 e2e tests (`orders.spec.ts:143`, `tracking.spec.ts:45`, `:85`, `:129`), all at `e2e/fixtures.ts:109` |
| Q11 | Q10, with `openLiveOrder` waiting for one order fetch instead of two (the e2e wait loosened) | 0 (7 passed) | **survived**: that wait is the only e2e guard of the catch-up fetch (see the shared socket below) |
| Q12 | the user's own message clears an unread marker | 0 | **survived** (S2) |
| Q13 | a thread-list refetch marks the open thread unread again | 0 | **survived** (S2) |
| Q14 | a no-ack mark matched without trimming | 1 | killed |
| Q15 | the at-once `onConnect` wakes every subscriber | 1 | killed ("and only that one") |
| Q16 | a refusal empties the kept text | 1 | killed (6 tests) |

Killed 10 of 18, survived 8. None of the author's 44 mutants (named in `mutants.json` and `mutants-round2.json` on `qa-logs`) is one of these survivors. No test reads its expected value from the code under test.

## Live (built API and `vite preview` of this tree, Chromium 1.65; `logs/live`)

- **The plan's scenario**, from `npm run db:reset` (exit 0), with a demo and its "Open admin view" tab side by side at 640 × 800:
  - "Is the salmon fresh today?" was in the inbox, marked "Unread", after **246 ms** (limit 2 s).
  - The reply was in the drawer after **89 ms**.
  - Opening the thread cleared "Unread".
  - Both messages were there, in order, after both tabs reloaded.
  - **Pass.**
- **Who sees what** (demos A and B in two browser contexts, the real admin in a third, every socket frame recorded):
  - Customer A received 8 frames of its own thread and none with B's thread id or text. Admin A: 7 and 0. Customer B: 3 and 0. Admin B: 3 and 0.
  - The real admin received both threads, as its scope allows.
  - Each sandbox inbox listed 1 thread; the real admin's listed 2.
  - Neither customer's page ever held the other demo's marker text, even briefly (a MutationObserver over the whole document). A second tab of customer A showed tab 1's message after 70 ms.
- **A message's life:**
  - The 6th message in 10 s was refused "too many messages…", its text kept, with "Try again"; 5 of 6 were stored, and Try again after the window stored it once.
  - A 2,001-character body (with `maxlength` removed): refused with the 1 to 2,000 reason, text kept, nothing stored. A blank body: nothing sent.
  - With the database stopped: "could not be saved", text kept; after the database started, Try again stored the message once.
  - A `chat.message` that arrived while the history request was held for 5 s was shown once, before and after the history arrived.
  - API stopped: "This chat may be out of date" showed in the drawer after 54 ms and in the open inbox thread after 61 ms. A staff message was stored in the database while the API was down; after a restart both views showed it 1.9 s after the API was ready, and the warning cleared.
  - The lost-ack cases are in S1 and N1.
- **Unread and paging:**
  - Hovering kept "Unread" and "New reply", on screen and on the server.
  - Opening a thread or the drawer cleared them, and they stayed cleared after a reload.
  - A message read live in an open drawer or thread stayed read after a reload. "New reply" survived a reconnect with the drawer closed.
  - With 31 threads, a message on a listed thread moved it to the top. A page-2 thread messaged between pages was fetched to the top. After "Load more": 31 rows, 31 distinct, the same set and order as the database.
- **The shared socket:**
  - The order page reused the drawer's socket (1 socket for the slot) and showed "Preparing" 66 ms after the admin moved the order, with the live region saying it, and Cancel gone.
  - After a chat message on the same socket, "Out for delivery" showed in 69 ms.
  - The orders board showed a new order's card 166 ms after it was placed.
- **Accessibility and layout** (390 px unless named):
  - The launcher is the 22nd Tab stop. Enter opens the modal drawer with focus on "Close"; 8 Tabs stay inside; Escape closes it and focus returns to the launcher.
  - The focus ring is 3 px `focus` with a 3 px offset (launcher, Send). No target in the drawer, the page or the inbox is under 44 × 44.
  - No sideways scroll at 320 and 390 px, 100 and 200 %, in en and vi (8 cells × 3 views, all 0 px).
  - Dark mode uses the §7.4.2 dark values: dialog `surface` #262019, bubbles `brand-soft` #4a2a1e and `surface-muted` #30281f, pill `on-accent` on `accent`.
  - No "Chat with us" on `/admin`, `/admin/chat`, `/admin/orders`, `/admin/catalog`, `/admin/stats` or `/admin/login` while the customer slot is signed in.

## Blockers

**B1. The inbox keeps a reply typed for one customer when the admin opens another thread, and "Send" delivers it to the other customer.**

- **Where:** `apps/web/src/features/admin/chat/ChatInbox.tsx:88` renders one `ChatConversation` for whichever thread is open, with no `key`. Its draft is component state (`apps/web/src/features/chat/ChatConversation.tsx:39`), so it survives the switch. `send` then takes the destination from `state.openId` (`chat-live.ts:235-240`), which is now the second thread.
- **Live** (`live/s7-coderabbit.txt`, capture `27-inbox-draft-carried-to-another-customer.png`, real admin, two threads):
  - typed "DRAFT typed for the first customer" in the first thread, then clicked the second;
  - the field still held the draft;
  - "Send" stored it in the second customer's thread: `{"fieldAfterSwitch":"DRAFT typed for the first customer","wentToSecond":true,"wentToFirst":false}`.
- **Why it blocks:** the brief puts "a message shown to the wrong person" first among the costliest errors. A reply often carries one customer's order or address, and focus goes to the thread heading, so an admin who types more appends to the leftover text. The web deploys on every merge.
- **No test catches it:** the inbox tests render one state at a time.
- **Fix:** `key={shown.id}` on that `ChatConversation` (or drafts kept by thread id), and a test that switches threads with a draft typed. CodeRabbit raised the same (Major, `ChatInbox.tsx:88`).

## Should fix

**S1. The sender's own `chat.message` and its ack are not reconciled.**

17's gateway emits the message before it returns the ack (`apps/api/src/modules/chat/chat.gateway.ts:70-71`). The store keeps the pending copy until the ack (`chat-live.ts:184-192`), and `take` drops a "Not sent" copy only when the matching message is new to the list (`chat-live.ts:101-111`). Measured live:

- **Every send shows the message twice for a moment** (`live/s3a-double.txt`). The customer's own message was in the list twice for 2.5–11.4 ms on each of 10 sends, and an animation frame was drawn with both copies in 3 of the 10.
- **A lost ack after the echo leaves a contradiction that never clears.** The captures `10-life-ack-lost-sent-and-not-sent.png` and `12-life-between-frames.png` (`live/s3e-lost-ack.txt`) show the drawer with the message delivered and, beside it, "Not sent: no answer within 10 seconds … Try again":
  - e1: the ack frame dropped while the echo arrived;
  - e4: the link closed right after the echo, before the ack. This one stays after the reconnect and its refetch.
  - The database held 1 copy, and "Try again" stored a 2nd.
- **No test drives the server's real order** (echo, then ack): mutant Q03b, the acked message appended without the merge by id, survives the unit tests and the chat e2e.
- **Fix, in `chat-live.ts`:** when an own-side message arrives, drop the first pending or "Not sent" outgoing item of that thread with the same trimmed body, and ignore that item's later ack or timeout. Add tests for echo-then-ack (one copy, at all times) and echo-then-timeout (no "Not sent"). CodeRabbit raised the second half (`chat-live.ts:190`).

**S2. The "and only then" half of the unread rule, and the read marker for a message read live, have no test.**

The code is right live (`live/s4-unread-paging.txt`: hover kept the marker; a reconnect with the drawer closed kept "New reply"; a message read live stayed read after a reload). But these wrong changes all pass every test:

- Q04: the refetch that moves the read marker removed (`chat-live.ts:168`);
- Q06: a reconnect fetching the customer's messages, and so clearing the badge, with the drawer closed (`chat-live.ts:209`);
- Q12: the user's own message clearing an unread marker (`chat-live.ts:161`);
- Q13: a list refetch marking the open thread unread again (`chat-live.ts:141`);
- Q05: "Unread" hidden on hover (`ChatInbox.tsx:55`).

The author's brief names this rule ("read markers clearing the unread badge when a thread opens, and only then"). **Fix:** unit tests that assert:

- the messages path is fetched for an other-side message in the open thread;
- `onConnect` with the drawer closed fetches no messages;
- an own message keeps `unread`;
- a list refetch keeps the open thread read;
- in the e2e, "Unread" survives a hover.

**S3. New messages are not always announced once.**

- **Inbox:** the first message of a conversation the inbox does not list yet is announced twice. The single status region (`ChatInbox.tsx:34`) first reads "New message from : A question for the announcer", with a blank name, because the thread list is still loading (`chat-live.ts:165`). It then changes to "New message from Demo guest: …" (`live/s6-a11y-layout.txt`, announcements). That is every new conversation, the plan's own question included.
- **Drawer:** the announcer is unmounted and remounted on every open and close (`apps/web/src/features/chat/ChatDrawer.tsx:27`, `:46`, `:71`). The last reply is put into a fresh status region each time: two insertions per reply in the probe. Whether a screen reader repeats a freshly inserted region varies, but the text is offered twice.
- **Fix:** announce in the inbox only once the sender's name is known (or with a fixed fallback name). Clear `arrived` when the drawer opens or closes. Add a test across open and close.

**S4. The inbox shows neither "out of date" nor a failed list unless a thread is open.**

Both lines live only inside `ChatConversation` (`ChatConversation.tsx:49-58`), which the inbox renders only for an open thread (`ChatInbox.tsx:83-98`). Live (`live/s7-coderabbit.txt`, captures `28-inbox-dropped-no-thread-open.png`, `29-inbox-list-failed.png`):

- with no thread open, the API stopped: no warning, and the 20 rows looked current;
- a 500 on the first `GET /admin/chat/threads`: "Loading the conversations…" stayed on screen, with no error and no way to retry.

The brief asks that "the drawer and the inbox show they are out of date". **Fix:** render the stale and failed lines in `InboxView` above the list, and show the failed line instead of "Loading" when the first page fails. CodeRabbit raised both (`ChatInbox.tsx:39`, `:83`).

**S5. The launcher is at the end of the page, outside every landmark, so a customer cannot find it without scrolling to the end.**

It renders in a `div` after the footer (`apps/web/src/features/chat/ChatDrawer.tsx:29`, mounted at `apps/web/src/app/Shell.tsx:26`). Live (`live/s6-a11y-layout.txt`):

| Page | Distance down at 390 × 844 | At 1280 × 800 |
|---|---|---|
| Menu (`/`) | 5,352 px of 5,420, 6.3 screens | 3.5 screens |
| Builder (`/build`) | 4.5 screens | 3.0 screens |

- It is the last Tab stop on the page, and in no landmark (`inLandmark: false`).
- Its "New reply" pill, the only visible sign of a reply while the drawer is closed, is just as far down. A customer who asks a question and goes back to the menu does not see the answer arrive.
- The builder's sticky bar does not cover it at the bottom.

§7.2 step 7 asks for "a drawer on every page". The drawer renders on every page, but you can open it only from the end of each page. **Fix, inside `ChatDrawer.tsx`:** a fixed launcher, raised above the builder's bar by the height the builder already sets as `scroll-padding-bottom`, in a labelled `complementary` landmark. Or record with Kane that the end of the page is the intended place.

## Notes

- **N1. The double store on a resend is real, and the reconnect path is handled.**
  - Ack and echo both lost on a live connection (e2): "Not sent" after 10.4 s, and Try again stored the message twice; both copies are there after a reload.
  - Link dropped after the store (e3): "Not sent" showed, then cleared after the reconnect and its refetch, with 1 copy.
  - A stalled database does not produce it here: the API's pool gives up after 1 s (`apps/api/src/modules/prisma/prisma.service.ts:13`), so a stalled database ends in `INTERNAL` and nothing is stored.
  - Details and the smallest fix are under "The author's departures".
  - The `NO_ACK` text "Not sent: no answer within 10 seconds" (`en.json:144`, `vi.json:144`) is wrong twice over: it shows at once when the socket is down, and for messages that were stored. "Not confirmed" says what is known.
- **N2.** `stale` is cleared by the previous catch-up even after a newer disconnect. It is also cleared when the catch-up failed, because both loaders swallow their errors (`chat-live.ts:207-213`). A connection-generation guard would fix it (CodeRabbit, `chat-live.ts:211`; read, not reproduced).
- **N3.** A "Not sent" mark is dropped by any own message with the same text, from any thread (`chat-live.ts:108`). On the customer side, `loadMessages`'s status guards compare the real thread id with `'own'`, so a later successful refetch never clears an earlier error (`chat-live.ts:119-121`). CodeRabbit raised both; read, not reproduced.
- **N4.** No test pins the drawer's `CUSTOMER` check (`ChatDrawer.tsx:89`; Q07b survived): an admin account on the customer slot would get a drawer whose `GET /chat/thread` is refused.
- **N5. Extra requests and a thread row for every customer** (blast radius).
  - Each customer page mount requests `GET /chat/thread` twice: once from `follow` (`chat-live.ts:204`), once from the at-once `onConnect`.
  - Opening the drawer before the socket connects requests the history twice (2 held requests in `live/s3-life.txt` f).
  - 17's `GET /chat/thread` creates a thread row the first time any signed-in customer views any page. Harmless: empty threads are not listed.

## The author's departures

**1. The shared socket client** (`realtime.ts:114-123`, `:152`): **accepted.** Both changes are right and cost the other pages nothing.

- **`emitWithAck` and the at-once `onConnect`, against every caller of `realtime.ts`:**
  - `emitWithAck` has one caller, the chat store. It refuses at once when the socket is down, so nothing goes out late (Q09 killed).
  - The at-once `onConnect` restores 13's contract: `onConnect` means "fetch what you missed", and a subscriber that joins an open socket now gets it.
  - For the order page (`order-live.ts:28`) it cancels the page's first fetch and refetches after the subscription is in place, which closes a small race. Live tracking works either way, through the `user:` room: with the at-once call removed and the e2e wait loosened (Q11), all 7 order tests pass.
  - The orders board (`board-live.ts:106`) is always the first subscriber on the admin slot (the drawer is not under `/admin`, and the inbox and the board are separate routes), so it behaves as before.
  - The chat store gets one extra `GET /chat/thread` per mount (N5).
- **Live, both pages unchanged** with the drawer's socket open: Preparing in 66 ms with its live region, and the board's new card in 166 ms.
- **The two e2e diffs lose no assertion, wait or case.**
  - `e2e/fixtures.ts`: `openLiveOrder` now accepts a socket joined on an earlier page. It still waits for two order fetches and none pending (`:109`); that wait is what fails without the at-once `onConnect` (Q10: 4 tests).
  - `e2e/tracking.spec.ts` (the "next visitor" test, `:85-127`): it now counts the PREPARING frame, then requires the first socket's count of this order's frames to be unchanged after the sign-out, and 0 for the second visitor. The rule (nothing after the sign-out, nothing of the previous visitor) is kept, as is the check of exactly one closed and one open socket.

**2. A lost ack and a failed store look alike after 10 s:**

- **Who meets it, and when (N1):**
  - A slow network or a reconnect alone does not store twice. When the link drops, the reconnect refetch clears the "Not sent" mark before a resend (e3), and a resend while the socket is down sends nothing.
  - The double store needs the ack to be lost while the connection stays up: a server stall over 10 s, or a one-way loss. That is rare, but a customer can meet it.
  - The contradictory "sent and Not sent" state is S1, and is this PR's to fix.
- **What fixes the double store for good is 17's.** The smallest fix:
  - an optional client key in `chat.send` (`packages/contracts/src/chat.ts:56`), stored unique per sender by 17's API (`chat.service.ts` `send`, one migration), which returns the stored message for a repeated key;
  - 18 then resends with the same key.
- **Recommendation:** a follow-up PR on 17's paths. Until then, the "Not confirmed" wording of N1.

**3. The launcher in the page flow, after the footer:** **not accepted as is (S5).**

- It meets the words of §7.2 step 7: the drawer is on every page.
- But a customer cannot find it on a long page without scrolling to the end: 6.3 screens down on the phone menu.
- "Never covers the builder's bar" is just as true of a fixed launcher raised above that bar.

**4. Older messages of a long thread (both views show the latest 50):** **accepted as disclosed.** No later plan section names it, so it needs an owner. Until then, a thread with more than 50 messages shows only the latest 50, in both views.

**5. 1,428 changed lines, 828 over 600:** **accepted.** The excess is tests (737 lines) and locales (52); the source is 639.

**6. The tests beside `Shell.tsx`, `routes.tsx` and `AdminLayout.tsx` are filed under those files' features:** **accepted.** The Allure map files by path; `e2e/chat.spec.ts` carries the `Chat` feature (`:8`).

## CodeRabbit

It reviewed this head (8 inline comments, 1 Major). Each comment, classified:

| Comment | Class | Where it is in this review |
|---|---|---|
| `ChatInbox.tsx:88`: draft kept across threads | Major, real, reproduced | B1 |
| `chat-live.ts:190`: echo before the timeout | real, reproduced | S1 |
| `ChatInbox.tsx:39`: failed list shown as loading | real, reproduced | S4 |
| `ChatInbox.tsx:83`: no stale line without a thread | real, reproduced | S4 |
| `chat-live.ts:211`: stale cleared by an earlier catch-up | real, read | N2 |
| `chat-live.ts:108`: "Not sent" matched across threads | real, read | N3 |
| `chat-live.ts:119`: customer alias in the status guards | real, read | N3 |
| `en.json:144`: "10 seconds" on an immediate refusal | real, reproduced (e3) | N1 |

## Not verified

- **Screen readers.** No screen reader was run. S3 rests on the text placed in `role="status"` regions, recorded with a MutationObserver.
- **The admin popup's DOM.** The in-page observers did not run in the "Open admin view" popup of demo B, nor in the admin popup in the double-copy probe. For admin B the socket frames are the evidence, and the admin's double copy was not measured: the code path is the same as the customer's.
- **The `stale` race (N2) and the thread-scope matching (N3)** were read in the code, not reproduced.
- **Server.** The live runs used the built API and `vite preview` (as the e2e does), not `npm run dev`. The code is the same tree.
- **Browsers.** Only Chromium. No real phone; the 390 and 320 px runs are viewport emulation.

## Checklist

| Item | Result | Evidence |
|---|---|---|
| `scope` | pass | `plan-scope.mjs --pr 79` exit 0. The 8 paths outside "May touch" are named under `## Scope`. The merge commit adds only #78's two files. |
| `tests_added` | fail | A test exists for each behaviour, but some do not fail without the code: the read marker for a message read live, `onConnect` with the drawer closed, own messages and unread, and the server's echo-then-ack order (Q03b, Q04, Q06, Q12, Q13 survived; S1, S2). The draft per thread (B1) has no test. |
| `failing_first` | pass | The author's `mutants.json` and `mutants-round2.json` (`qa-logs` `pr/79/ec47e0d/build-20261220T004103Z/mutants/`) record each wrong change with `npx vitest run`, exit 1 and the failing test names, and the change in `mutate.py`. The chat e2e red is in `verify-ec47e0d/14-e2e-chat-red.txt`. |
| `no_comments` | pass | 3 added comments, each a doc comment on an exported API (`realtime.ts` `Subscriber.onConnect`, `emitWithAck`; `e2e/fixtures.ts` `openLiveOrder`). No JSX or CSS comment. |
| `no_secrets` | pass | gitleaks: 9 commits, no leaks. The commits hold no address, port, path or credential. The author's 4 `Datasource` lines are masked. |
| `live_scenario` | pass | From `npm run db:reset`: question in the inbox, marked Unread, in 246 ms; reply in the drawer in 89 ms; both messages after both reloads. |

The head was still `214ab8b` when this review was written.

```json
{
  "verdict": "fail",
  "commit": "214ab8ba4b4de28f77f4c8916045013c4709b546",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "The inbox keeps a reply typed for one customer when another thread opens, and Send delivers it to that customer",
      "evidence": [
        { "file": "apps/web/src/features/admin/chat/ChatInbox.tsx", "line": 88 },
        { "file": "apps/web/src/features/chat/ChatConversation.tsx", "line": 39 }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The sender's own chat.message and its ack are not reconciled: a double copy on every send, and Not sent beside a delivered message after a lost ack",
      "evidence": [
        { "file": "apps/web/src/features/chat/chat-live.ts", "line": 101 },
        { "file": "apps/web/src/features/chat/chat-live.ts", "line": 184 }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "No test pins the read marker for a message read live, or the 'only then' half of the unread rule",
      "evidence": [
        { "file": "apps/web/src/features/chat/chat-live.ts", "line": 168 },
        { "file": "apps/web/src/features/chat/chat-live.ts", "line": 209 }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "New messages are not always announced once: a blank name first in the inbox, and a re-insert on every drawer open and close",
      "evidence": [
        { "file": "apps/web/src/features/admin/chat/ChatInbox.tsx", "line": 34 },
        { "file": "apps/web/src/features/chat/ChatDrawer.tsx", "line": 46 }
      ]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "The inbox shows neither out of date nor a failed list unless a thread is open",
      "evidence": [
        { "file": "apps/web/src/features/admin/chat/ChatInbox.tsx", "line": 39 },
        { "file": "apps/web/src/features/admin/chat/ChatInbox.tsx", "line": 83 }
      ]
    },
    {
      "id": "S5",
      "severity": "should-fix",
      "title": "The launcher sits after the footer, outside every landmark, 6.3 screens down on the phone menu",
      "evidence": [
        { "file": "apps/web/src/features/chat/ChatDrawer.tsx", "line": 29 },
        { "file": "apps/web/src/app/Shell.tsx", "line": 26 }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "A resend after a lost ack stores twice (17 has no idempotency key); the NO_ACK wording is wrong",
      "evidence": [{ "file": "apps/web/src/shared/i18n/locales/en.json", "line": 144 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "stale is cleared by an earlier catch-up after a newer disconnect, and when the catch-up failed",
      "evidence": [{ "file": "apps/web/src/features/chat/chat-live.ts", "line": 211 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Not sent matched by text across threads; customer status guards compare the thread id with 'own'",
      "evidence": [{ "file": "apps/web/src/features/chat/chat-live.ts", "line": 108 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "No test pins the drawer's CUSTOMER role check",
      "evidence": [{ "file": "apps/web/src/features/chat/ChatDrawer.tsx", "line": 89 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "Two GET /chat/thread per mount and two history requests before the socket connects",
      "evidence": [{ "file": "apps/web/src/features/chat/chat-live.ts", "line": 204 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope exit 0; the 8 paths outside are named under Scope; the merge commit adds only #78's files" },
    "tests_added": { "result": "fail", "reason": "Q03b, Q04, Q06, Q12, Q13 survive every test (S1, S2); the draft per thread has no test (B1)" },
    "failing_first": { "result": "pass", "reason": "the author's mutants.json and mutants-round2.json on qa-logs record each change, command, exit 1 and failing test" },
    "no_comments": { "result": "pass", "reason": "3 added comments, all doc comments on exported APIs" },
    "no_secrets": { "result": "pass", "reason": "gitleaks clean on 9 commits; no private detail in commits; author's Datasource lines masked" },
    "live_scenario": { "result": "pass", "reason": "from db:reset: inbox Unread in 246 ms, drawer reply in 89 ms, both kept after both reloads" }
  }
}
```

Verdict: fail

