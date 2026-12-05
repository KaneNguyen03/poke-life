# Review 6201013239 on #47

- Reviewed commit: `7f8dae81706eddf878c87fa089c9a9d71001907d`
- Submitted: 2026-12-05T06:14:46Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/47#pullrequestreview-6201013239

Independent QA re-review by a Claude Opus 5.5 agent working for Kane, of commit 7f8dae81706eddf878c87fa089c9a9d71001907d, run in a scratch clone on codebox. The head contains `main` `3385500` (#45). `git merge-tree --write-tree origin/main HEAD` equals the tested tree (`fecd3dd`).

**Verdict: pass with conditions.**
- Every finding of my review of `4ff6693` is closed, each shown with its own command: S1, the seven S2 rules, N1, N4, N5, N6 and N10.
- Every gate passes at this head, and so does the live scenario.
- There is no Blocker and one Should-fix item. Two safety rules added in this round have no test, unit or e2e. With either one broken, every test still passes, and the live app then fails:
  - customer B places an order under customer A's name and address;
  - one customer places two orders.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install, lint, typecheck, unit, build, lint again | `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run lint` | all exit 0. Unit: config 22, contracts 11, domain 191, api 18 + 116, web 195 |
| Integration | `npm run db:reset`, `npm run test:int` | exit 0, 245 tests |
| E2E, twice at load < 4 | `npm run test:e2e` | 2/2 exit 0, 4 passed each. Total 51 s and 44 s; Playwright 22.9 s and 19.5 s. After each run: no process left with its cwd in the clone, both ports free, `git status` clean. `Bearer`, JWT and `accessToken` counts are 0 in both outputs and in `junit.xml` |
| CI at `7f8dae8` | `gh pr checks 47`; the `e2e` job log of run 47437568722 | every check passes; `e2e` 54 s, 4 passed, 0 tokens in its log |
| Live scenario | `npm run db:reset`, then the built API and `vite preview`; my own Playwright script | pass, below |
| Merge brought only `main` | `git diff 3385500 7f8dae8 -- scripts .gitleaks.toml AGENTS.md docs/quality/README.md .claude .gitignore` | 0 lines. The merge `dd7ba73` changes 13 files, none of them this PR's |
| Scope | `node scripts/guards/plan-scope.mjs --pr 47` | exit 0. The PR's own changes since `4ff6693` are in `features/checkout/**`, `features/orders/OrderPlaced*`, the locales, `e2e/**` and `cart-store.test.ts` (Scope) |
| Body | `wc -l`; `git diff --shortstat origin/main...HEAD` (without and with the lockfile) | 39 lines. "2,863 changed lines without the lockfile" = 2,846 + 17. The N2 line is under `## Tradeoffs` |
| Comments | `grep` of every added line of the 6 PR commits since `4ff6693` | none added |
| Secrets and private data | `gitleaks git . --log-opts=origin/main..HEAD`; `grep` of the 419 added lines and of the commit messages | no leaks; no private address, port, path or link |

### Live scenario (`npm run db:reset` at `7f8dae8`)

Every check passed:
- "Try the demo" answers 201.
- The plan bowl shows "Pick 1 sauce" with Add to cart disabled. With shoyu: 525 kcal, 100,000 ₫.
- Checkout pre-fills the demo contact data with the notice, and shows 100,000 / 15,000 / 115,000 ₫ and 525 kcal.
- **Card:** `/pay/<id>` shows 115,000 ₫ and the cart is kept. Pay gives `PLACED`, and the stored cart is `{"state":{"lines":[]},"version":1}`. The admin list (that tab's token): `PLACED`, `SIMULATED_CARD`, `SUCCEEDED`, 525, 115000.
- **Cash:** `PLACED`, with no `/pay/` step and no simulate call, and the cart written empty. The admin list: `CASH_ON_DELIVERY`, `PENDING`, 525, 115000.
- The `orders` table holds exactly those 2 rows.

### The earlier findings

| Finding | How I checked it at `7f8dae8` | Result |
| --- | --- | --- |
| S1, 502 page after the commit (I3) | the route passes the POST to the API (201), then answers 502 HTML; Place order again; the customer's orders counted through `GET /orders` | keys k1,k1; statuses 502, 200; orders 0 → 1. **Closed** |
| S1, 500 problem after the commit (I3b) | the same with a 500 `INTERNAL` problem | keys k1,k1; 500, 200; orders 1 → 2 (+1). **Closed** |
| S1, then a changed note (I3c) | 500 after the commit, note changed to "No onion QA", Place order | 3 POSTs under k1: note `null` → 500, "No onion QA" → **422**, `null` → **200**. The committed order is shown, +1 order, and its stored note is empty. **Closed** |
| S2 M03, M08, M10, M13, M14 | each mutant applied again, `npm test -w @poke-life/web` | all **killed**: `[v1:C2]`; "locks the contact fields and disables Place order…"; "renders Pay and Decline … only while payable"; "labels Pay and Decline in Vietnamese"; "labels Place order in Vietnamese" |
| S2 M33, M29 | web build + `npx playwright test` | both **killed**: the plan scenario fails on `cart-count`, `Expected: "0"`, `Received: "1"` |
| N1 | Pay's answer aborted after the server applied it | refetch, then `paid`, no notice, cart 0, stored as an empty cart, DB `PLACED/SUCCEEDED`. A Decline answer lost the same way: `declined`, cart kept. **Closed** |
| N10 | 409 `ORDER_CONFLICT`, 503 `UNAVAILABLE`, and an unapplied network failure on a payable order | each: refetch, still payable, "That did not go through. Try again.", Pay enabled, cart kept; Pay afterwards works. In `vi`: "Thao tác chưa thực hiện được. Vui lòng thử lại.", which reads as natural Vietnamese. **Closed** |
| N4 | M16 (write back inside the rehydrate promise) | **killed** by "writes nothing when it rehydrates…". **Closed** |
| N5 | `0912.345.678` in the browser | 201, stored as `0912345678`. `0912-345-678` is sent; `84912345678` and `0912/345/678` are refused in the form (`aria-invalid`). **Closed** |
| N6 | the body | the size is correct (see the table above) |

### The new work, as a new change

**The departure "a later 4xx keeps the key".**
- **The API's order of checks** for `POST /orders`:
  1. the policy and the `writes` rate limit;
  2. the body schema;
  3. `place()`: the replay lookup by `(userId, key)` (`order-placement.ts:57`), then pricing (`:60`, which gives 409 or 400 for an unavailable or unknown item), then `CART_STALE` (`:66`), then the write (`:70`).

  Every refusal is thrown before the write, and the only unique index is on orders. So no refusal is ever stored under a key, and a kept key is never stuck.
- **Run in the browser** (cart: bowl + gyoza):
  - **D1.** Nothing written, 500 (unknown); gyoza made unavailable; Place order gives **409** with the menu-changed message, and Place order is disabled. Gyoza removed in another tab, then Place order on the same page: keys k1,k1,k1; lines 2,2,1; statuses 500, 409, **201**; **1 order**.
  - **D4.** The same with gyoza archived: 500, **400**, 201; **1 order**.
  - **D2.** Written, 500, then gyoza unavailable; Place order: the replay comes first, 500 → **200**, **1 order**.
  - **D3.** Written, 500, cart changed in another tab; Place order: 500, **422**, 200. The first body is resent, the committed order is shown, **1 order**.
- So the customer can fix the cart and place exactly one order without leaving the page.

**"Sending" across tabs** (the route holds the POST, then ends it):
- `net::failed`, `timedout`, `aborted` and `connectionreset`: "Placing your order…" and disabled while sending. Afterwards Place order is enabled again; the next press is k1 again and gives 1 order.
- In flight, then to `/cart` and back: Place order is enabled, and the new visit takes k2, 1 order.
- The cart changed in another tab while sending: still disabled and the fieldset still disabled. After the failure it is pressable; k1,k1, lines 1 → 2, 1 order.
- A 429 with no unknown answer before it ends the attempt (k1 → k2).

**`attemptsFor` and the keyed flow** (A is `customer@dev.poke`, B a new sandbox; one browser, one page):
- B sees only its own defaults: no A name, phone, address or note, and no `CART_STALE` box.
- B's press takes a new key (never A's), and B's order carries B's contact name.
- A: commit, 500, sign out, sign in again on the same page, press: k1,k1, 500 → **200**, **1 order**.
- A's routed `CART_STALE`, then sign-out, then B starts a demo: no confirmation shown.
- `localStorage` holds only `poke-cart`, `sessionStorage` nothing, and no key and none of A's data appears in either.
- The attempts live in a `useState` map of `CheckoutPage` (`CheckoutPage.tsx:334-337`). Leaving `/checkout` and coming back takes a new key, so they go with the page.

**The pay page.**
- The full `afterPayRefetch` table, from a throwaway test file run in the clone and then removed: 2 outcomes × 8 order states. `emptyCart` is true only for succeed + paid (`PLACED` or `PREPARING`). `pay.notDone` appears only for payable. Declined, expired, owner-cancelled, refunded and cash give `{false, null}` for both outcomes.
- `cancelQueries` before `setQueryData` (`PayPage.tsx:117`): a refetch held 2.5 s with the pre-payment body, overlapping Pay, still left the confirmation `PLACED`. Its mutant Q13 survives (N1).
- **CodeRabbit's declined points.**
  - A late Pay success navigates after the customer left: the payment went through and the confirmation tells the truth. I agree; CodeRabbit withdrew it.
  - An abandoned flow empties the cart: A's request is in flight, A signs out and B starts a demo, then A's answer lands. B is sent to `/order-placed/<A's id>`, which shows "We cannot find this order." (no data), and the cart is emptied. The cart held the lines A just ordered, so no data leaks and nothing is ordered twice. I agree with not changing it (N6).

### Gate break

`onSimulate('succeed')` → `'decline'`, then `CI=1 npm run test:e2e`: **exit 1**. The plan scenario, the decline test and the 5xx test each fail, and each fails its retry too. The job's step is the same command.

### Mutation run (each change alone, reverted; unit = `npm test -w @poke-life/web`, e2e = web build + `npx playwright test`)

| # | Change | Unit | E2E |
| --- | --- | --- | --- |
| M03, M08, M10, M13, M14, M16 | the earlier survivors | killed | |
| M29, M33 | cash cart: key removed / left full | | killed |
| E1 | Pay sends `decline` | | killed (`CI=1`, retries) |
| Q01 | a 4xx after an unknown answer ends the attempt | killed | |
| Q02 | a 422 resends only the current body | killed | |
| Q03 | a form edit releases an unknown key | killed | |
| Q06 | after an unknown answer a changed body takes a new key | killed | |
| Q08, Q09 | `attemptsFor` always new / shared by every viewer | killed | |
| Q11, Q12 | `afterPayRefetch`: empties after a lost Decline / never says try again | killed | |
| Q15 | the refetch path does not empty a paid cart | survived | killed (test 3) |
| Q16 | `phoneForOrder` strips `/` | killed | |
| **Q07** | **"sending" lost when the cart changes in another tab** (`CheckoutPage.tsx:353`) | **survived** | **survived** |
| **Q10** | **`CheckoutFlow` not keyed by the viewer** (`CheckoutPage.tsx:338`) | **survived** | **survived** |
| Q13 | no `cancelQueries` (`PayPage.tsx:117`) | survived | survived (N1) |
| Q04, Q05, Q14 | the status and code bounds of "unknown" (`attempts.ts:41-42`, `pay-state.ts:26`) | survived | (N2) |
| Q17, Q18 | `confirm` always restarts the held attempt; no confirmation box after an unknown confirm failure | survived | (N3) |

## Blockers

None.

## Should fix

**S1. Two new safety rules have no test, and each one's mutant breaks the live app.** Both are right at this head; my live runs above show it.
- **(a) The viewer key on the flow** (`CheckoutPage.tsx:338`, the fix for CodeRabbit's privacy finding in `607d065`; the author notes that no test reaches the shell). I built Q10 and ran it:
  1. A signs in on `/checkout` and enters "Alice Unique QA / 9 Private Lane, District 3".
  2. A gets a `CART_STALE` and signs out.
  3. B starts a demo on the same page. B is shown A's confirmation box.
  4. B presses Confirm. **B's order is stored with contact name and address "Alice Unique QA / 9 Private Lane, District 3"** (from `psql`).

  At this head (K6) nothing carries over. No unit or e2e test fails with Q10.
- **(b) "Sending" survives a cart change** (`CheckoutPage.tsx:353`; the author's departure "no overlapping presses"). I built Q07 and ran it:
  1. Place order; the POST is held.
  2. A side is added in another tab, and Place order turns **enabled**.
  3. A second press sends **k2**, and both commit: **2 orders**.

  At this head: disabled, k1 only, 1 order. No test fails with Q07.
- **Fix.** Pin each one in the existing harness:
  - for (a), an e2e test that routes a `CART_STALE` for one demo, signs out, starts a second demo on the same `/checkout`, and expects no `cart-stale` box and the second demo's defaults;
  - for (b), an e2e test that holds the first POST, adds a side in a second page, and expects Place order to stay disabled.

  Alternatively, extract the state rule at `:353` into a pure function and test it in Node.

## Notes

**N1. `cancelQueries` (Q13) is untested.** If it regressed, a late stale fetch could show a paid order as payable for a moment. A press then gets 409 and refetches, so the state recovers, as CodeRabbit said. The risk is low.

**N2. The bounds of "unknown" are unpinned (Q04, Q05, Q14).**
- The tests cover a 500 `INTERNAL`, a 502 HTML page, a network failure, a 429 and a 409.
- No test has a 5xx problem whose code is not `INTERNAL` or `UNAVAILABLE`, or a 4xx whose body is not a problem. The API answers `INTERNAL` for every unexpected placement failure, so Q04 and Q14 change nothing today.
- Q05 (a proxy's 4xx page counted as "nothing written") departs from the coordinator's wording, "a body that is not a problem keeps the key". One test row would pin it.

**N3. Q17 and Q18 survive, but they change nothing that matters.**
- **Q17:** `confirm`'s key check (`attempts.ts:117`) only matters if the stale attempt's key differs from the held one. The keyed flow makes that unreachable.
- **Q18:** after an unknown failure of a confirmation, the page goes back to editing instead of the confirmation box. The key is still held, so the next press replays or 422-resends correctly. This is a UX difference only.

**N4. A failure's message is lost when the cart changed while sending.** `show()` keeps the lines from the moment of the press (`CheckoutPage.tsx:354-355`). After such a failure the page drops back to editing with no "Something went wrong" (X-tabs: "(none)"). The key and the result are right.

**N5. The 422 path drops the customer's edits without saying so.** After an unknown answer, a corrected address or note is replaced by the committed order (I3c: the note is gone). The confirmation shows neither the address nor the note. This is the coordinator's rule; one line on the confirmation saying "your earlier order was placed" would make it visible.

**N6. An abandoned flow sends the next customer to "We cannot find this order."** Shown above: B lands on A's order URL with no data, and the cart is emptied. It needs a switch of account within one request. No change is needed.

**N7. A reload after an unknown answer takes a new key.** In K4 that gave a second order. This is decision 2's "each new visit", already accepted as review note N3.

## Checklist

- **scope:** pass. `plan-scope` exit 0, the merge diff for #45's paths is empty, and the PR's own changes since `4ff6693` are inside section 11 plus `## Scope`.
- **tests_added:** pass. New unit tests for S1, N1, N10, N4 and N5, the S2 assertions, and a new e2e test (a 5xx after the write and a lost Pay answer).
- **failing_first:** pass. Each earlier survivor now fails a test (M03, M08, M10, M13, M14, M16 unit; M29, M33 e2e). Q01–Q03, Q06, Q08, Q09, Q11, Q12 and Q16 fail the new tests. The author's red run on the `4ff6693` source (22 failed) is in the fix comment.
- **no_comments:** pass. No code comment is added in any file changed since `4ff6693`.
- **no_secrets:** pass. Gitleaks finds no leaks; there is no private address, port, path or link in the 6 new commits or their messages.
- **live_scenario:** pass. The plan scenario with the sauce bowl, card and cash, 525 kcal and 115,000 ₫, matches in the admin list and the `orders` table.

## Not verified

- Firefox and WebKit.
- A real 500 or 503 from inside the API after a commit. The browser's answer was replaced after a real commit (201).
- The e2e break on GitHub itself. I ran the CI command locally with `CI=1`.
- The ownership and expiry runs of my first review, repeated at this head. The pay-page code changed, but none of the ownership or expiry paths did.

Verdict: pass with conditions

