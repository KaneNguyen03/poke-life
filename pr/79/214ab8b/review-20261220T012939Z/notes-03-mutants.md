# PR 79 notes, part 3: breaking it on purpose (clone of 214ab8b, one change at a time, restored after each)

Unit: `npx vitest run --root apps/web <the chat test files or realtime.test.ts>`; e2e: `npm run build -w @poke-life/web` then `npx playwright test <specs>`.

| # | Wrong change | Command scope | Exit | Result | Caught by |
|---|---|---|---|---|---|
| Q01 | pending messages not shown until the ack (conversation() drops failure===null) | chat units | 1 | killed | ChatDrawer "shows as pending until its ack" |
| Q02 | an INTERNAL refusal leaves the message pending for ever | chat units | 1 | killed | chat-live INTERNAL refusal + "refusal when it opens again" |
| Q03 | a live chat.message appended without merge | chat units | 1 | killed (indirectly) | the NO_ACK test (mark no longer dropped), not a "shown once" assertion |
| Q03b | the acked message appended without merge by id (sender sees own message twice, as the server sends chat.message before the ack) | chat units + chat e2e (E3) | 0 / 0 | SURVIVED | none |
| Q04 | no read marker for a message read live in an open thread/drawer (onEvent refetch removed) | chat units + chat e2e (E4) | 0 / 0 | SURVIVED | none |
| Q05 | inbox hides "Unread" once the pointer is over the thread | chat units | 0 | SURVIVED | none (SSR tests cannot hover; e2e clicks) |
| Q06 | a reconnect fetches the customer's messages with the drawer closed (moves the read marker, clears the badge without opening) | chat units + chat e2e (E5) | 0 / 0 | SURVIVED | none |
| Q07a | drawer hidden only under /admin/ (renders on /admin) | chat units | 1 | killed | "renders nothing on /admin" |
| Q07b | drawer renders for an ADMIN account in the customer slot | chat units | 0 | SURVIVED | none |
| Q08 | "Load more" drops the cursor | chat units | 1 | killed | paging tests |
| Q09 | emitWithAck sends on an existing but disconnected socket | realtime.test | 1 | killed | "refuses at once ... while it is not connected" |
| Q10 | the at-once onConnect dropped | realtime.test + order e2e (E1) | 1 / 1 | killed | realtime "tells a subscriber that joins..."; e2e: 4 tests (orders:143, tracking:45, :85, :129) time out at fixtures.ts:109 `started >= 2` |
| Q11 = E2 | Q10 + openLiveOrder waits for one order fetch, not two (the e2e wait loosened) | order e2e | 0 | SURVIVED (7 passed) | none: the `started >= 2` wait is the only e2e guard of the catch-up fetch; live tracking itself still works through the user room |
| Q12 | an own message clears an unread marker | chat units | 0 | SURVIVED | none |
| Q13 | a thread-list refetch marks the open thread unread again | chat units | 0 | SURVIVED | none |
| Q14 | no-ack mark matched without trimming | chat units | 1 | killed | NO_ACK test ('Hello? ') |
| Q15 | at-once onConnect wakes every subscriber | realtime.test | 1 | killed | "and only that one" |
| Q16 | a refusal empties the kept text | chat units | 1 | killed | 6 tests |

Killed 11 of 18 unit-level (Q01, Q02, Q03, Q07a, Q08, Q09, Q10, Q14, Q15, Q16 + E1); survived: Q03b, Q04, Q05, Q06, Q07b, Q12, Q13, and E2.
Logs: logs/mutants/*.txt and logs/mutants-e2e/*.txt (diff, command, exit, output).
