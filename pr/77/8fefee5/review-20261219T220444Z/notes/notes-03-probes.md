# Live + probes on 8fefee5 (own built API, own DB, own socket clients)

Live scenario (plan PR 17): all 8 rows pass. admin received 115 ms; reply 50 ms; cleanup deleted 1; rows 1/2/1/2 -> 0/0/0/0.

Probes (logs/probes):
- race: R 4 concurrent chat.send on 2 sockets, no thread yet -> 4 ok, 1 thread; B 10 concurrent GET /chat/thread -> 200 x10, 1 id; A GET+send at once -> same thread. DB: 1 thread per customer.
- socket matrix: 6 senders (A sb1 cust, B sb2 cust, R real cust, adm1, adm2, real admin) x 5 targets (none, tA, tB, tR, tX random) = 30 rows, 0 fails. Listeners A, B, R, adm1, adm2, real, A-after-logout; wrong rooms got nothing. anon + bad token sockets: connect_error UNAUTHENTICATED, 0 received.
- A logout 204; refresh after 401 REFRESH_REUSED; A's open socket still receives and sends (ok); new socket with same access token connects -> per design §6.2 (revocation at next refresh, ≤15 min) and §8 (disconnect at token expiry).
- spoof: A {senderId:B, customerId:B, sandboxId:sb2} -> stored in tA with sender A, delivered to A/A2/adm1/real only; adm2 {threadId:tA, sandboxId:sb1, senderId:adm1} -> NOT_FOUND; B {threadId:tA, customerId:A, senderId:A} -> NOT_FOUND.
- HTTP matrix 7 callers x 8 cells: all per design; B 403 identical for tA and tX (no existence leak); adm2 tA 404 = tX 404; bad id 400. Query spoof: adm2 ?sandboxId=sb1 -> 400; B /chat/thread?customerId=A -> 200 B's own (ignored); B messages?customerId=A -> 400.
- rate: 5 across two sockets ok, 6th RATE_LIMITED; first createdAt+9,900 RATE_LIMITED; +10,100 ok. (ms-exact edges: int test with ManualClock + my mutations)
- bodies: zod 4.6.7 .max counts CODE POINTS, not UTF-16 units: 2000 astral (4000 units) ACCEPTED, stored char_length 2000 bytes 8000; 2001 astral refused; ZWJ family x286 (2002 cp) refused; e+combining x1001 refused. So API limit == CHECK (char_length on UTF8 = code points). PR body's "body limit counts UTF-16 units, stricter than the CHECK's characters" is WRONG (harmless direction). Lone surrogate stored as U+FFFD; ack returns stored body.
- store throws (probe constraint qa_probe_fail): NO ack (client 8 s timeout); `exception` {status:error, message:'Internal server error', cause:{pattern:'chat.send', data:{body}}}; 0 rows; socket stays; next send ok. API log: WsExceptionsHandler logs PrismaClientKnownRequestError whose driverAdapterError.cause.detail = "Failing row contains (..., <body>, ...)" -> message body logged (§6.1 forbids). Today unreachable through validation (schema mirrors the only CHECK exactly).
- DB stopped: NO ack (8 s), same exception event; next send also no ack; after start: readyz ok, send ok; QA-DB-DOWN row 0 (lost, sender told only by exception event / timeout). No body in log for this case.
- seed thread (inserted via SQL; 6 seed CUSTOMER users, random passwords seed/orders.ts:183 -> nobody signs in): real admin reply -> received by real, adm1, adm2; adm1 write NOT_FOUND; both list it. Per §6.5 (seed readable by every sandbox admin). No visitor's chat can reach the seed sandbox (thread sandboxId from user row).
- cleanup two sandboxes: sb1 (7 msgs, 3 senders incl real admin) expired+cleanup -> 0/0/0/0; sb2 4 msgs 3 senders untouched; seed untouched; real customer thread 21 msgs untouched; real admin user kept (his msg count 4 -> 3, the one in sb1 thread).

API stopped (pid 1327542 killed; wrapper gone; port free).

## Mutations (logs/mutations, runner probe/mutants.py; cmd: cd apps/api && node ../../scripts/dev-env.mjs vitest run --project int <files>)
killed: m01 limit 6; m02 broadcast real only; m03 sender from event; m04 read marker wrong side; m05 CHECK 0..2000; m07 sender FK NO ACTION; m08 admin room join dropped (3 failed); m09 user room join dropped; m10 admin list unscoped (chat.int); m11 NOT_FOUND->FORBIDDEN when exists; m12 no ack on refusal; m13 staffReadAt on read scope; m14 admin write in read scope; m16 unread <=; m18 own messages unfiltered (2 failed); m19 thread sandbox from token; m20 window 10,001; m21 skipDuplicates dropped.
SURVIVED: m06 CHECK octet_length (45/45 schema+chat); m10b admin list unscoped vs authz matrix alone (2/2; caught by m10 chat.int) = author's 40th confirmed; m15 seed thread broadcast to admins:real only (13/13); m17 inbox lists threads with no message (13/13); m22 message view extra key senderId (13/13); m23 admin thread extra key sandboxId (15/15 chat+authz).
Job breaks (logs/job-breaks): lint unused var exit 1 (23:7 no-unused-vars); typecheck TS2322 exit 2; build TS2307 exit 2; migrate-diff index dropped exit 2; planted self-test without p72 case 29/30 exit 1.
Author mutations.md: 40 rows; every one of the 13 chat tests + schema + realtime + authz red at least once -> failing_first pass.
