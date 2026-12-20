# Review 6427961615 on #79

- Reviewed commit: `24b370e85b38dc9096ae90b2d98586747f057193`
- Submitted: 2026-12-20T03:09:45Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/79#pullrequestreview-6427961615

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 24b370e85b38dc9096ae90b2d98586747f057193, run in a fresh scratch clone on the project's shared build host (the head already contains `main` `bdb51d7`; tested tree `e1773b8`).

**Verdict: pass.** Each finding of my first review at `214ab8b` (B1, S1–S5, N3, N4) is fixed. I checked each fix with its own test, my own wrong changes, and a live run. The launcher's departure from my remedy (a sticky row instead of `position: fixed`) meets what the remedy was for. What remains are Notes: rare cases a customer or an admin is unlikely to meet, test gaps, and items the body already names.

Logs (redacted): [pr/79/24b370e/review-20261220T030702Z](https://github.com/KaneNguyen03/poke-life/tree/e3e23ec8e693349b719394ccd832f7dd366807b6/pr/79/24b370e/review-20261220T030702Z): `checks/`, `mutants/`, `mutants-e2e/`, `live/` (each probe's log and results), `probe/` and `scripts/` to replay. First review: [6427553848](https://github.com/KaneNguyen03/poke-life/pull/79#pullrequestreview-6427553848).

## What I ran

| Check | Command | Result |
|---|---|---|
| Install, lint, types | `npm ci`, `npm run lint`, `npm run typecheck` | exit 0 each |
| Unit | `npm test` | exit 0: web 609/609, domain 191, api 117 + 18, contracts 11, config 99 |
| Build, lint again | `npm run build`, `npm run lint` | exit 0, exit 0 |
| Integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | 299/299 |
| e2e, whole suite | `npm run test:e2e` | 22 passed |
| e2e chat, three runs | `npx playwright test e2e/chat.spec.ts` ×3 | 3 passed each |
| Guards | `guards.test.mjs`; `no-exists-only-tests.mjs` | 90/90; 111 checked, 0 refused |
| Scope, title | `plan-scope.mjs --pr 79`; `pr-title.mjs` | exit 0 (8 paths outside the section, all named under `## Scope`); exit 0 |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD" --redact` | no leaks |
| Comments | `git diff -U0 origin/main...HEAD`, grep `//`, `/*`, ` * `, `#` | the same 3 doc comments on exported APIs as at `214ab8b`; none added since |
| Private details | scan of the 5 new commits, the body, the author's comments and the author's 48 new files on `qa-logs` (`pr/79/24b370e/`) | 0; the 5 `Datasource` lines are masked |
| Merge result | `git merge-tree --write-tree origin/main 24b370e` | `e1773b8`, the tested tree |
| CI | `gh pr checks 79`; `gh run list --commit 24b370e…` | every job green on `24b370e`, by name: agent-guard, api, audit, build, defect-register, docs-links, e2e (22 passed, no retry), guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects (and -db, -v1, runner-selftest), pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit (609) |
| Body | 36 lines, the six headings | 1,862 = 682 source + 1,128 tests + 52 locales (`git diff --numstat`); counts as mine |
| Red first | the author's `red-before/04-final-tests-on-214ab8b-sources.txt` | 13 of the new tests fail on `214ab8b`'s sources, exit 1 |

### Breaking it on purpose (one change at a time, restored after each)

Unit runs: `npx vitest run --root apps/web` on the three chat test files (`Shell.test.tsx` for R17). e2e runs: `npm run build -w @poke-life/web`, then `npx playwright test e2e/chat.spec.ts`.

| # | Wrong change | Exit | Result |
|---|---|---|---|
| Q03b | the acked message appended without the merge by id | 1 | killed ("draws one copy when the echo comes before the ack") |
| Q04 | no read marker for a message read live | 1 | killed (3 tests) |
| Q05 | "Unread" hidden on hover | unit 0, e2e 1 | killed by the e2e (`chat.spec.ts:36`, the hover check) |
| Q06 | a reconnect fetches the customer's messages with the drawer closed | 1 | killed |
| Q07b | the drawer for an `ADMIN` account on the customer slot | 1 | killed |
| Q12 | an own message clears an unread marker | 1 | killed |
| Q13 | a list refetch marks the open thread unread again | 1 | killed |
| R01 | B1's `key={shown.id}` removed | unit 0, e2e 1 | killed by the e2e (`chat.spec.ts:99`) |
| R02 | echo matched across threads | 1 | killed |
| R03 | an echo may take a refused message | 1 | killed |
| R04 | an own message already in the list may still take a pending one (`chat-live.ts:107`) | 0 | **survived** (N2) |
| R05 | a landed message no longer clears "Not confirmed" | 1 | killed |
| R06, R07 | opening, closing keeps the last announcement | 1, 1 | killed |
| R08 | announced before the sender's name is known | 1 | killed |
| R09, R12 | no out-of-date line in the inbox, in the drawer | 1, 1 | killed |
| R10 | the failed list's "Try again" calls `loadMore` instead of `reload` (`ChatInbox.tsx:49`) | 0 | **survived** (N2) |
| R11 | a list that loads again keeps the failed line | 1 | killed |
| R13, R14 | the launcher not sticky; its region a plain `div` | 1, 1 | killed |
| R15 | "Try again" no longer described by the "Not confirmed" line | 1 | killed |
| R16 | the status guards back to `openId === threadId` | 1 | killed |
| R17 | the drawer mounted after the footer again | unit 1, e2e 1 | killed |
| E4 | the phone-builder rule dropped (launcher stays at the bottom, over the bar) | e2e 1 | killed (`chat.spec.ts:148`) |

Killed 23 of 25, survived 2. All seven survivors of my first review are now killed. No test reads its expected value from the code under test.

## Live (built API and `vite preview` of this tree after `npm run db:reset`, Chromium 1.65; `live/`)

- **The plan's scenario:** the question was in the inbox, marked Unread, after **124 ms**; the reply was in the drawer after **75 ms**; both messages were there after both tabs reloaded. Pass. A second tab of the same customer showed the message after 129 ms.
- **Who sees what** (two demos, the real admin, every socket frame recorded):
  - customer A: 8 frames of its own thread, 0 with B's thread id or text; admin A: 7 and 0; customer B: 3 and 0; admin B: 3 and 0;
  - the real admin got both threads;
  - each sandbox inbox listed 1 thread.
- **B1, my reproduction** (the real admin, two customers' threads):
  - typed a draft in A's thread, opened B's: the field was empty;
  - "Send" stored the reply only in B's thread, and the draft was never stored;
  - with a send pending in B (its ack held 4 s, its echo 3.5 s), switching to A showed nothing of it in A; it was stored only in B and shown once there, and once in customer B's drawer.
- **S1, my probes** (`live/s9-s1-b1.txt`):
  - At most **one copy** at any DOM change and any animation frame, over 10 customer sends and 5 real-admin sends.
  - Ack then echo (echo held 1.5 s): 1 copy, no mark.
  - Echo only (ack dropped): 1 copy, still no mark 12 s later, stored once.
  - Neither (ack and echo dropped): "Not confirmed: no answer came back, so it may or may not have arrived. Trying again may send it twice." after 10.4 s. "Try again" has that line as its accessible description.
  - Then the link dropped and came back: the mark cleared, 1 copy, stored once.
  - The link closed between the echo and the ack: no mark, 1 copy, stored once.
- **A message's life:**
  - The 6th message in 10 s was refused with its text kept; Try again after the window stored it once.
  - A 2,001-character body was refused; a blank one was not sent.
  - With the database stopped: `INTERNAL`, then Try again stored it once.
  - A `chat.message` that arrived while the history was held was shown once.
  - API stopped: "out of date" in the drawer after 66 ms and the inbox after 71 ms; both caught up 1.8 s after the API was back.
- **S2 live:**
  - hover kept "Unread" and "New reply", on the server too; opening cleared them;
  - a message read live stayed read after a reload;
  - a reconnect with the drawer closed kept "New reply";
  - paging listed 28 rows, 28 distinct, in the database's order.
- **S3:** the drawer put each reply once into one status region (inside the dialog while open, outside while closed). The inbox announced a new conversation once: "New message from Demo guest: A question for the announcer".
- **S4:** with no thread open and the API stopped, the inbox said "This chat may be out of date" above its 20 rows. A 500 on the first list showed the error and "Try again", not "Loading"; Try again listed 20 rows and the error cleared.
- **What the commits could have broken:**
  - The order page shared the drawer's socket (1 socket): "Preparing" in 79 ms, with its live region, and "Out for delivery" in 113 ms after a chat message on that socket.
  - The orders board showed a new order's card after 335 ms.
  - No drawer on `/admin`, `/admin/*` or `/admin/login`.
  - Escape returns focus; the focus rings are 3 px; no target under 44 × 44 at 390; no sideways scroll at 320 and 390 px, 100 and 200 %, en and vi; dark mode uses the §7.4.2 values.

### S5, the launcher (the departure; `live/s10-launcher.txt`, `live/s11-launcher-checks.txt`)

It is an `<aside>` named "Support chat" (a `complementary` landmark), mounted between the header and `main` (`Shell.tsx:17`). It is a zero-height sticky row (`ChatDrawer.tsx:11-16`): 1 rem above the bottom of the screen, never above the header's bottom, and at the top on a phone builder.

| Check (menu, builder, cart; 390 × 844 and 1440 × 900; light and dark) | Result |
|---|---|
| In view at every sampled scroll position (6 per screen, top to end) | yes, every page and width, light and dark; and at 720 × 450, which is 1440 at 200 % browser zoom |
| Tab stop, from a fresh load | 9 on all three pages at both widths |
| Covers the header (Sign out included) | never, at any position or width |
| Covers the builder's bar | never at 390, 1440 or 720 (on a phone builder it moves to the top) |
| Covers the cart's actions | never at 390 or 1440 with normal text |
| A control it covers for good | none: every control it passes over is clear at another scroll position (a floating button passes over content as the page scrolls) |
| "New reply" where a customer looks | yes: 1,500 px down the phone builder, the pill sat at the top of the screen (28 px), clear of the bar (734 px) |

**Judgement:**
- It meets §7.2 step 7 and the intent of my remedy: findable on every page without scrolling, in a landmark, early in the Tab order, and covering nothing for good.
- The departure is sound: the author showed a fixed launcher covered the header's "Sign out" at 200 % text (`header.spec.ts`), and could not follow a bar that is 6.9 to 12.1 rem tall.
- Two edges are in N4.

Captures: `captures/s10-launcher/launcher-{menu,build,cart}-{390,1440}-{light,dark}.png`, the 200 % and zoom variants, and `launcher-new-reply-build-390-scrolled.png`.

## Blockers

None.

## Should fix

None.

## Notes

- **N1. An older own message with the same text can stand in for a new pending send** (`apps/web/src/features/chat/chat-live.ts:107-113`; CodeRabbit `chat-live.ts:110`).
  - `take` lets any own message new to the list confirm the first pending or "Not confirmed" message of its thread with the same text. That includes rows in the history load, which can be older than the send.
  - Live (`live/s12-old-history.txt`): an earlier "Thanks" was stored. Then, with the drawer's first history held 1.5 s, a new "Thanks" was sent as the 6th message in 10 s, and its `RATE_LIMITED` ack took 3 s. The late history's old "Thanks" took the pending item. Result: no failure line and no alert, 1 "Thanks" shown, 1 stored; the sender is not told.
  - It needs identical text, a refusal or a lost confirmation, and a send before the first history arrives, so a customer is unlikely to meet it.
  - Fix: confirm only with a message created after the send began (keep the send's time on the item and compare `createdAt`), or skip matching for rows from a history request issued before the send.
- **N2. Two of my wrong changes survive the tests.**
  - R04: dropping the "already in the list" check in `take` (`chat-live.ts:107`) passes every test. An ack-then-echo test with two pending messages of the same text would pin it.
  - R10: wiring the failed list's "Try again" to `loadMore` (`ChatInbox.tsx:49`) passes every test. The view test checks only that the button exists. Live, the retry works.
- **N3. The earlier Notes stay as the body names them:**
  - a resend after a lost ack can store twice, until 17's `chat.send` takes a client key; the "Not confirmed" wording now says so;
  - `stale` can be cleared by an earlier catch-up (`chat-live.ts:220`; CodeRabbit's summary repeats it);
  - two `GET /chat/thread` per mount;
  - both views show the latest 50 messages.
- **N4. Two edges of the launcher:**
  - At 390 × 844 with 200 % root text the header is 760 px tall. At scroll 0 the launcher sits right under it, 4 px past the fold, and is fully in view after any scroll.
  - At 1440 with 200 % root text, which no real setting produces (the media queries stay at 16 px rem), it touched the builder's summary card at 3 of 53 positions; "Add to cart" was clear at the others.
- **N5. CodeRabbit on this head** (review 6427891830, 4 inline, all Minor):
  - `chat-live.ts:110`: N1, reproduced;
  - `chat-live.ts:86`: threads and messages live outside TanStack Query, which §7.1 names for server state (no user effect);
  - `chat-live.ts:182`: the `chat.send` payload is not parsed with `chatSendSchema` before it goes out (the server parses it);
  - `e2e/chat.spec.ts:163`: the launcher test reads both boxes before waiting for `bowl-summary`. That can only make it fail falsely, never pass falsely; it passed in 3 local runs and in CI.

## Not repeated from my first review

- The ten mutants that the first round's tests already killed (Q01, Q02, Q03, Q07a, Q08, Q09, Q10, Q14, Q15, Q16).
- The first round's at-once `onConnect` e2e breaks (Q10, Q11).
- `realtime.ts`, `e2e/fixtures.ts` and `e2e/tracking.spec.ts` are unchanged since `214ab8b` (`git diff 214ab8b 24b370e --stat`).
- The private-detail scan of the first nine commits.

## Not verified

- No screen reader: S3 rests on the text placed in the status regions, recorded with a MutationObserver.
- The in-page observers did not run in the "Open admin view" popup of demo B, so the socket frames are the evidence there. The real admin's copy count ran on a normal page.
- Chromium only; phone widths are viewport emulation; built API and `vite preview` (as the e2e), not `npm run dev`.

## Checklist

| Item | Result | Evidence |
|---|---|---|
| `scope` | pass | `plan-scope.mjs --pr 79` exit 0: 20 changed, 8 outside "May touch", each named under `## Scope` |
| `tests_added` | pass | each fix has a test that fails without it (13 red on `214ab8b`; 23 of my 25 wrong changes killed); the two survivors are N2 |
| `failing_first` | pass | `qa-logs` `pr/79/24b370e/fix-20261220T022912Z/red-before/` (13 tests failing on `214ab8b`'s sources, exit 1), `mutants/mutants-final.json` (17 of 17 killed), `mutants-e2e/` (B1's key and Q05 red); the launcher unit test was renamed after its red run |
| `no_comments` | pass | the same 3 doc comments on exported APIs; none added in the 5 new commits |
| `no_secrets` | pass | gitleaks clean; no address, port, path or credential in the new commits, body, comments or the author's new logs (`Datasource` masked) |
| `live_scenario` | pass | from `npm run db:reset`: Unread in the inbox after 124 ms, reply in the drawer after 75 ms, both kept after both reloads |

The head was still `24b370e` when this review was written.

```json
{
  "verdict": "pass",
  "commit": "24b370e85b38dc9096ae90b2d98586747f057193",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "An older own message with the same text in a late history load can stand in for a new pending send, hiding its refusal",
      "evidence": [{ "file": "apps/web/src/features/chat/chat-live.ts", "line": 107 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Mutants R04 (known check in take) and R10 (failed list's Try again wiring) survive the tests",
      "evidence": [
        { "file": "apps/web/src/features/chat/chat-live.ts", "line": 107 },
        { "file": "apps/web/src/features/admin/chat/ChatInbox.tsx", "line": 49 }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Earlier notes left as the body names them: double store on resend, stale cleared early, two GET /chat/thread, 50 messages",
      "evidence": [{ "file": "apps/web/src/features/chat/chat-live.ts", "line": 220 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Launcher edges at 200 % root text: 4 px past the fold at 390 x 844 at scroll 0; summary card touched at 1440 (no real setting)",
      "evidence": [{ "file": "apps/web/src/features/chat/ChatDrawer.tsx", "line": 12 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "CodeRabbit on 24b370e: TanStack Query for chat server state, chat.send payload not parsed, launcher e2e reads geometry before the summary mounts",
      "evidence": [{ "file": "e2e/chat.spec.ts", "line": 163 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope exit 0; the 8 paths outside the section are named under Scope" },
    "tests_added": { "result": "pass", "reason": "each fix has a test that fails without it; 23 of 25 wrong changes killed; the two survivors are N2" },
    "failing_first": { "result": "pass", "reason": "red-before on qa-logs: 13 new tests fail on 214ab8b sources, exit 1; mutants-final 17 of 17 killed; e2e mutants red" },
    "no_comments": { "result": "pass", "reason": "the same 3 doc comments on exported APIs; none added in the 5 new commits" },
    "no_secrets": { "result": "pass", "reason": "gitleaks clean; no private detail in the new commits, body, comments or author logs" },
    "live_scenario": { "result": "pass", "reason": "from db:reset: inbox Unread in 124 ms, drawer reply in 75 ms, both kept after both reloads" }
  }
}
```

Verdict: pass

