# PR 79 notes, part 4: live (clone of 214ab8b; built API + vite preview, after `npm run db:reset` exit 0)

Servers: `node dist/main.js` (TRUSTED_PROXY_IPS loopback, as e2e) and `vite preview` of the built web; Chromium 1.65.1 headless.

## Plan scenario (s1, fresh reset)
- demo A, Open admin view, Support inbox, 640x800 each, side by side (captures 01-03)
- "Is the salmon fresh today?" in the inbox, marked Unread: 246 ms (limit 2000) - pass
- reply in the drawer: 89 ms (limit 2000) - pass; Unread cleared on open: true
- both reloaded: both messages, in order, in drawer and inbox - pass
- (first run had a probe bug: drawer text read before load; re-run from a new db:reset)
- two tabs of one customer: tab 2 shows tab 1's message after 70 ms

## Who sees what (s1)
- chat frames: customer A own 8 / B's 0 (body and thread id); admin A own 7 / B's 0; customer B own 3 / A's 0; admin B own 3 / A's 0; real admin A 2, B 2 (real scope sees all, by design)
- DOM markers ever seen: customer A [A], admin A [A], customer B [B], real admin [A, B]; admin B [] (positive control failed for that popup: frames are the evidence there)
- inbox rows: admin A 1, admin B 1, real admin 2; API lists the same

## A message's life (s3, s3e, s3a)
- a) pending: states pending:1 -> sent:2 -> pending:2 -> sent:1 on every send (5/5): the sender's own message is in the DOM twice between the broadcast and the ack
- s3a: 10 customer sends: two copies for 2.5-11.4 ms each; a rAF frame drew two copies in 3 of 10 sends (admin popup not measured: init script not active there)
- b) 6 in 10 s: 6th "Not sent: too many messages in a short time..." + Try again, text kept; stored [1,1,1,1,1,0]; Try again after the window stored once
- c) 2,001 chars (maxlength removed): "Not sent: a message has 1 to 2,000 characters." text kept, stored 0; blank "   ": nothing sent, field cleared
- d) db stopped: "Not sent: the message could not be saved" text kept; after start, Try again stored once
- e) db paused gives INTERNAL, not a timeout: pool connectionTimeoutMillis 1000 (apps/api/src/modules/prisma/prisma.service.ts:13) and idle connections dropped -> used WebSocket routing to drop frames instead:
  - e1 ack dropped, broadcast delivered: message shown as sent AND "Not sent: no answer within 10 seconds" + Try again after 10.5 s (2 copies shown, 1 stored); Try again -> stored 2, shown 2
  - e2 ack and broadcast dropped: "Not sent" after 10.4 s, 1 stored; Try again -> stored 2; after reload 2 copies (the disclosed double store)
  - e3 link dropped after the store, before any frame: "Not sent" seen, then cleared after reconnect + refetch; stored 1, shown 1 (the reconnect path works)
  - e4 link closed right after the broadcast, ack lost: after reconnect "Not sent" + Try again stays beside the delivered message (2 shown, 1 stored); never clears
- f) chat.message while the history is held 5 s: frame first true; shown 1 while held, 1 after history (2 history GETs held: open + onConnect)
- g) API pid stopped: "This chat may be out of date" in drawer 54 ms, inbox 61 ms; staff message inserted in the DB while down; API started: both caught up 1.86 s after ready, message shown, stale line gone
