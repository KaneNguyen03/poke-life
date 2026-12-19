# PR 68 re-review at 9697200 (scratch <scratch>, merge = fast-forward)
## Checks: every start at load <= 6
- npm ci 0; lint 0; typecheck 0; unit 0 (11/191/116/503); build 0; lint after build 0; db:reset 0; test:int 268; e2e 15/15 (admin-orders.spec.ts among them); guards self-test 0; plan-scope 0 (22 changed, 12 outside, each explained); pr-title ok.
- gitleaks 9 commits no leaks; one added comment: doc comment on exported Subscriber.onDisconnect (realtime.ts) = public API doc comment (keep list). No private detail in commits; author's 91 log files: only pids/ms matched.
- CI: every job pass on 9697200 (gh pr checks); earlier pr-guards run 50462779254 failed plan-scope (body not yet naming realtime.ts), re-run 50462985789 after body edit passed. CodeRabbit "skipping" on this head (asked 08:09).
- subscribe users: order-live.ts (customer) and board-live.ts only; header does not import realtime.
## Live on 9697200
- live1 plan scenario PASS: arrival 484 ms 0 navs; customer 156/122/125 ms; live region ""/Preparing/Out for delivery/Delivered, vi Đang chuẩn bị/Đang giao, reload ""; delivered 0 buttons; 390 vi/en over 0 badges inside; dialog keyboard same; after OFD cancel focus = h4 "#2" with ring; gap 8 px.
- live2 isolation PASS (same as round 1; cross moves 404; real admin move 340 ms).
- s4 new: Placed and Preparing: one click 0 POSTs, dialog "Cancel order #N?", "Reason (optional)", not required, focus in Reason, buttons 310 px each; Escape 0 posts, focus back on Cancel; confirm 1 POST {"to":"CANCELLED"}, card Cancelled, focus h4 (no ring after mouse). Solid with dialog: only language button. Gap still 8 px (now harmless).
- live3 new: stale 409 -> "This order moved meanwhile..." on the card; stale Cancel confirm -> 200; messages persist on cards (fac165 still shown 2 combos later). dbl/2-in-one-task/triple: 1 POST. 500: alert 172 ms. race: shown after 5 s (S1 fixed). custcancel 402 ms.
- NEW: socket refused from page load (routeWebSocket closes every try): after 6 s no notice; order placed -> not shown after 5 s, still no notice. Out-of-date line only follows a disconnect of a socket that once connected.
- live3 new down: move alert 7.5 s; board notice "This board may be out of date..." while API down; caught up 8.2 s after start, 0 reloads, notice cleared; card's 500 message persists after catch-up. socket drop: notice while down, cleared after; order shown 18.4 s after unblock.
- live4 new: sweep empty 0/40, every column 0/40, dialog 0/40 (S6 fixed); keys 9 moves 38 Tabs, focus h4 of moved card with 3px ring after each, 1 Tab to next move (S3 fixed).
- probe7 new (customer /orders, /orders/:id x en/vi x 320..390,768 x 100..200%): /orders has mid-word badge breaks in 8 of 144 cells (en 320/175: Awaiting payment, Cancelled, Delivered, Preparing; en 320/200 all six incl. "Placed"; en 340/175 Cancelled; en 340/200, 360/200, 375/200; en 768/200 Awaiting payment, Cancelled, Delivered, Preparing; vi 320/200 Chờ thanh toán, Đang chuẩn bị); /orders/:id none; pages over 0. Need old-head comparison.
## Red on 96b0d47 (scratch checked out at 96b0d47, servers restarted)
- probe7 old /orders: 2 of 144 cells: en 320/200 four badges 9-27 px past parent (no mid-word), en 340/200 two badges 3-7 px past. No mid-word break anywhere. => new head adds mid-word breaks in 6 cells that were whole before (en 320/175, 340/175, 360/200, 375/200, 768/200, vi 320/200) incl. "Placed", "Preparing".
- probe8 old board 320..1440: 12 of 48 cells badges/buttons past card at 1280/1440 150-200% (up to 105 px), page over 13 px at en 1280/200. Pre-existing on 96b0d47, unmeasured in round 1.
- s4 old: one click sends {"to":"CANCELLED"} from Placed and from Preparing, no dialog.
- live3 old: stale x3 no alert ever; race not shown after 5 s; down no notice (caught up 9.5 s); socket drop no notice; socket never up: same as new (no notice, order not shown).
- live4 old: sweep empty 0, every column 1 (en 320/200), dialog 2 (en 320/340 200: 29/9 px); keys 54 Tabs, focus body after each move.
## Back on 9697200
- probe8 new board 320..1440: 12/48 cells with mid-word breaks at 768-1440 @150-200% (no page over; old: overflow up to 105 px, 1 page over). Method artefact: root font-size via CSS does not move rem media queries; a real text-size setting would drop to fewer columns. Not a finding. Same caveat for /orders 768/200.
- probe6 new: one h1 "Your order" in each loading/404/500/session state of /orders/:id, /order-placed, /pay (texts muddled by my held refresh as in round 1).
- /orders regression cells valid (below md): en 320/175, 340/175, 360/200, 375/200, vi 320/200 (words split that were whole on 96b0d47); en 320/200 and 340/200 split instead of 3-27 px overflow.
## Mutants on 9697200 (targeted: OrdersBoard.test, board-live.test; realtime/order-live tests for R6; OrderPage tests for M11)
- killed: M3 M4 M5 M5b M6 M7 M8 M11 M16 M17 M19 M20 (all 12 round-1 survivors ported) + R4 R5 R6.
- survived (unit): R1 stale ignores isError; R2 onFocused not called; R3 h4 tabIndex dropped; R7 initial socketDown true.
- whole web suite with R1 R2 R3 R7 applied: 503/503 pass.
- e2e admin-orders.spec.ts: clean --repeat-each=3: 3 passed; M6 alone: 1 failed; R3 alone: 1 failed (toBeFocused); R1+R2+R7: 1 passed -> R1, R2, R7 survive every test.
- CodeRabbit: incremental review of 96b0d47..9697200 rate limited; no new review; pre-merge debt check passed (summary edited 08:09:30).
- size: 1330 = 531 source + 799 test; round grew 734 -> 1330 (+596), numstat net 592.
