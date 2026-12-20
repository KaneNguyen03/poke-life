# PR 79 re-review at 24b370e85b38dc9096ae90b2d98586747f057193 - notes 1

Head: 24b370e (5 commits on 214ab8b: 8c3448d tests red, a1e064a, 95e4cec, 2f64401, 24b370e). Not a merge; main bdb51d7 already in.
merge-tree origin/main 24b370e = e1773b8 = tree of HEAD (tested tree).

## Light checks (scratch clone of 24b370e merged with main = itself)
- plan-scope --pr 79: exit 0, route plan PR 18, 20 changed, 8 outside, all explained under Scope.
- pr-title: exit 0.
- gitleaks origin/main..HEAD --redact: no leaks, exit 0.
- comments: same 3 doc comments as round 1 (realtime.ts x2, e2e/fixtures.ts); no new comment in the 5 commits.
- private scan: commits 214ab8b..24b370e: 0; author's 48 files under qa-logs pr/79/24b370e/: 5 Datasource lines, all `<masked>`; body and author comments: 0.
- CI on 24b370e: runs CI 50570536005, pr-guards 50570535967, planted-defects 50570535974, qa-scripts 50570535960, agent-guard 50570535958, defect-register 50570535951, docs 50570535971: all success, headSha 24b370e; every job pass by name; e2e 22 passed (38.7 s, no flaky); unit 11/191/117/609. CodeRabbit pending (asked 02:39; author report says "skipping").
- Body: 36 lines (wc -l), six headings; additions 1843 + deletions 19 = 1862.

## Code read (fix diff)
- take(): each own message new to the list removes the first outgoing item with failure null or NO_ACK, same thread (staff), same trimmed body. Ack ok: remove item by key, merge sent by id (no take).
- loadMessages guards use isOpen(); listFailed apart from failed; reload() = loadThreads().
- open()/close() clear arrived; Announcer renders only when message && name.
- Inbox: stale and listFailed lines above the list (+ quiet Try again -> reload); ChatConversation key={shown.id}.
- Drawer: aside aria-label "Support chat" (complementary), sticky top-[calc(100dvh-3.75rem)] h-0 row after the header; z-10; phone builder (max-lg, html has bowl-summary): top-4; scroll-pb-20 / scroll-pt-18; stale line moved into the dialog.
- NO_ACK text: "Not confirmed: no answer came back, so it may or may not have arrived. Trying again may send it twice." Try again aria-describedby the failure line.

## Candidate issues to probe
1. Echo of the same text from another tab / an old history message removes a pending item; if that send is then refused or never confirmed, nothing is shown (silent loss). Needs identical text.
2. Sticky launcher at bottom-right: controls permanently under it at max scroll or on a non-scrolling page (cart actions); phone builder top-4 over top-right content.
3. Author's captures folder: report lists 12 launcher captures, folder holds 4 (build only).
