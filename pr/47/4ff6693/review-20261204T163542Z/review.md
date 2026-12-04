# Review 6192778225 on #47

- Reviewed commit: `4ff6693c23dda534c03ebdd69d45774b40cbe478`
- Submitted: 2026-12-04T16:35:42Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/47#pullrequestreview-6192778225

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 4ff6693c23dda534c03ebdd69d45774b40cbe478, run in a scratch clone on codebox. The coordinator moved the review from `6d3a17d` to this head during my run. `4ff6693` is GitHub's merge of `main` `a1966f9` (#46) into `6d3a17d`. It adds only #46's nine files under `apps/api`. Its diff from `6d3a17d` is byte-identical to `e39fa28..a1966f9`, and `git merge-tree --write-tree origin/main HEAD` equals the tested tree (`6cfe553`). I first ran lint, typecheck, unit, build and lint again on `6d3a17d` (all exit 0). Everything else below ran on `4ff6693`.

**Verdict: pass with conditions.** Every gate passes at this head: the plan's checks, the live scenario with the sauce bowl, 33 generated carts whose web total equals the stored total, five `npm run test:e2e` runs and CI. There is no Blocker. The conditions are two Should-fix items:
- **S1.** The checkout takes a new idempotency key after a 5xx. I placed two orders from one intended order when a 500 or a proxy 502 followed the commit.
- **S2.** Six rules that the brief names are pinned by no test, unit or e2e. A seventh, the `vi` translations, has no test either.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0, 0 vulnerabilities |
| Lint, typecheck, unit, build, lint again | `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run lint` | all exit 0. Unit: config 22, contracts 11, domain 191, api 116, web 173 tests |
| Integration | `npm run db:reset`, `npm run test:int` | exit 0, 245 tests in 25 files |
| E2E, 5 runs at load < 4 | `npm run test:e2e` (build, `db:reset`, built API, `vite preview`) | 5/5 exit 0, 3 passed each. Total 41, 49, 48, 47, 44 s; Playwright 18.9–21.5 s. No retry or flake. After each run: no process left with its cwd in the clone, both ports free, `git status` clean |
| CI at `4ff6693` | `gh pr checks 47` | 21/21 pass; `e2e` 61 s |
| `e2e` stability | job logs of the 4 runs so far (`fcb1906`, `0f0bedf`, `6d3a17d`, `4ff6693`) | 4/4 green, 61–70 s each. The compose DB is healthy, 2 migrations and the dev seed in every log |
| Tokens in output | `grep -c` for `Bearer `, a JWT and `accessToken` in my 5 run outputs, `reports/e2e/junit.xml` and the 4 CI `e2e` logs | 0 everywhere |
| Scope | `node scripts/guards/plan-scope.mjs --pr 47` | exit 0; 9 paths outside section 11, each allowed or explained in `## Scope`. `ci.yml` is the only workflow changed. `apps/web/src/main.tsx` and `apps/web/vite.config.ts` are unchanged, and there is no `App.tsx`. Nothing under `apps/api/` changed in the PR's own commits |
| Secrets and private data | `gitleaks git . --log-opts=origin/main..HEAD`; `grep` of the added lines and the messages of all 8 PR commits for IPs, host names, ports, home paths and tokens | no leaks. No private address, port or link in any commit. Only `127.0.0.1,::1` (loopback, `playwright.config.ts:50`) |
| Dependencies | lockfile entries; `npm install --package-lock-only`; `npm audit` | the lockfile diff adds only `@playwright/test`, `playwright`, `playwright-core` 1.65.1 and `allure-playwright` 3.15.0. Each `resolved` is the registry tarball of its own name, with sha512 integrity. `allure-js-commons` was already present. The lockfile is unchanged by `--package-lock-only`. Audit: 0 (all and `--omit=dev`). Pins are exact |
| `ci.yml` | `node scripts/guards/v1-checks.mjs`; planted `p12-prettier-ci-workflow`, `v1-s8-audit-commented-out`, `v1-s8-audit-or-true` | 8/8 hold; 3/3 `CAUGHT`. `permissions: contents: read` unchanged; the new job uses no secret |
| C2 | `node evals/planted/run.mjs --only v1-c2-custom-bowl-dropped` | `CAUGHT` (unit, exit 1). In CI the `[v1:C2]` test runs in `unit` and the case in `planted-defects-v1`, and both are required checks on `main` (read from branch protection). `e2e` is not |
| Register | `node scripts/guards/defect-register.mjs` | 0 problems; 13 done. The md row matches the register |
| Comments | `grep` of every added line, YAML included | no code comment added |
| Allure | unset; `ALLURE_RESULTS_DIR=allure-results`; an absolute scratch path | unset: 0 result files anywhere. Relative: exit 1 with the config's message, no folder created. Absolute: 3 results and 4 `.webm` files; each result has the `feature` label equal to "Checkout and payment" and attachments of type `video/webm`. Label names: `_fallbackTestCaseId, feature, framework, host, language, package, parentSuite, subSuite, suite, thread, titlePath` |
| Trusted loopback | `grep -rn TRUSTED_PROXY_IPS` | only in `playwright.config.ts:50` (the e2e API's `webServer.env`). Not in `.env.example`, `infra/` or a default (`config.schema.ts`: `''`) |

### Live scenario (`npm run db:reset`, then the built API with `node dist/main.js` and `vite preview`; my own Playwright script)

Every check below passed.
- **L04.** The plan bowl (rice + salmon + edamame) shows "Pick 1 sauce", no kcal, and "Add to cart" disabled.
- **L05.** With shoyu: 525 kcal and 100,000 ₫.
- **L06.** Checkout pre-fills Demo guest, `0900 000 000` and the demo address, shows the notice, and shows 100,000 / 15,000 / 115,000 ₫ and 525 kcal.
- **L07.** Card goes to `/pay/<id>` with 115,000 ₫, and the cart is kept.
- **L08.** Pay goes to `/order-placed/<id>`, `PLACED`, 115,000 ₫. The cart is 0 and the stored value is `{"state":{"lines":[]},"version":1}`, not a removed key.
- **L10.** "Open admin view" shows the sandbox admin. `GET /admin/orders?status=PLACED` with that tab's token lists the order as `PLACED`, `SIMULATED_CARD`, `SUCCEEDED`, 525, 115000.
- **L11–L12.** The same bowl by cash: `/order-placed/<id>` with no `/pay/` navigation and no simulate request. Admin list: `PLACED`, `CASH_ON_DELIVERY`, `PENDING`, 525, 115000.
- **L13.** The `orders` table holds exactly these 2 rows for this customer.

This is the only live run of this code after the four fixes in `6d3a17d`.

### Idempotency rules, derived from §6.1 and decision 2 before I read the code, then run in Chromium against the `orders` table

| Sequence | Key it must carry | Seen | Orders |
| --- | --- | --- | --- |
| double click on Place order | one press: blocked, or the same key | `dblclick`: 1 POST. Two `click()` in one task: 2 POSTs, same key | 1 / 1 |
| resend after a network failure (server committed, answer lost) | same key | "Something went wrong. Try again.", then a press gives the same key and a 200 replay | 1 |
| `CART_STALE` confirmation (shoyu +1,000 ₫ in the DB after the page loaded) | same key, `expectedTotalVnd` = server total | 409, "116,000 ₫" shown, nothing created before Confirm, then keys k1,k1 with 115000 → 116000 | 1, at 116000 |
| 422 on that confirmation (first body committed, browser shown `CART_STALE`) | same key, the first body again | 409 → 422 → 200, keys k1,k1,k1, the committed order shown at 115,000 ₫ | 1 |
| second order after a declined card | new key | k1 → k2. The first order is `CANCELLED/FAILED` and the cart is kept | 2 (intended) |
| reload of `/checkout` while in flight (server got it) | new visit, new key | Place order disabled and "Placing your order…" while sending. After the reload: cart 1, no hint; the next press takes k2 | 2 (N3) |
| Back after an order, then Place order | new visit, new key | cash: empty checkout. Card unpaid: k3 and a second `AWAITING_PAYMENT`. Card paid: the pay page says paid and checkout is empty | as designed |
| **5xx after the commit** (not in the brief's list) | **same key** (decision 2: no returned order, no change, same visit) | **k1 → k2** | **2 (S1)** |

### Web total against the stored total

33 generated carts (seeded PRNG): 8 custom-bowl, 7 signature, 6 sides, 8 mixed, three of 20 lines (one with every line at quantity 20: 63,815,000 ₫) and one single side. Each was written to `poke-cart`, then checkout read, then placed by cash. Web total = `POST /orders` `totalVnd` = `orders.total_vnd`, and web kcal = `total_kcal`, for **33/33**. The stored cart kept every line.

### Ownership (risk 7.1)

| Who | `/pay/<id>` and `/order-placed/<id>` of customer 1 | A made-up id |
| --- | --- | --- |
| signed-out visitor | "Your session has ended. Sign in again.", no API call | the same |
| second sandbox | "We cannot find this order." (404 ×5); `simulate` 404 `NOT_FOUND` | the same |
| first sandbox's admin: bearer on `GET /orders/<id>`; a browser holding only the admin cookie | 404 `NOT_FOUND`; the session-ended message | the same |

Nobody but the owner sees the order or learns that it exists. The admin tab of the owner's own browser does see it, because `/pay/*` uses the customer slot of that browser (§6.2).

### Pay states in a browser (risk 7.2)

| State | First load / reload | Notes |
| --- | --- | --- |
| payable | payable / payable, with Pay and Decline | |
| paid (double click on Pay) | paid / paid, with "See your order" | 1 simulate call, 2 events, `SUCCEEDED` |
| declined | declined / declined, with Try again | `CANCELLED/FAILED` |
| expired, by the real job (`created_at` −16 min, cancelled 54 s later) | expired / expired, with Try again | Pay on the stale page: 409, then a refetch, then expired with no error text |
| cancelled by its owner | cancelled / cancelled, with Try again | `CANCELLED/VOIDED` |
| refunded (paid, then the admin cancels) | refunded / refunded, no link | `CANCELLED/REFUNDED` |
| cash order on `/pay/` | cash / cash, with "See your order", no buttons | |
| Pay racing the expiry (`created_at` −16 min, Pay at once) | paid | the API accepts until the job runs (#44's API) |
| a real 409 `ORDER_CONFLICT` on `4ff6693` (row held `FOR UPDATE` 8 s) | 409, then a refetch, then payable again with no message; Pay afterwards succeeds | |
| an injected 503 `UNAVAILABLE` | a refetch, then Pay again with no message; Pay afterwards succeeds | a real 503 did not occur: with the table locked, the simulate waited and returned 200 |
| `vi` | checkout `115.000 ₫` (all figures), pay `115.000 ₫`, confirmation `115.000 ₫`; every label is Vietnamese | |

The e2e tests stay inside #46's writes limit: each test opens the admin view once with its own sandbox. 4/4 CI runs and 5/5 local runs are green on #46's API.

### Cart store (risk 7.3)

- Tab A removes the key, or tab A clears storage: tab B shows 0, and B's next add stores only that line.
- A cash order `PLACED` in A: B shows 0, and storage holds `{"state":{"lines":[]},"version":1}`.
- A card order: B shows 1 while unpaid and 0 after Pay.
- #42's mutants: F1 (M15), F6 (M31) and F13 written synchronously (M32) are each **killed** by a `cart-store.test.ts` test. A deferred F13 (M16) survives (N4).

### Breaks of the gates (item 4 and departure 12)

| Break | Command | Exit | Catch |
| --- | --- | --- | --- |
| E1: the pay button sends `decline` | `CI=1 npm run test:e2e` | 1 | tests 1 and 2 fail, both on the retry too. CI runs the same command, so the job fails |
| TE1: type error in `e2e/fixtures.ts` | `npm run typecheck` | 2 | `e2e/fixtures.ts(15,14): error TS2322` |
| TE2: type error in `playwright.config.ts` | `npm run typecheck` | 2 | `playwright.config.ts(12,7): error TS2322` |
| FP1: `page.goto` not awaited in `ordering.spec.ts` | `npm run lint` | 1 | 3 × `@typescript-eslint/no-floating-promises` |
| FP2: floating promise in `playwright.config.ts` | `npm run lint` | 1 | `25:1 … no-floating-promises` |

After the E1 run, `reports/e2e/` holds `junit.xml` (0 tokens), `artifacts/.last-run.json` and, for each failed attempt, `trace.zip`, `video.webm`, `test-failed-1.png` and `error-context.md`. Each trace holds 1 distinct JWT, and the refresh cookie appears by name (counts only). The body's sentence is true; see N11.

### Mutation run (each change alone, reverted; unit = `npm test -w @poke-life/web`, e2e = web build + `npx playwright test`)

| # | Change | Unit | E2E |
| --- | --- | --- | --- |
| M01 | a `CUSTOM_BOWL` line without its last selection | killed `[v1:C2]` | |
| M02 | a product line's quantity sent as 1 | killed `[v1:C2]` | |
| **M03** | **a bowl line's quantity sent as 1** | **survived** | **survived** |
| M04 | fee added twice | killed | |
| M05 | fee left out of `expectedTotalVnd` | killed | |
| M06 | new key on a resend after a network failure | killed | |
| M07 | key kept after a returned order | killed | |
| **M08** | **Place order enabled while sending** | **survived** | **survived** |
| M09 | cart emptied when a card order is created | survived | killed (test 2) |
| **M10** | **Pay and Decline shown for an expired order** | **survived** | **survived** |
| M11 | a 503 on Pay shown as an error | killed | |
| M12 | sandbox pre-fill shown to a real account | killed | |
| **M13, M14** | **`vi` `pay.pay` / `checkout.place` left in English** | **survived** | not run |
| M15 | #42 F1 | killed | |
| M16 | #42 F13, written back after the rehydrate promise | survived (N4) | |
| M17, M18 | #42 S1 undone (missing key reads null; `clear()` not followed) | killed | |
| M19, M20 | 422 on the confirmation: new key / no resend | killed | |
| M21, M22 | an unpaid order routed to, or shown as, placed | killed | |
| M23 | phone rule accepts 10-digit `02…` | survived (N5) | |
| M24, M25 | a line that does not quote: left out of the total / dropped from the body | killed | |
| M26 | order cache keyed without the viewer | killed | |
| M27 | decline empties the cart | survived | killed (test 2) |
| M28 | `CART_STALE` confirmed with the old total | killed | |
| **M29** | **cash order empties the cart by removing the key** | **survived** | **survived** |
| M30 | control: keep the key after a 500 (S1's fix) | no test breaks | |
| M31, M32 | #42 F6; #42 F13 written synchronously | killed | |
| **M33** | **a cash order leaves the cart full** | **survived** | **survived** |

The other 21 unit mutants and E1 were killed. No test reads its expected value from the code under test.

## Blockers

None.

## Should fix

**S1. After a 5xx the checkout drops the idempotency key, so a retry of the same body places a second order.**
- **Where.** `refusalOf` sets `sameAttempt: false` for every `ApiError` (`apps/web/src/features/checkout/attempts.ts:47`). `send` then releases the key (`:75`). `ApiError.from` turns any non-problem body into `INTERNAL` (`api-error.ts:20`), so a proxy 502, 504 or 524 is treated the same way.
- **What decision 2 says.** A new key follows "any returned order, a form or cart change, and each new visit". A 5xx is none of these, and it is the one refusal after which the order may already exist. `order-placement.ts:70-75` commits and then reads the order back. A failure there, such as a pool timeout under load, answers 500 after the commit, as CodeRabbit found.
- **Shown live.** For each case the route passed the request to the API, which committed (201), and then answered the browser:
  - with a 502 HTML page (I3): "Something went wrong. Try again.", then Place order again: keys k1 → k2, **2 orders**;
  - with a 500 `INTERNAL` problem (I3b): the same, **2 orders**;
  - with an aborted connection (I2): keys k1 → k1, a 200 replay, **1 order**.

  The same unknown outcome is safe as a network failure and doubles the order as a 5xx.
- **Fix.** Keep the key for a 5xx: `sameAttempt: failure.status >= 500` at `attempts.ts:47`, with a test. An unchanged resend under the same key either replays the committed order or places the first one, so keeping the key is never worse. M30 shows that no existing test depends on releasing it. If the builder's brief settles this the other way, as the author says, the coordinator should confirm that against decision 2.

**S2. Seven rules have no test, unit or e2e. Each needs one assertion.** The code is right at this head in each case; the live runs show it.
- **M03.** A bowl line's `quantity` is unpinned. The `[v1:C2]` cart has its bowl at quantity 1 (`order-body.test.ts:25`), so sending 1 for every bowl passes. With that change, two bowls would get a `CART_STALE` at a lower total, and Confirm would order one. Fix: quantity 2 on the bowl in that test.
- **M08.** "Place order" is not pinned as disabled while sending (`CheckoutPage.tsx:250`). "locks the contact fields while an order is being sent" (`CheckoutPage.test.tsx:201`) checks only the fieldset, and the button is outside it. Fix: assert `disabled=""` on `place-order` in that test.
- **M10.** Pay and Decline for an expired order are unpinned (`PayPage.tsx:39`). "renders Pay and Decline … only while payable" (`PayPage.test.tsx:61`) leaves out expired and cancelled. Fix: add both to `others`.
- **M33 and M29.** Decision 4's cash half is unpinned: the cart empties, by writing an empty cart, when the cash order comes back `PLACED` (`CheckoutPage.tsx:347`). The e2e spec checks `cart-count` only after card orders (`ordering.spec.ts:61, 142`), and no unit test reaches `settle`. Fix: `expect(cart-count).toHaveText('0')` after the cash confirmation (`ordering.spec.ts:85-93`). Note that `e2e` is not required yet (N8).
- **M13 and M14.** No test reads a Vietnamese string on the three new pages, so any `vi` value can be left in English. The `vi` tests check only figures. Fix: one `vi` label per page, for example `Đặt hàng` and `Trả tiền`.

## Notes

**N1. The tab can see `PLACED` and keep the cart.** The Pay answer is lost after the server applied it (route: fetch, then abort). The page shows "Something went wrong. Try again." A second Pay gets 409, refetches, and shows "This order is paid." with "See your order", but `cart-count` stays 1 (P10). This meets decision 4's "only when", but the ordered bowl stays in the cart. Cheap fix: empty the cart in the `fetch-again` branch (`PayPage.tsx:125`) when the refetched order is paid after this tab's own Pay.

**N2. A line added in a second tab during payment disappears (CodeRabbit's case).** Tab A is on `/pay/<id>`, tab B adds miso, and A pays: the cart goes from `[bowl, miso]` to `[]` (C5). The order does not contain the miso, and the confirmation lists no lines, so nothing tells the customer. This follows decision 4 as written ("by writing an empty cart"). Removing only the submitted lines would keep the miso; the coordinator decides. The 500 case CodeRabbit raised is S1.

**N3. A reload while an order is in flight can lead to a second order, with no hint.** After the reload the cart is full and the key is new (decision 2's "each new visit"), so the next press places a second order (I7). The plan accepts this. PR 12's history will at least show both orders.

**N4. F13, deferred, survives.** A write-back inside `rehydrate().then(...)` passes "writes nothing when it rehydrates…" (`cart-store.test.ts:267`), because that test asserts synchronously, before the microtask runs. The synchronous form (M32) is killed. The surviving form needs another tab's write to land inside one microtask, so the risk is small. `await` before the assertion would pin it.

**N5. The phone rule.** Every accepted number is `0` + 9 digits or `+84` + 9 digits, and the contract's `^\+?[0-9 ]{8,20}$` accepts each one. Some common Vietnamese spellings are refused: `0901.234.567`, `0901-234-567` (pinned as refused) and `84901234567` (pinned as refused). The hint gives the format, so the customer can retype. Stripping `.` and `-` along with spaces would accept them. M23 (accepting `02` + 8 digits) is not a real number format, since landlines have 11 digits.

**N6. Size.** The PR is 2,484 changed lines without the lockfile (2,467 + / 17 −). The body says 2,404, and the plan's target is ≤ 600. About half is tests and e2e. It reads in full, but it is four times the target.

**N7. `docs/process/agent-pipeline.md:128` is now wrong.** It says traces and videos of passing e2e tests are kept as CI artifacts, and CI keeps none. Keeping none is the safer choice: the repository is public, and a trace holds the session tokens. The doc should change in a docs PR. Row 2 (JUnit to `qa-logs`) holds: `archive-ci-run.sh` keeps `*.xml`.

**N8. Departure 4: what only e2e tests, and what nothing tests.** The body cites §10 for "no Testing Library". §10 in fact lists "Vitest + Testing Library" for the checkout form, though no earlier PR installed it either. The stateful shells (`CheckoutPage.settle`, `PayPage.simulate`) are reached only by the three e2e tests: M09 and M27 die only there. Some of their rules are pinned nowhere (S2: M08, M29, M33). While `e2e` is not required (decision 8), the cart rules of decision 4 have no required guard. That is acceptable for the short time until `e2e` is required, if S2 adds the missing assertions.

**N9. A signed-out visitor on `/pay/<id>` sees "Your session has ended. Sign in again."** That wording is odd for someone who never signed in, and the pay page, unlike the confirmation, offers no demo or sign-in. It is the same for every id, so nothing leaks.

**N10. The pay page's 409 and 503 handling on `4ff6693` works as #44's N2 asked.** The page refetches and shows the real state, but says nothing. After a 409 or 503 on a still-payable order, Pay simply reappears. A one-line "Try again" notice would help.

**N11. The failed-run artifact.** It also holds `error-context.md` (0 JWTs) and `.last-run.json`. Each trace holds the refresh cookie as well as the access token. Both are throwaways of the runner's database, signed with `.env.example`'s placeholder secret, so the body's risk sentence holds.

**N12. Cost for PR 13.** The harness serves the web with `vite preview`, whose proxy is `server.proxy` with `/api` only and no `ws` (`apps/web/vite.config.ts`, unchanged here). `tracking.spec.ts` may need a proxy change, and `vite.config.ts` is not in PR 13's list. The author also lists this as not verified.

**N13. `pretest:e2e` resets this checkout's database** before Playwright refuses a taken port (CodeRabbit). The plan asks for `db:reset`, and `AGENTS.md` says the ports must be free, so this is as designed.

### The author's departures

| # | Departure | Reason true? Safe? Cost to a later PR? |
| --- | --- | --- |
| 1 | the sauce bowl, 525 kcal / 115,000 ₫ | True: L04 shows "Pick 1 sauce" and Add disabled, and #42 N1 found the same. Safe. PR 12 and 13 scenarios should use the same bowl |
| 2 | "attempt" = one press, one body | Meets the plan's "a new key for each attempt" and #38 N2 (the `CART_STALE` confirmation under the same key, I4; the 422 resend, I5). It departs from decision 2 for a 5xx (S1) |
| 3 | C2 by a unit test | Guarded well: `[v1:C2]` in the required `unit` job and the planted case in the required `planted-defects-v1` job, `CAUGHT`. The test also parses the strict contract, which covers v1's forbidden property and bad payment method. `v1-defects.json` still names the spec, which is harmless |
| 4 | no react-hook-form or Testing Library | See N8 and S2 |
| 5 | VN phone rule | See N5 |
| 6 | `/order-placed/:orderId` and the cart's Checkout link | Fine. The Checkout link is the only way in and is tested (`CartPage.test.tsx`). It does not clash with PR 12's `/orders/:id` |
| 7 | `totals` on `ApiError` | Needed (#38 N6.4) and safe: an optional field of the strict problem schema. Killed by the author's b05 |
| 8 | CI DB via `db:reset` and compose | 4/4 green, 61–70 s per job. A small sample, but no flake |
| 9 | `e2e` not required yet | Decision 8. Until then, see N8 |
| 10 | size | N6 |
| 11 | no trace or video of passing tests | N7 |
| 12 | `e2e/eslint.config.mjs`, `e2e/tsconfig.json` | True: the root lint and typecheck cover both `e2e/` and `playwright.config.ts` (TE1, TE2, FP1, FP2) |
| 13 | Allure label from an annotation | Works: each result has `feature` "Checkout and payment" with no `allure-js-commons` import |
| 14 | a link, not a redirect, on the pay page for paid and cash orders | Harmless: Pay's own answer does navigate. Reload stays on the page with a link |
| 15 | three CodeRabbit findings declined | The 500: S1, the customer can be worse off (2 orders). The submitted lines: N2, the customer can lose a line added in another tab, without notice |

#38 N2 and N3 (both catalog codes mean "fix the cart": W2 409, W3 400, both with the cart link and Place order disabled after the refetch) are honoured, and so is N6.4. #42 N1, N5 (C3) and N11 are honoured: "Cart (n)" is unchanged, and the checkout refuses a partial cart (W1). So are #42 re-review S1 (C1, C2, M17, M18) and S2 (M15, M31, M32), and #44 N2 (P4, P9).

## Not verified

- Firefox and WebKit.
- A real 503 from #46's blocked read. My table lock made the simulate wait and succeed, so the 503 path was tested with an injected answer only.
- A real 500 after the commit inside the API. S1 was shown with the browser's answer replaced after a real commit.
- The `e2e` job's behaviour on GitHub with E1. I ran the CI command locally with `CI=1`; CI fails a step on a non-zero exit.
- The socket through `vite preview` (N12).

Verdict: pass with conditions

