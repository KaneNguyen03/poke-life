# PR 79 review notes, part 1: the bar and the code read

Reviewed commit: 214ab8ba4b4de28f77f4c8916045013c4709b546 (merge of main bdb51d7 into ec47e0d).
Scratch: made with scripts/qa/scratch.sh (folder path not to be published).

## Bar (written before the code)

- Plan PR 18 May touch: apps/web/src/features/chat/**, apps/web/src/features/admin/chat/**, locale files, e2e/**.
  Plus Shell.tsx, routes.tsx, AdminLayout.tsx named under Scope (tests beside them count).
- Change: drawer for customers on every page (Shell, beside main, not inside); not on /admin/login nor under /admin;
  inbox: child route of admin, lazy, nav entry in AdminLayout.
- Unit: pending until ack; unread badge clears when thread opens; admin nav links to inbox; drawer not on /admin/login nor /admin/*.
- Live: db:reset, demo, Open admin view, side by side; "Is the salmon fresh today?" in inbox within 2 s, unread; reply in drawer within 2 s; both remain after both reload.
- Design §7.2.7 drawer on every page for signed-in customers; §7.3 support inbox: threads by last message, unread markers;
  §7.4.1 one main action per screen state; §7.4.6 focus 3px/3px, 44x44 below 640px; §7.4.9 landmarks banner/main/contentinfo;
  §8: chat.message to the thread's customer and admins in scope; chat.send {body} with ack; 5 per 10 s; socket only notifies, refetch over HTTP on reconnect.

## API facts (17)

- GET /chat/thread creates the thread if none (openThread). GET /chat/thread/messages sets customerReadAt = now.
- GET /admin/chat/threads/:id/messages sets staffReadAt (write scope). Admin list: lastMessageAt not null, cursor `<iso>_<id>`.
- chat.send: parse -> rate limit 5/10 s per user -> store -> emit chat.message to user:<customer>, admins:real, admins:<sandbox> -> ack.
  Broadcast is emitted BEFORE the ack, so the sender's own socket receives chat.message before the ack.
- No idempotency key in chatSendSchema.

## Code read (chat-live.ts)

- Outgoing items: key, threadId, body, failure. Pending until ack; ack ok -> removed + take([sent]) merged by id.
- NO_ACK item dropped when a message of own side *lands* (not known before) with the same trimmed body (take()).
- onEvent: known thread -> update lastMessageAt/unread; unknown -> loadThreads() page 1. If open: take([message]) and, if from the other side, loadMessages (moves the server read marker).
- onConnect: loadThreads + loadMessages(open) then stale=false. onDisconnect: stale=true.
- Drawer keyed by user id (new store per user). ChatDrawer returns null when useSlot()==='admin'.
- ChatConversation imports ERROR_LINE from features/orders/OrderPlacedPage (cross-feature import) - check architecture.md.
- Announcer moves between outside the dialog (closed) and inside (open): remount of a role=status with content.

## Candidate issues to test

1. Sender sees the message twice between chat.message and ack (pending item + delivered message). Window = gap between two frames.
2. NO_ACK item stays beside a delivered message when chat.message arrived *before* the ack failed (known -> not "landed").
3. Double store on resend after a > 10 s stall (docker pause the DB).
4. stale cleared by an in-flight refetch after a new disconnect (race).
5. failed (errors.generic) from loadThreads never reset by a later loadThreads success.
6. NO_ACK matched by body only: an unrelated same-text message clears it.
7. Launcher after the footer: outside any landmark (axe region), far down long pages.
