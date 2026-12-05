# Review 6202323218 on #47

- Reviewed commit: `ac5b5afdfaed916cc5b8d2297637a2a321b64b75`
- Submitted: 2026-12-05T10:22:27Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/47#pullrequestreview-6202323218

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit ac5b5afdfaed916cc5b8d2297637a2a321b64b75, run in a scratch clone on codebox. The head contains `main` `73291d1` (#48).

**Verdict: pass.**
- Both parts of last round's S1 and the N2 row now have tests, and each of my mutants fails one of them.
- The only product change is a pure extraction (`shownState`) that behaves as `7f8dae8` did.
- Every gate, the e2e suite and CI pass at this head, and I3 and I3b give one order each.
- What is left is three Notes, none of which a user would hit at this head. The most useful one: the page's use of `shownState` is not pinned. A one-line change there brings back the two-order bug with every test green (N1).

Logs: [review folder on `qa-logs`](https://github.com/KaneNguyen03/poke-life/tree/d67c4b7e920a3950c667b141c90497e142d9f456/pr/47/ac5b5af/review-20261205T100930Z), with every command's output, the mutants, the live runs and the scripts, redacted.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install, lint, typecheck, unit, build, lint again | `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run lint` | all exit 0. Unit: config 22, contracts 11, domain 191, api 18 + 116, web **198** |
| Integration | `npm run db:reset`, `npm run test:int` | exit 0, 245 tests |
| E2E, twice | `npm run test:e2e` | 2/2 exit 0, **5 passed** each (33 s, 30 s). No process left with its cwd in the clone, both ports free, `git status` clean. `Bearer` and JWT counts are 0 in the outputs and in `junit.xml` |
| The new e2e test, 5 runs | `npx playwright test -g "same checkout"` | 5/5 pass (8.7–10.9 s), no flake, no process left. Each run adds 2 sandboxes and 1 order to this checkout's own database (7 → 17 and 7 → 12), the same as every test in the file. The next `npm run test:e2e` drops them with its `db:reset`, and CI's runner is thrown away |
| CI | `gh pr checks 47`; the `e2e` job of run 47498351444 (head `ac5b5af`) | every check passes; `e2e` 1 min 9 s, 5 passed, 0 tokens in its log |
| I3, I3b live | built API + `vite preview`; the route passes the POST through (201), then answers 502 HTML / 500 problem; Place order again | keys k1,k1; statuses 502 → 200 and 500 → 200; **+1 order each** |
| Merge brought only `main` | `git diff 73291d1 ac5b5af -- scripts docs/quality/README.md docs/README.md` | 0 lines. `53631ab` changes only `main`'s 6 files, and `git diff --quiet 7f8dae8 53631ab -- apps e2e playwright.config.ts package.json package-lock.json .github evals` exits 0 |
| Scope | `node scripts/guards/plan-scope.mjs --pr 47` | exit 0. The PR's own changes since `7f8dae8`: `CheckoutPage.tsx`, `CheckoutPage.test.tsx`, `attempts.test.ts`, `e2e/ordering.spec.ts`, all in section 11 |
| Secrets, private data, comments | `gitleaks git . --log-opts=origin/main..HEAD`; `grep` of the 112 added lines of `fe62a4c` and `ac5b5af` and their messages | no leaks; no private address, port, path or link; no code comment |
| Body | `wc -l`; `git diff --shortstat origin/main...HEAD` without the lockfile | 39 lines. "2,974 changed lines without the lockfile" = 2,957 + 17. "5 tests" for `ordering.spec.ts` is current. One stale count (N3) |

## Last round's findings

| Finding | Mutant at `ac5b5af` | Fails now | On the live bug, not only the mutant's form? |
| --- | --- | --- | --- |
| **S1 (a)** viewer key on `CheckoutFlow` (`CheckoutPage.tsx:345`) | **Q10** (no `key={viewer}`), web build + `npx playwright test` | **exit 1**: `ordering.spec.ts:228` "a customer who signs in on the same checkout…", at `:252` `getByTestId('cart-stale')` `toHaveCount` `Expected: 0` | **Yes.** In my live Q10 run, B was shown A's confirmation box and Confirm stored B's order under A's name and address. The test fails on that box being shown. Its last assertion (`:263`) also checks that B's placed order carries "Demo guest" and the demo address, so A's details reaching B's order by another path would fail it as well. **Closed** |
| **S1 (b)** "sending" across a cart change | **Q07** (the `sending` clause dropped inside `shownState`), `npm test -w @poke-life/web` | **exit 1**: `CheckoutPage.test.tsx:269` "…keeps 'sending', and 'Place order' disabled, when a side is added…" | **Only in that form.** The test pins the rule at its definition. It does not pin that the page uses it. **Q07w** (`CheckoutPage.tsx:360` back to `held.lines === lines ? held.state : EDITING`) passes every unit and e2e test, and live it gave keys k1,k2 and **2 orders** again. See N1. **Closed as asked** (I offered the pure-function route myself) |
| **N2 row** a 4xx page that is not a problem keeps the key | **Q05** (drop `failure.code !== 'INTERNAL'`) | **exit 1**: `attempts.test.ts:309` "a 4xx whose body is not a problem (a proxy page) keeps the key" | **Closed** |

## The new code

**`CheckoutPage.tsx`, line by line.**
- `:318-323` add `shownState(held, lines)`. It returns `held.state.kind === 'sending' || held.lines === lines ? held.state : EDITING`, character for character the expression that `7f8dae8` had inline at `:353`.
- `:360` replaces that expression with the call. Nothing else in the file changed.
- So every state behaves as before by construction, and the live run agrees. Each state matches what I saw at `7f8dae8`:
  - **editing:** Place order enabled;
  - **sending:** "Placing your order…" disabled, fieldset disabled;
  - **a side added in another tab while sending:** still disabled;
  - **the request then aborted:** enabled again, editing, no message (as last round's N4);
  - **an unknown answer:** enabled, "Something went wrong. Try again.";
  - **`CART_STALE`:** the confirmation box with 116,000 ₫ and no Place order;
  - **a cart change during `CART_STALE`:** back to editing;
  - **a 409 refusal:** the menu-changed message with the cart link.

  (My script's own expectation for the `CART_STALE` row named no alert, but the box itself has `role="alert"`. The page was right, as the log shows.)

**My mutants on `shownState`:**
- **Z1** (`'sending'` → `'stale'`): killed by both new `CheckoutPage.test.tsx` cases.
- **Z2** (always `held.state`): killed by "drops a confirmation that belonged to the cart before the change…".
- **Z3** (compare carts by `lines.length` instead of identity): survives unit and e2e (N2).

**Tests.**
- The new e2e test runs in about 9 s. It uses the test's own `cf-connecting-ip`, so its two demo starts stay inside the 5-per-hour limit, and it routes only `/ingredients`.
- The new unit cases render the view with `renderToStaticMarkup`, as the other page tests do.

## Blockers

None.

## Should fix

None.

## Notes

**N1. The page's use of `shownState` is unpinned.**
- Q07w (`CheckoutPage.tsx:360` derives the state inline without the `sending` clause) passes all 198 unit tests and all 5 e2e tests.
- Live it brought back what Q07 showed last round: Place order enabled mid-request after a cart change in another tab, a second press under k2, and 2 orders in the database.
- At this head the call is there and correct. A regression would have to remove a call to a named, tested function.
- Fix, if wanted: one e2e test that holds the first POST, adds a side in a second page, and expects Place order to stay disabled. The harness already has every piece.

**N2. Z3 survives.** Comparing carts by line count instead of identity passes every test, because the new case changes the number of lines. That form would keep a `CART_STALE` confirmation for the old cart when only a quantity changed in another tab, and Confirm would order the old quantities. Today's identity check is right, since zustand makes a new array on every change. A quantity-change row in the same test would pin it.

**N3. One count in the body is stale.** The Verification row says "3 accepted, 6 refused (`phone.test.ts`)". Since `951d0b4` the test accepts 5 (dots and dashes added) and refuses 6 (`phone.test.ts:6-17`).

## Checklist

- **scope:** pass. `plan-scope` exit 0; the merge brought only `main`'s files (0-line diff); the PR's own 4 changed files are in section 11.
- **tests_added:** pass. The e2e test for S1 (a) (`ordering.spec.ts:228`), two `shownState` cases (`CheckoutPage.test.tsx:269`), and the N2 row (`attempts.test.ts:309`).
- **failing_first:** pass. Q10 exit 1 in e2e; Q07 and Q05 exit 1 in unit; my Z1 and Z2 exit 1. The author's runs of the same three mutants on code identical to `7f8dae8` were exit 0; I saw Q10, Q07 and Q05 pass every test on `7f8dae8` myself last round.
- **no_comments:** pass. None added in `fe62a4c` or `ac5b5af`.
- **no_secrets:** pass. Gitleaks finds no leaks, and `grep` of the new lines and messages finds nothing private.
- **live_scenario:** pass. The only product change is a behaviour-preserving extraction (the expression is identical, and the live state run matches). I3 and I3b give one order each on the built apps. The plan scenario passed at `7f8dae8` and runs as e2e test 1 here (5/5 green, CI green).

## Not verified

- Firefox and WebKit.
- A real 500 or 503 from inside the API after a commit. I3 and I3b replace the browser's answer after a real 201.
- I did not repeat the plan scenario by hand, since `shownState` changed no behaviour. It ran as the first e2e test in both `npm run test:e2e` runs.

Verdict: pass

