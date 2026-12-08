# Review 6242633526 on #52

- Reviewed commit: `69953e8ee593e09a10a3445c1b975f50ace15ee3`
- Submitted: 2026-12-08T14:33:14Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/52#pullrequestreview-6242633526

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 69953e8ee593e09a10a3445c1b975f50ace15ee3, run in a scratch clone on codebox (the head merged with `main` 6afdcb3 gives the tree I tested, f0e9a56; the head did not move while I worked).

**Verdict: pass.** S1 of my review of `43fd571` is closed by its own failing sequence. A bus handler that returns a rejecting promise no longer ends the API: the request that committed answers 201, the process and the socket stay up, the error is logged, and the next three events arrive. The bus contains every failure a handler hands back to it. The chain, the live scenario and the publish table are green.

What is left is Notes:
- A promise a handler starts and does not return is still outside the bus's reach, and the doc does not say so.
- Two rules of the bus have no test.

Logs (redacted, with the probe scripts): https://github.com/KaneNguyen03/poke-life/tree/e555dcef46ce0bbf271c14adb6c30d44c36819d2/pr/52/69953e8/review-20261208T142034Z

## S1, by its own failing sequence

| What I ran at the head | Result |
| --- | --- |
| The API from source on a spare port, its gateway handler made to **return** a rejecting promise once; `probe-throw.mjs` (`33-returned-reject.log`) | **closed**: `POST /orders` 201 after 201 ms with its row committed; the process alive after 1.5 s; the socket still connected; the next three transitions each delivered (`PREPARING`, `OUT_FOR_DELIVERY`, `DELIVERED`). Logged: `ERROR [OrderEvents] order.status_changed handler failed for order <id>` with `Error: probe: handler promise rejected`; 0 JWT-shaped strings in that output |
| My earlier `33-throw-async` probe as it was: the handler leaves `void Promise.reject(…)` behind and returns nothing (`33-detached-void.log`) | `POST /orders` fails with `UND_ERR_SOCKET` after 137 ms, its row committed, and the process exits. No bus can catch a promise it never receives; see N1 |
| The bus alone, each failure in its own process (`30-bus-failure-modes.log`) | **contained** (logged; both handlers get the next event; exit 0): a synchronous throw, `async` rejecting at once, `async` rejecting after an `await`, a returned `Promise.reject`. **Not contained** (exit 1): a returned thenable that is not a `Promise`; a handler that throws after starting a detached rejecting promise; a detached `void` promise alone (N1) |
| A five-second `async` handler followed by a second handler | `publish returned after 0 ms; the handler after the slow one ran at 0 ms`; the slow one finished at 5005 ms |
| ESLint on three shapes (`34-lint-handlers.log`) | `subscribe(async (change) => { await work(…) })` is accepted (it was refused at `43fd571`); `void work(…)` is accepted; a floating `work(…)` is refused with `no-floating-promises`, whose message offers `void` as a fix |

## What I ran

Each heavy step started at a 1-minute load of 4 or less (`03-verify-summary.log`). The fix touches two files, `apps/api/src/common/order-events.ts` and its integration test, so I sized the work to what that diff can reach.

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Lint, typecheck, unit, build, lint | `npm run lint` / `typecheck` / `test` / `build` / `lint` | all exit 0; unit: contracts 11, domain 191, api 116, web 238 |
| Integration | `npm run db:reset`; `npm run test:int -w @poke-life/api` | 267/267 |
| E2E | `npm run test:e2e` | 12/12 |
| Live scenario | the plan's PR 13 scenario on the built apps (`live.mjs`), at load 1.13 | pass: Preparing **99 ms** after the admin call, no navigation, same URL and document, Cancel gone; `/rt` without a token refused `UNAUTHENTICATED`, directly and through the proxy |
| Publish table | `probe-publish.mjs` | as before: one event each for a new order, a cancel, an admin transition, a payment, a decline and the expiry job; none for the replay, the reused key, the refused cancel, the illegal transition, the missing reason or the second simulate; 11 stored, 11 published, keys `at,id,status` |
| CI | `gh pr checks 52` and the job logs | all green on the first attempt; api 267, e2e 12 |
| Scope | `node scripts/guards/plan-scope.mjs --pr 52` | exit 0; 33 changed, 16 outside, all explained. `69953e8` changes only `order-events.ts` and `order-events.int.test.ts`, both already named |
| Gates | eslint config vs `main`; manifests and lockfile; `npm audit --omit=dev --audit-level=high` | unchanged; no manifest or lockfile change; audit exit 0 |
| Secrets | `gitleaks git . --log-opts=origin/main..HEAD`; addresses and links in `69953e8` | no leaks; none |
| Body | 40-line rule; figures against `git diff origin/main...HEAD` | 40 lines; 2,076 changed lines without the lockfile (634 production, 1,442 tests), `test:int` 267, as the body says |
| Merge | `git merge-tree --write-tree origin/main 69953e8` | f0e9a56 = the tested tree |

### Mutants on the lines `69953e8` changed

Each was run alone, then reverted (`41-mutants.log`).

