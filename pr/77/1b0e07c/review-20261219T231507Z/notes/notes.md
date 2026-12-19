# #77 re-review at 1b0e07c — notes

Merge 1b0e07c: GitHub, verified (web-flow), parents 95f00d1 + 29ed617 (= origin/main); tree 98bdfd7 = git merge-tree 29ed617 95f00d1; diff 95f00d1..1b0e07c = packages/config/allure/index.js, index.test.js only; overlap with PR files: none.
Author fix commits: d5d74fa, 95f00d1 (8 files +199 -39).

Clean clone (scratch.sh new 1b0e07c, merge = head):
npm ci 0; lint 0; typecheck 0; unit 856 (11+191+117+537) 0; build 0; lint after 0; db:reset 0 (3 migrations); migrate diff 0 "No difference detected"; prisma dir unchanged since 8fefee5;
test:int 30 files 299 tests 0; e2e 19 passed 0; guards 90/90; module table 15 rows; doc links 15/15 + list 0; planted self-test 30/30; planted --only p72 CAUGHT exit 0;
plan-scope 20 changed, 4 outside all explained, exit 0; pr-title 0; gitleaks origin/main..1b0e07c 10 commits no leaks; 8fefee5..1b0e07c 5 commits no leaks; no env file.
Comments added by fix commits: only doc comments contracts chat.ts:39-42 (adminChatThreadPageQuerySchema), :67-70 (chatSendAckSchema reworded). 'ệ' = e1 bb 87 (U+1EC7, 1 code point).
Commit scan: only <host>:<port> context line.

Mutants (logs/mutations, 1b0e07c): m06 killed (schema "accepts the valid rows" 2,000 ệ); m15 killed (seed delivery test); m17 killed (shows the real admin...); m22 killed 14 tests; m23 killed 3 tests; n1 INTERNAL->NOT_FOUND killed; n2 log with error.message killed; n3 fresh ascendingIds per message SURVIVED (int+unit 18/18); n4 cursor lt->lte SURVIVED 17/17; n5 tie-break reversed SURVIVED 17/17; n6 cursor ignored killed.

N4: ascendingIds new helper in chat.service.ts = copy of orders' withAscendingIds loop (chat may not import orders). Long-lived per ChatService (process). plain randomUUIDv7 100k: 50,017 not ascending; ascendingIds 100k: 0 bad; v7 timestamp never ahead of Date.now(); 5-id burst: µs. Across processes: only ms order (single instance by design). Clock step back Δ -> next send busy-waits Δ (orders' copy resets per order).
N5: live real-admin inbox paging: message on cursor thread between pages -> page 2 [tB], 0 repeats 0 skipped; tie (two threads same lastMessageAt) paged 1 at a time = full list; 6 malformed cursors 400 (incl. old uuid-only cursor, offset time).
Order live: 5 sends at once; o2/o3 same ms and o4/o5 same ms listed in send order; ids and thread ids v7.

Live 8/8: admin 35 ms; unread true; reply 10 ms; cleanup deleted 1; 1/2/1/2 -> 0/0/0/0.
Socket matrix 30/30, 0 wrong deliveries; anon/bad token refused; A after logout still per design; spoof same as r1. HTTP matrix identical to r1.
Acks: empty/blank/NUL/2,001/not object/malformed id VALIDATION_FAILED; unknown & A's thread NOT_FOUND; rate 6th RATE_LIMITED, +9.9 s RATE_LIMITED, +10.1 s ok.
S1/N2: probe constraint -> {ok:false, code:INTERNAL} in 18 ms, 0 rows, no exception event, log `chat_send_failed code=P2039 error=PrismaClientKnownRequestError`, body 0 lines, driver detail 0 lines. DB stopped -> INTERNAL in 4 ms, next INTERNAL, log code=P1001, body 0; after start readyz ok, send ok; QA-DB-DOWN 0 rows.
Cleanup two sandboxes: sb1 0/0/0/0; sb2 9 msgs 3 senders untouched; real thread 16 msgs untouched; real admin kept.
API stopped (pid 1554055 killed, parent gone, port free).

Not repeated from r1: the migration-vs-fresh-Prisma diff and pg_get_constraintdef (prisma dir unchanged since 8fefee5, migrate diff clean); bodies probe (astral lengths; chatSendSchema unchanged); seed-thread live probe (now pinned by a test, m15 killed); job breaks per CI job (no new job touched); planted rule-off run (case unchanged); concurrent thread-open is re-run (race).
