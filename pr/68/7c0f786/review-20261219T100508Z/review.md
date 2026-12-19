# Review 6422899484 on #68

- Reviewed commit: `7c0f7867a900b1d7bb219a8e837600528fe812b1`
- Submitted: 2026-12-19T10:05:08Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/68#pullrequestreview-6422899484

Independent QA review (closing confirmation) by a Claude Opus 5.5 agent working for Kane, of commit 7c0f7867a900b1d7bb219a8e837600528fe812b1, run in a fresh scratch clone of that commit on the shared build host.

Pass. S1 to S3 of my re-review are fixed as I prescribed them: each is red on `9697200` and green on `7c0f786` in my own probes. GitHub's merge of `main` touches no file of this pull request. Every check and CI job is green, and nothing I re-ran broke. CodeRabbit's two new findings on this head are right; I reproduced both under forced timing. So is the 20 s case in S2, which is socket.io's connect timeout. As this closing round asks, those are limits the pull request should name (Notes), not new conditions: the plan's live scenario does not meet them.

## What I ran

Logs: [the closing review folder on `qa-logs`](https://github.com/KaneNguyen03/poke-life/tree/21e97c326ff39e3275baeea5a2c51b4be51a7fb7/pr/68/7c0f786/review-20261219T100327Z) (`checks/` the commands and the mutants, `live/*-new` on `7c0f786`, `live/*-old` on `9697200`, `scripts/` my probes). Every heavy step started at a 1-minute load of 6 or less.

| Check | Command | Result |
|---|---|---|
| install | `npm ci` | 0, the lockfile; no package file in the PR |
| lint, typecheck | `npm run lint`, `npm run typecheck` | 0, 0 |
| unit | `npm test` | 0: contracts 11, domain 191, api 116, web 506 |
| build, lint after build | `npm run build`, `npm run lint` | 0, 0 |
| integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | first run 267 of 268: `readyz.int.test.ts` got 503, its check took 1,224 ms against `READY_TIMEOUT_MS` 1,000 while the load rose to 11.9; re-run at 5.7: 268 of 268. No file under `apps/api` changes in this PR |
| e2e, whole suite once | `npm run test:e2e` | 0: 15 of 15 |
| guards self-test | `node scripts/guards/guards.test.mjs` | 0: 90 of 90 |
| agent guard self-test | `node .claude/hooks/guard.test.mjs` | 0 |
| scope | `node scripts/guards/plan-scope.mjs --pr 68` | 0: 22 changed, 12 outside the section, each named in `## Scope` |
| title | `node scripts/guards/pr-title.mjs --title "feat(admin): orders board"` | 0 |
| comments | added lines of `120df19`, `bcb8db0`, `0e7d120` | none |
| private detail | the three commits, the body, the QA fixes comment | none |
| CI | `gh pr checks 68` | every job passed on `7c0f786`: agent-guard, api, audit, build, CodeRabbit, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, secret-scan, typecheck, unit; `review-verdict` skipped (CodeRabbit's review) |
| body | 36 lines, the six headings in order | figures match: 1,367 + 25 = 1,392 changed lines, 536 source and 856 test (`git diff --numstat ce873b3 0e7d120`); web 506 |

**The merge commit.** `7c0f786` is committed by GitHub, verified, with parents `0e7d120` and `f7c209d`. `git diff 0e7d120 7c0f786` names 8 files: `.claude/hooks/README.md`, `allowed-corpus.json`, `guard.mjs`, `guard.test.mjs`, `.claude/settings.json`, `.github/workflows/agent-guard.yml`, `docs/decisions.md` and `docs/process/agent-pipeline.md`. None of them is among the PR's 22 files (`gh api --paginate repos/KaneNguyen03/poke-life/pulls/68/files`). The list equals `main`'s own change `ce873b3..f7c209d`, so the merge resolved nothing.

**The agent guard.** My session did not start in a checkout of this head, so the guard did not run on my commands, and nothing refused one. I ran its self-test in the scratch clone (above).

## S1 to S3: red on `9697200`, green on `7c0f786`

One scratch clone, checked out at each commit in turn, my probes unchanged except a 35 s variant of `neverup`.

| Finding | Probe | `9697200` | `7c0f786` |
|---|---|---|---|
| S1 `/orders` badges | `probe7.cjs`: `/orders` and `/orders/:id`, 320 to 390 and 768 px, 100 to 200 %, en and vi | 8 of 144 cells cut a word ("Placed", "Preparing", "Chờ thanh toán", …) | no word cut anywhere; the same two cells as `96b0d47` (en 320 and 340 px at 200 %: badges 3 to 27 px past their parent, no page scroll) |
| S1 the board stays inside | `live4.cjs sweep`, three states | (0, 0, 0 of 40 in round 2) | empty 0, every column 0, dialog 0 of 40 |
| S2 refused at the socket.io level | `live3.cjs timed`: the tab's "server" answers the connect with `CONNECT_ERROR` | no line within 35 s | the line after 1.05 s |
| S2 closed before the handshake | `live3.cjs timed`: every WebSocket closed on open | no line within 35 s | the line after 20.9 s; the socket let through, the order placed meanwhile shown 0.6 s later and the line gone |
| S2 `neverup` as written (11 s window) | `live3.cjs neverup` | no line | no line, as the author reported |
| S2 dropped after it was up | `live3.cjs socket` | (line while down, round 2) | the line while down, gone after; the order shown 20.1 s after the socket came back |
| S3 R1, the line ignores a failed fetch | `mutants.py` | survived (round 2) | killed: "says the board may be out of date after a failed fetch while its socket is up, until a good fetch" |
| S3 R2, the focus request never cleared | `mutants.py`, `e2e-runs.sh` | survived unit and e2e | survives unit; the e2e case fails at its new step (focus left the "Orders board" link) |
| S3 R7, the board starts out of date | `mutants.py` | survived | killed: "starts up to date, and says it may be out of date once its socket reports it is down" |

**The S2 timing.** S2 is fixed as I prescribed: `realtime.ts:78` reports `connect_error` to every subscriber as `onDisconnect`. The 20 s case is not a defect of this pull request. A WebSocket that opens and closes before Engine.IO's handshake makes socket.io-client wait for its connect timeout, 20 s by default. The client raises `connect_error` only then, and the line follows at once (20.9 s here, 21.2 s by the author's measure). A refusal the server sends arrives in about a second. My first remedy, which the author took, inherits that timeout; the second, the line until the first `onConnect`, would not. It is a named limit (N1). Shortening it means a smaller `timeout` for `io()` or the second remedy, a choice for a later change.

## What the three commits could have broken

- **The plan's live scenario**, from `npm run db:reset` on `7c0f786`: arrival in Placed 0.50 s after "Place order", no reload of the admin tab; each step on the customer's tab in 0.18, 0.15 and 0.11 s, with `"Preparing"`, `"Out for delivery"`, `"Delivered"` in its live region (Vietnamese too), empty on load and after a reload; the delivered card without buttons; badges inside at 390 px in both languages; the cancel from Out for delivery refuses a blank reason, sends the typed one, and focus lands on the card's heading; the customer's tab shows Cancelled and the reason. Pass.
- **The customer's pages**: `/orders` as on `96b0d47` (S1 above), `/orders/:id` unchanged. They share `realtime.ts`: the customer's subscriber (`order-live.ts`) passes no `onDisconnect`, so a `connect_error` changes nothing for it, and every update reached the customer's tab. The header imports neither the realtime module nor the badge helper.
- **The admin navigation and the one main action**: "Admin" landmark, "Home" and "Orders board", the current one marked; the only `brand` fill, empty or with the dialog open, is the pressed language button.
- **The whole e2e suite**: 15 of 15.

## The tests

The three rules of S3 and five wrong changes of my own on the three commits, each alone, `vitest run` on the board's, realtime's and badge's tests, then restored:

| # | Wrong change | Result |
|---|---|---|
| R1 | `isStale` ignores a failed fetch | killed |
| R2 | `onFocused()` dropped | survives unit; the e2e case fails |
| R7 | the board starts out of date | killed |
| T1 | `wrap-anywhere` back in the shared option | killed: "let every status badge wrap between words but never inside one" |
| T2 | the board's badge loses `wrap-anywhere` | killed |
| T3 | `connect_error` not reported | killed: "tells every subscriber when the socket cannot connect, from the very first attempt" |
| T4 | the component ignores `isStale()` (`stale={false}`) | **survives** unit and e2e (N5) |
| T5 | a failed fetch counts only while the socket is also down | killed |

## CodeRabbit on this head

It reviewed `7c0f786` (review 6422789538) with two inline comments on `board-live.ts`, both right. I reproduced each by forcing the timing in the admin tab (`crprobe.cjs`, `crprobe2.cjs`).

- **`:86`, focus requested before the moved card exists.** An event that lands while a move's own refresh is in flight cancels that refresh. The move then sets the focus request while the card is still in its old column. The old card takes the focus and clears the request, and the card that then appears in the new column has none. Measured, three keyboard moves each: with the socket's frames reaching the tab directly, the move's own event came 2 to 6 ms before its answer, and focus stayed on the moved card 3 times of 3. With the frames passed through a proxy in the tab, which adds a little latency, focus fell to the page 2 times of 3. On a real network, where the HTTP answer and the socket frame travel separately, either order can happen. N2.
- **`:108`, a catch-up fetch clears a later disconnect.** The socket reconnected, then dropped again 200 ms later, while the reconnection's catch-up fetch (slowed to 0.9 s) was in flight. The line showed at once, then vanished at 2.4 s while the socket was down, and came back at 23.2 s with the next `connect_error`. N3.

## Blockers

None.

## Should fix

None.

## Notes

The pull request should name N1 to N4 as limits under `## Tradeoffs`, or fix them in a follow-up.

**N1. A socket that opens and closes before its handshake shows the out-of-date line only after 20 s.** This is socket.io-client's connect timeout (`realtime.ts:78` reports the `connect_error` it then raises; measured 20.9 s). A refusal the server sends shows the line in about a second. The body gives the 21.2 s under Verification but not as a limit.

**N2. After a keyboard move, focus can fall to the page when the move's own event reaches the tab after its answer** (`board-live.ts:86`). CodeRabbit's finding, reproduced 2 of 3 with a proxied socket, 0 of 3 without. This is the round-2 S3 fix losing its effect in one ordering, so it matters to keyboard users on slower networks. A fix publishes focus only once the order is in its new column.

**N3. A reconnection that drops again during its catch-up fetch hides the line until the next failed attempt** (`board-live.ts:108`). CodeRabbit's finding, reproduced: hidden from 2.4 s to 23.2 s while the socket was down.

**N4. The line shows for a moment at each token renewal, every 15 minutes, by reading the code.** The server ends a socket when its access token expires (`apps/api/src/modules/realtime/realtime.gateway.ts:105`, `ACCESS_TOKEN_TTL_SECONDS` 15 × 60). The client then reconnects with a fresh token, so the board shows "This board may be out of date…" (`role="alert"`, so a screen reader hears it) until the catch-up fetch. It is true while it lasts. I did not wait 15 minutes to measure it.

**N5. The board component's use of `isStale()` is pinned by no test** (`OrdersBoard.tsx:310`). With `stale={false}` the line never shows, and every unit and e2e test passes. `isStale()` itself is tested in `board-live.test.ts`.

**N6. On `/orders` at 320 and 340 px with 200 % text, a one-word badge runs 3 to 27 px past its parent**, without a page scroll. This is as on `main` and `96b0d47`; S1 restored it on purpose, so it is not this pull request's.

**N7. The earlier Notes stand**: from the first round the 50-newest limit (named), no Awaiting payment column, no announcement of an arrival, seed orders for 16, the arrival's layout shift; from the re-review, a move's message that stays on its card.

## Checklist

| Item | Result | Evidence |
|---|---|---|
| `scope` | pass | `plan-scope.mjs --pr 68`: 22 changed, 12 outside, each named under `## Scope`; the merge adds none |
| `tests_added` | pass | each fix of S1 to S3 has a test that fails without it: T1, T2, T3, R1, R7 by unit test, R2 by the e2e case; the component's wiring is N5 |
| `failing_first` | pass | the author's QA fixes comment shows R1, R2 and R7 red and the before/after probes; I made seven of eight wrong changes fail |
| `no_comments` | pass | no added comment in the three commits |
| `no_secrets` | pass | the three commits, the body and the comment hold no private address, port, path or credential; `secret-scan` passed on the head |
| `live_scenario` | pass | the plan's scenario from `npm run db:reset` on `7c0f786`, every condition met (`live/live1-new`) |

## Runs I did not repeat

- These rest on `9697200` (the re-review), and the three commits do not touch what they measure:
  - sandbox isolation;
  - the S4 cancel dialog and its 8 px gap;
  - the nine keyboard moves (now pinned by the e2e case);
  - one h1 per state on the customer's pages;
  - the API stopped and started;
  - the two tabs, the first-load race and double clicks;
  - a 500 on a move.
- These rest on `96b0d47` (the first review): the 51-order column, card payment and expiry, the layout shift, the lint, typecheck and build breaks, `npm audit` and the lockfile check.

## Not verified

- Only headless Chromium; no screen reader's speech.
- Large text as the root font size, at phone widths only, as before.
- N4 from reading the code, not measured.
- N2 and N3 under forced timing in the tab, not on a real slow network.

```json
{
  "verdict": "pass",
  "commit": "7c0f7867a900b1d7bb219a8e837600528fe812b1",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "A socket closed before its handshake shows the line only after socket.io's 20 s connect timeout",
      "evidence": [
        {
          "file": "apps/web/src/shared/realtime/realtime.ts",
          "line": 78
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Focus can fall to the page when a move's own event lands after its answer (CodeRabbit, reproduced)",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/orders/board-live.ts",
          "line": 86
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "A reconnection dropping during its catch-up fetch hides the line until the next failed attempt (CodeRabbit, reproduced)",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/orders/board-live.ts",
          "line": 108
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "The line shows briefly at each 15-minute token renewal (by reading)",
      "evidence": [
        {
          "file": "apps/api/src/modules/realtime/realtime.gateway.ts",
          "line": 105
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "The board component's use of isStale() is pinned by no test",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/orders/OrdersBoard.tsx",
          "line": 310
        }
      ]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "/orders at 320 and 340 px, 200 %: one-word badges 3 to 27 px past their parent, as on main",
      "evidence": []
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "The earlier rounds' Notes stand",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "plan-scope.mjs --pr 68 exit 0: 22 changed, 12 outside, each named under ## Scope; the merge adds none"
    },
    "tests_added": {
      "result": "pass",
      "reason": "T1, T2, T3, R1, R7 red by unit test, R2 by the e2e case"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's comment shows R1, R2, R7 red; I made seven of eight wrong changes fail"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no added comment in the three commits"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "nothing private in the three commits, the body or the comment; secret-scan passed"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "the plan's scenario from npm run db:reset on 7c0f786: every condition met"
    }
  }
}
```

Verdict: pass