| # | Change | Command | Result |
| --- | --- | --- | --- |
| T1 | the promise catch removed; the synchronous catch stays | `vitest run --project int test/orders/order-events` | killed (the log was not called) |
| T2 | a rejected promise swallowed without a log | same | killed |
| T3 | the loop ends at the first handler that throws | same | killed (the handler after it missed the event) |
| T4 | the synchronous catch removed; the promise catch stays | same | killed (`expected 500 to be 201`) |
| T5 | handlers awaited one after another, so a slow one delays the rest | int order-events and int realtime | **survived** (9/9, 13/13); N2 |
| R5 | the stop function `subscribe` returns does nothing | int order-events | **killed now** (it survived at `43fd571`) |
| R6 | the gateway never unsubscribes | int realtime and int order-events | survived, as the author says; N3 |

**Not repeated, and why.** The diff reaches neither the gateway nor the web, so I did not repeat:
- the room matrix, the handshake and namespace cases, and the Engine.IO probe;
- the CDP session changes, the real-expiry run, the API restart and the flood;
- `npm run dev`, two more e2e runs and `--repeat-each`.

The gateway's handler is unchanged and still synchronous; the publish table and the live run cover the path from a commit through the bus to the page.

## Blockers

None.

## Should fix

None.

## Notes

**N1. A promise a handler starts but does not return still ends the process, and the doc does not warn.**
- What happens: a returned `Promise` is caught (`apps/api/src/common/order-events.ts:38`). These are not:
  - a promise left behind with `void`;
  - the same after a synchronous throw;
  - a returned thenable that is not a `Promise`.
- Shown by: each exits the process (`30-bus-failure-modes.log`), and in the API the detached case drops a committed `POST /orders` (`33-detached-void.log`).
- No bus can catch a promise it never receives, and the natural shape is now both safe and lint-clean (`subscribe(async …)`). But lint still offers `void` as the fix for a floating call. The type's doc (`:14`) says only that "an async one … is caught and logged".
- Fix if wanted: one line telling a writer to return or await the work, never leave it behind with `void`. A process-level `unhandledRejection` logger is the other way to make this survivable.

**N2. "Calls every handler now, without waiting for any" (`order-events.ts:24`) is true but not pinned.**
- T5 (each handler awaited before the next) passes every test.
- My probe shows the behaviour is right: a five-second handler delays neither `publish` nor the next handler.
- A test that a pending handler does not hold back the next one would pin it before PR 14 and PR 17 add slow handlers.

**N3. The gateway's unsubscribe at shutdown (R6) is still not pinned,** as the author says. The bus's own stop function now is (R5 killed).

**N4. CodeRabbit's note on the refresh cookie is about `main`'s code, untouched here.**
- `apps/api/src/modules/auth/auth.controller.ts:80` clears the slot's cookie on every refresh error except `REFRESH_RACE`, so a transient database error during a refresh signs the slot out.
- That file is unchanged by this PR (`git diff origin/main...HEAD -- apps/api/src/modules/auth/auth.controller.ts` is empty; it dates from #25).
- The socket's refresh at each token expiry makes it reachable without a user action.
- For a later PR, with the N6 follow-up: keep the cookie on a retryable server error.

**N5. My earlier notes stand.** First review: N1–N4, N8, N10. Second review: N1, N3 (now in the `subscribe` doc), N4, N5. None is touched by this commit.

## Not verified

- Production routing (PR 21a), and browsers other than Chromium.
- The runs listed under "Not repeated" above, which the two-file diff cannot reach.
- Whether PR 14's or PR 17's handlers will leave a promise behind (N1); that depends on code not yet written.

```json
{
  "verdict": "pass",
  "commit": "69953e8ee593e09a10a3445c1b975f50ace15ee3",
  "findings": [
    { "id": "N1", "severity": "note", "title": "A promise a handler starts but does not return still ends the process; the doc does not warn", "evidence": [{ "file": "apps/api/src/common/order-events.ts", "line": 14 }, { "link": "https://github.com/KaneNguyen03/poke-life/blob/e555dcef46ce0bbf271c14adb6c30d44c36819d2/pr/52/69953e8/review-20261208T142034Z/logs/30-bus-failure-modes.log" }] },
    { "id": "N2", "severity": "note", "title": "'Without waiting for any' is true but unpinned (T5 survives)", "evidence": [{ "file": "apps/api/src/common/order-events.ts", "line": 24 }] },
    { "id": "N3", "severity": "note", "title": "The gateway's unsubscribe at shutdown is still unpinned (R6)", "evidence": [] },
    { "id": "N4", "severity": "note", "title": "CodeRabbit's refresh-cookie note concerns main's AuthController, untouched by this PR", "evidence": [{ "file": "apps/api/src/modules/auth/auth.controller.ts", "line": 80 }] },
    { "id": "N5", "severity": "note", "title": "Earlier notes stand; this commit does not touch them", "evidence": [] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope exit 0; 33 changed, 16 outside section 13, each named under ## Scope; 69953e8 changes two files already named" },
    "tests_added": { "result": "pass", "reason": "69953e8 adds an integration test for a handler whose promise rejects and for a stopped handler" },
    "failing_first": { "result": "pass", "reason": "the author's log shows the new test red without the promise catch; I made T1-T4 and R5 fail the tests" },
    "no_comments": { "result": "pass", "reason": "the added comments are doc comments on the exported OrderEventHandler type and the bus's public methods (order-events.ts:14, :24, :45)" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over origin/main..HEAD finds nothing; 69953e8 holds no address or link" },
    "live_scenario": { "result": "pass", "reason": "the plan's scenario at the head: Preparing 99 ms after the admin call at load 1.13, no navigation, Cancel gone; /rt without a token refused directly and through the proxy" }
  }
}
```

Verdict: pass

