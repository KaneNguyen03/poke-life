## Comment 7434973410 at 2026-12-05T08:33:34Z

https://github.com/KaneNguyen03/poke-life/pull/47#issuecomment-7434973410

### QA fixes for review 6201013239

New head: `ac5b5af`. It has two test commits on top of a merge of `main` (#48, `73291d1`). The merge had no conflicts and touches none of this PR's files (`docs/README.md`, `docs/quality/README.md`, `scripts/qa/archive-ci-run.sh`, `scripts/qa/eval-results.mjs`, `scripts/qa/eval-results.test.mjs`, `scripts/qa/qa.test.sh`). Logs: [fix folder](https://github.com/KaneNguyen03/poke-life/tree/f59ab68a60d39618f6651175bc06f6f34c715e0c/pr/47/ac5b5af/fix-20261205T081948Z) (red runs, mutants, clean clone) and [live folder](https://github.com/KaneNguyen03/poke-life/tree/e084bf2317ce33eabc6023ecd55851044bc5045c/pr/47/ac5b5af/live-20261205T081948Z). CI: [run 47498351444](https://github.com/KaneNguyen03/poke-life/actions/runs/47498351444); every required check passes, `e2e` included (1 min 9 s).

| Finding | Status | Commit |
| --- | --- | --- |
| S1 (a) the viewer key on `CheckoutFlow` has no test | fixed: new e2e test | `ac5b5af` |
| S1 (b) "sending" across a cart change has no test | fixed: the rule is now the pure function `shownState`, tested in Node | `fe62a4c` |
| N2 a 4xx whose body is not a problem keeping the key | fixed: one key-test row | `fe62a4c` |
| N1, N3, N4, N6, N7 | left: recorded by the coordinator | n/a |
| N5 | left: for PR 12, as the coordinator decided | n/a |

**Red, on code identical to `7f8dae8`.** The merge `53631ab` changes only `scripts/qa` and docs: `git diff --quiet 7f8dae8 HEAD -- apps e2e playwright.config.ts package.json` exits 0. I ran each mutant alone against every test, `npm test -w @poke-life/web`, then `npm run build -w @poke-life/web && npx playwright test`:

| Mutant | unit | e2e |
| --- | --- | --- |
| Q10 `<CheckoutFlow>` without `key={viewer}` | exit 0, 195 passed | exit 0, 4 passed |
| Q07 `held.state.kind === 'sending' \|\|` removed | exit 0, 195 passed | exit 0, 4 passed |
| Q05 `failure.code !== 'INTERNAL' &&` removed | exit 0, 195 passed | exit 0, 4 passed |

**Green, on the new head.**

| Mutant | Command | Exit | Failing line |
| --- | --- | --- | --- |
| Q10 | web build, then `npx playwright test -g "same checkout"` (passes without the mutant) | 1 | `a customer who signs in on the same checkout sees none of the previous customer's confirmation`: `getByTestId('cart-stale')` `Expected: 0` `Received: 1` |
| Q07 | `npx vitest run src/features/checkout/CheckoutPage.test.tsx` | 1 | `the state shown while the cart changes in another tab > keeps "sending", and "Place order" disabled, when a side is added in another tab while the order is sent` |
| Q05 | `npx vitest run src/features/checkout/attempts.test.ts` | 1 | `a key ends only when the outcome is known > a 4xx whose body is not a problem (a proxy page) keeps the key` |

**What the new tests do.**
- **S1 (a), the e2e test.** Customer A fills in "Customer A" and "9 Other Lane, District 3", gets a `CART_STALE` (the page is shown shoyu 1,000 ₫ cheaper), and signs out with the header's Sign out. A second demo then starts on the same `/checkout`. Expected: no `cart-stale` box, and "Demo guest" with the demo address in the fields. The second demo's own press gets its own `CART_STALE`, and Confirm places an order with `contactName` "Demo guest" and the demo address (201).
- **S1 (b), the unit test.** `shownState` keeps `{ kind: 'sending' }` when a side was added after the press, and the view renders "Place order" disabled for that state. A second case checks that a confirmation that belonged to the cart before the change is dropped, and kept while the cart is the same.
- **N2, the key-test row.** A 403 HTML page (`ApiError.from` gives `INTERNAL` with status 403) is refused with `outcomeKnown` false, and the next press carries the same key.

**Full sequence**, on a clean clone of the new head: `npm ci`, lint, typecheck, test (web 198), build, lint again, `db:reset`, `test:int` (245), then `npm run test:e2e` twice (5 passed each). All exit 0.

**Live.** The product change is only the extraction of `shownState`, with behaviour unchanged. I ran the plan's scenario once on the built apps anyway, plus I3 and I3b:
- card: PLACED, SUCCEEDED, 525, 115000;
- cash: PLACED, PENDING, 525, 115000;
- I3 and I3b: one order each, under one key.


