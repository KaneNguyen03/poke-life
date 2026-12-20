# PR 79 re-review at 24b370e - notes 2: results

## Checks (scratch clone; logs/checks)
npm ci 0; lint 0; typecheck 0; npm test 0 (web 609, domain 191, api 117 + 18, contracts 11, config 99); build 0; lint again 0;
db:reset 0; test:int 299/299; test:e2e 22 passed (1.8 m); chat spec x3: 3 passed each; guards 90/90; exists-only 111/0; plan-scope 0; pr-title 0; gitleaks 0 leaks.

## Mutants (logs/mutants, logs/mutants-e2e)
Unit (chat-live, ChatDrawer, ChatInbox tests; Shell.test for R17):
- killed: Q03b, Q04 (3 tests), Q06, Q07b, Q12, Q13, R02, R03, R05, R06, R07, R08, R09, R11, R12, R13, R14, R15, R16, R17
- survived: Q05 (hover; killed by e2e E2), R01 (B1 key; killed by e2e E1), R04 (known check dropped in take), R10 (failed list's Try again wired to loadMore)
e2e (chat.spec): E1 key removed -> chat.spec:99 fails; E2 hover hides Unread -> chat.spec:36 fails; E3 drawer after footer -> chat.spec:148; E4 phone-builder rule dropped -> chat.spec:148.

## Live (built API + vite preview after db:reset)
- s1 plan: Unread in inbox 124 ms; reply in drawer 75 ms; both after both reloads; two tabs 129 ms. Isolation: frames customer A 8/0, admin A 7/0, customer B 3/0, admin B 3/0; real admin both; inbox rows 1/1/2.
- s9 S1: 10 customer sends max 1 copy (DOM and rAF); ack-then-echo (echo held 1.5 s) 1 copy, 0 marks; echo only (ack dropped) 1 copy, no mark after 12 s, stored 1; neither: "Not confirmed: no answer came back, so it may or may not have arrived. Trying again may send it twice." after 10.4 s, Try again described by it; then link dropped and back: mark gone, 1 copy, stored 1; link closed between echo and ack: 0 marks, 1 copy, stored 1. Real admin 5 sends: max 1 copy.
- s9 B1: real admin, draft for A, open B: field "", reply stored only in B, draft never stored, back on A: "". Pending send in B (ack held 4 s, echo 3.5 s), switch to A: A shows nothing, stored only in B, shown once in B and in customer B's drawer.
- s3: held ack pending:1 -> sent:1; rate limit 6th refused with text, stored [1,1,1,1,1,0], retry stored once; 2,001 chars refused, blank not sent; db stopped INTERNAL, retry once; chat.message during held history shown once; API stop: stale drawer 66 ms, inbox 71 ms; caught up 1.83 s.
- s4: hover keeps Unread / New reply (and on the server); open clears; read live stays read after reload; reconnect with drawer closed keeps New reply; paging 28 rows, 28 distinct, same set and order as the DB.
- s7: no thread open, API stopped: stale line shown, 20 rows; first list 500: error + Try again, no Loading; retry -> 20 rows, no error.
- s6: no drawer under /admin*, /admin/login; Escape returns focus; rings 3 px; no target < 44; large text 0 px overflow (8 cells x 3 views); dark tokens; announcements: drawer once per reply (in dialog when open, outside when closed); inbox once: "New message from Demo guest: A question for the announcer".
- s5: one socket; Preparing 79 ms with live region; Out for delivery 113 ms after a chat message; board new card 335 ms.
- s10/s11 launcher: complementary "Support chat" on every page; Tab stop 9 on menu, builder, cart at 390 and 1440 from a fresh load; in view at every sampled scroll position at 390 and 1440 (100 %), light and dark, and at 720 x 450 (1440 at 200 % zoom); header never overlapped; builder bar never overlapped at 390, 1440 and 720; every control it passes over is clear at another scroll position (none permanently covered); cart: nothing covered at 390 and 1440. 390 x 844 at 200 % root text: header bottom 760, launcher 760-848 at scroll 0 (4 px below the fold), in view after 200 px. 1440 at 200 % root text (artificial: rem MQs do not scale): summary card overlapped at 3 of 53 positions, Add to cart clear elsewhere. New reply visible at the top of the phone builder scrolled 1,500 px (pill at 28 px, bar at 734).
- s12 (CodeRabbit chat-live.ts:110): history held 1.5 s, a new "Thanks" as the 6th in 10 s with its RATE_LIMITED ack 3 s slow: an earlier "Thanks" in the late history took the pending item; no failure line, no alert, 1 "Thanks" shown, 1 stored.

## CodeRabbit on 24b370e (review 6427891830, 4 inline)
- chat-live.ts:86 server state outside TanStack Query (§7.1) - Note
- chat-live.ts:110 old history confirms a new pending send - reproduced (s12) - Note
- chat-live.ts:182 request not parsed with chatSendSchema - Note
- e2e/chat.spec.ts:164 geometry read before bowl-summary mounts (flaky fail, not a false pass) - Note
- summary: stale cleared early (= N2, disclosed)
