# Review 6184328726 on #46

- Reviewed commit: `3911b5e7c8fd512d1e41f73b6665b1bfaf5c34b2`
- Submitted: 2026-12-04T06:16:37Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/46#pullrequestreview-6184328726

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 3911b5e7c8fd512d1e41f73b6665b1bfaf5c34b2, run in a fresh scratch clone on codebox (merged with `origin/main` d80528b, a no-op merge).

**Verdict: pass with conditions.** Every fix does what its note asked, and every run passes at this head. Nothing here would break for a user or a later PR. The conditions are two test gaps, each on a rule the coordinator named:
- the owner's list is not pinned to one snapshot (my mutant n02 survives);
- N5's refusal is not pinned for the admin (n07 survives).

I also reviewed the fourth commit, the read timeout answered with 503. One claim in the PR's Tradeoffs does not hold: a starved pool answers 500, as it does on `main`, not 409 or 503 (N1 below).

## What I ran

| Check | Command | Result |
|---|---|---|
| Install, lint, typecheck, unit, build, lint again | `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run lint` | all exit 0; unit 11 + 191 + 114 + 60 (the `rate-limiter` timing test passed) |
| Database and integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | exit 0; 25 files, 243 tests |
| CI | `gh pr checks 46` | 20 checks pass on `3911b5e` |
| Scope | `node scripts/guards/plan-scope.mjs --pr 46` | exit 0: "Route: fix between plan PRs. 9 changed." (limit 10; no harness file) |
| Title | `PR_TITLE=… node scripts/guards/pr-title.mjs` | ok |
| No migration, dependency, error code or domain change | `git diff --stat origin/main...HEAD -- packages apps/api/prisma '*package*.json'` | empty. `UNAVAILABLE` (503) and `ORDER_CONFLICT` (409) are on `main`'s closed list |
| Comments | every added line of the nine files matching `//`, `/*` or `*` | none added |
| Secrets | `gitleaks git . --log-opts=origin/main..HEAD` | no leaks |
| Matrix file, three times | `npx vitest run --project int test/authz/authz-matrix.int.test.ts` | 3 × exit 0, 2 passed |
| Live: PR 8's scenario | built API, curl, one `miso-soup` | pass (below) |
| My probes | the races, the 8 s holds, a starved 10-connection pool and a 2-connection pool, 50 concurrent reads, N5's full table, `PATCH /me` × 62 | below |
| Mutation run | 25 single changes, one at a time | 19 killed, 6 survived |

The 1-minute load was at most 4.0 at the start of every heavy or timing step. I waited whenever it was higher.

### Live (`npm run db:reset`, the built API with its timer)

| Step | Expected | Seen |
|---|---|---|
| Card order | 201, `AWAITING_PAYMENT`, `PENDING` | 201, `AWAITING_PAYMENT`, `PENDING`, 40,000 |
| `succeed` | `PLACED`, `SUCCEEDED` | 200, `PLACED`, `SUCCEEDED`, by `system` |
| Second order, `decline` | `CANCELLED`, `FAILED` | 200, `CANCELLED`, `FAILED`, by `system` |
| Third order, `created_at` −16 min, no call | the timer cancels it | `CANCELLED`, `VOIDED`, by `system`, 58 s later; log `payment_expiry … expired=1` |

## Each note, from my own failing runs

These are races of HTTP calls against an in-process app, 25 rounds per pair with a random 0–15 ms offset. After every round I checked the rows: events = version + 1, the event chain, and the §5.3 pairs.

- **N1, the read race.**
  - simulate ∥ cleanup answers 404 ×14, 409 `ORDER_CONFLICT` ×4, 200 ×7, and never 500. On `68e68f1` it gave 500 in 3 of 50.
  - `GET /orders/:id` and `GET /orders` ∥ cleanup answer 200 or 404.
  - The expiry run ∥ cleanup:
    - `expired 1` ×11;
    - `expired 0` with no skip ×8 (cleanup came first);
    - `expired 0` with a `NOT_FOUND` skip ×4;
    - `expired 0` with an `ORDER_CONFLICT` skip ×2.
- **N1, the lock: my 8-second holds on the built API.**
  - **P1, a row lock:** an order row held `FOR UPDATE` for 8 s. The transition answers 409 `ORDER_CONFLICT`; the retry sent at once answers 200. Afterwards the order is `PREPARING` v1 with exactly one `PREPARING` event, so nothing was written twice.
  - **P2, an `UPDATE` that sleeps 8 s inside Postgres:** 409, the write is rolled back (`PLACED` v0, 1 event), and no session is left idle in a transaction.
  - **P3, the expiry job meeting that same `UPDATE`:** the job logs `payment_expiry_skipped orderId=… code=ORDER_CONFLICT error=AppError`, and the order is intact.
- **N4.**
  - The author's test covers a cancel deleted at its commit; under n03 (the read-back moved after the commit) it fails, so it is pinned.
  - In the races above, every skip line matches `^payment_expiry_skipped orderId=\S+ code=\S+ error=\w+$`, with no message text.
- **N5.** `paymentStatusAfter` over every actor × card outcome × target, from `AWAITING_PAYMENT`/`PENDING`, accepts exactly two of the 30: `system CARD_PAID → PLACED = SUCCEEDED` and `system CARD_DECLINED → CANCELLED = FAILED`. The other 28, including `CARD_PAID` with `to: 'CANCELLED'` and every owner and admin row, throw the §5.3 error, which `applyEvent` raises before it writes.
- **N8.**
  - My r5b now fails the new test (n09): a new write route with no limit, even with its matrix row.
  - The test also refuses an exception that names no existing route.
  - Live, `PATCH /me` × 62 by one user gives 60 × 200, then 429.

## The departures and choices

1. **200 with the last committed view instead of 404.**
   - Safe. Cleanup deletes only orders of sandboxes that expired more than 15 minutes ago, whose tokens are already dead (§6.5). So the only reader who can meet one is the real admin's board, and it shows the order as it stood when the read began.
   - The next read answers 404. No order page or tracker from PR 12–14 can be misled by more than one refresh.
2. **Every order read is a REPEATABLE READ transaction.**
   - **Cost**, 3 rounds each, on this head and on `main`'s API code:

     | 50 concurrent | `main`: p50 / p95 | `3911b5e`: p50 / p95 |
     |---|---|---|
     | `GET /orders/:id` | 141–152 / 154–172 ms | 119–212 / 190–267 ms |
     | `GET /orders` (50 orders each) | 253–345 / 293–396 ms | 222–274 / 383–422 ms |

     All 200 on both. The machine is shared, so take these as "the same order of magnitude".
   - **The pool:** a read now holds one connection for its whole snapshot. Under a starved pool it behaves exactly like `main` (N1 below).
   - **`page`** does read the list and every relation in one snapshot, but no test pins it (S1).
3. **The read-back inside the transition.**
   - It adds the view's few SELECTs while the order row is locked, a few milliseconds.
   - The deadlock against cleanup that I had seen only on paper is real, and it existed before this PR. Owner cancel ∥ cleanup, 50 rounds each:
     - this head: cleanup failed with `P2034` 3 times, and the cancel never answered 500;
     - `main`: `P2034` once, plus the cancel answered 500 four times (N1's read race).
   - The victim was always the cleanup run, and the next run deleted the leftover sandbox.
   - It needs an owner or sandbox-admin token alive after cleanup's cutoff, which §6.5 rules out. Simulate and expiry write `actorId: null`, so they take no user lock.
4. **`P2028` from a starved pool.** See N1.
5. **The two newly limited routes.**
   - `writes` is right by §6.1: `PATCH /me` changes the profile, and `admin-session` issues a refresh token.
   - The web app calls only `GET /me` (`SessionCheck.tsx:24`), and calls `admin-session` once per "Open admin view" click (`client.ts:251`).
   - The matrix stays far below 60 writes per user and passed three times.
6. **The N8 exceptions.**
   - register and login: `signIn` (§6.1).
   - `POST /demo/sandboxes`: `sandboxCreate` (§6.1).
   - refresh and logout: cookie routes with no access token to count a user by; §6.1 gives them no limit.
   - `POST /bowls/quote`: writes nothing.
   - two test fixtures.

   Each reason holds, and none of these is a write that should carry `writes`.

## Mutation run

Each mutant changed one thing and ran `npx vitest run --project unit src/modules/payments src/modules/orders` and `--project int test/payments test/orders test/authz` (baseline 44 + 93 green), or the one file named. Then it was reverted. The load at each start was 0.9–3.8.

| # | Change | Result | Caught by |
|---|---|---|---|
| n01 | `find` reads outside the snapshot | killed | "reads one order from one snapshot …" |
| n02 | `page` reads the rows, then their payments in a second snapshot | **survived** | S1 |
| n03 | the read-back moved after the commit | killed | "counts a cancel that committed even when its order is deleted as it commits" |
| n04a | `P2028` mapped on reads only | killed | the 409 lock test |
| n04b | `P2028` mapped on transitions only | killed | the 503 read test |
| n04c | a read timeout answers 409, like a transition | killed | the 503 read test |
| n05 | the job counts an order before its cancel commits | killed | "goes on past a candidate whose update fails …" |
| n06 | the skip line also logs the message | killed | same test |
| n06b | the skip line logs the message of an `AppError` only | survived | N4 |
| n07 | N5's check lets `admin` send a card outcome | **survived** | S2 |
| n07b | N5's check lets `owner` send one | killed | "refuses: owner pays …" |
| n07c | N5's target check dropped | killed | "refuses: system pays into a cancel …" |
| n08 | the cancel route loses its limit and is added to the exception list | survived, **by design** | the list is the reviewed contract (N4) |
| n09 | my r5b: a new write route with no limit, plus its matrix row | killed | the new N8 test |
| n10 | the pool path: pool connect timeout 1 s → 5 s (starved calls then reach `P2028`) | survived | N1 |
| n11 | `P2034` (deadlock) also mapped to 409/503 | survived | N4 |
| n12 | read snapshots in READ COMMITTED | killed | the 409 race test and the read-race tests |
| q02, q03 | #44's pre-read in one READ COMMITTED transaction / in two transactions | 2 killed | "answers 409 ORDER_CONFLICT, not 500, when another transition commits between reading the order and its payment" |
| q10 | `@RateLimit('writes')` removed from simulate | killed | the new N8 test |
| k16 | #38's k16: the event written with `this.prisma` | killed | the COMMIT-failure test |
| k03a–d | #38's k03: the request hash ignores `address` / `expectedTotalVnd` / `note` / `paymentMethod` | 4 killed | the per-field 422 tests |

## Blockers

None.

## Should fix

**S1. The owner's list is not pinned to one snapshot.** `orders.service.ts:185-195` is correct today. But n02, which reads `page`'s rows and their payments in two snapshots, passes all 44 unit and 93 integration tests.
- **Why the list test misses it:** it locks `payments` itself (`orders.transitions.int.test.ts:308`). The split read's second snapshot is then taken by the very statement that waits on that lock, before the delete commits, so it still sees the payment.
- **Fix:** add the list case with the lock on a table Prisma reads before the payment, such as `order_events`.
- **My variant shows it works:** the author's read-race test with `LOCK TABLE order_events IN ACCESS EXCLUSIVE MODE` passes on this head and fails under n02 (`expected 500 to be 200`). Keep the `payments` lock for the single-order case: under n01 only that lock fails.

**S2. N5's refusal is not pinned for the admin.**
- The unit table's refused rows name `system` and `owner` (`payment-step.test.ts:49-68`). n07, which lets `admin` send a card outcome, survives.
- The code refuses it today; my table above shows all 10 admin rows refused.
- Fix: add two `REFUSED` rows, `admin` with `CARD_PAID → PLACED` and `admin` with `CARD_DECLINED → CANCELLED`.

## Notes

**N1. A starved pool answers 500, not 409 or 503, so one Tradeoffs line does not hold.**
- **The setup:** the API's pool has 10 connections and `connectionTimeoutMillis: 1000` (`prisma.service.ts:13`). Prisma waits 2 s for a transaction (`maxWait`), so the pg pool gives up first.
- **What I saw:** I pinned all 10 connections with `LOCK TABLE payments` for 4 s and fired 27 calls. Every call that found no connection answered 500 `INTERNAL` after about 1.0 s, logged as `Error: timeout exceeded when trying to connect`:
  - 2 `GET /orders/:id` and 4 `GET /orders`;
  - 4 admin transitions and 3 `simulate`;
  - 3 plain product reads.

  Of the rest, 10 reads got a connection and answered 200 after the lock, and `readyz` answered 503. Nothing was written.
- `main`'s API code gives the same 500s at about 1.1 s, so this is not a regression. It only means the PR body's "`P2028` also comes from a pool … answers 409" never happens.
- **With a 2-connection pool** (a test-only `PrismaPg` with `max: 2`, both connections pinned by reads waiting on `LOCK TABLE payments`):

  | Connect timeout | Starved order reads | Starved transition, `simulate`, plain product read | Rows |
  |---|---|---|---|
  | 1 s, as in the API | 500 `INTERNAL` at about 1.04 s | 500 `INTERNAL` at about 1.04–1.07 s | unchanged |
  | 5 s, my clone only | 503 `UNAVAILABLE` at about 2.03 s, Prisma's `maxWait` (`P2028`) | 500 `INTERNAL` at about 5.03–5.05 s, the pg pool timeout | unchanged |

- **So no starved transition answers 409.** Its first database call is a plain read (the admin scope count, the payment lookup), and that waits in the pg pool, not in a Prisma transaction. In my 10-connection run with the 5 s timeout, those calls got a connection when the lock ended after 4 s and answered 200.
- **Is 503 right for a read?** Yes. It is an existing code meaning "try again", with the detail "The order is busy; try again.", and it is different from a transition's 409. The web app's `QueryClient` keeps TanStack's defaults (`routes.tsx:9`): a failed query is retried three times with backoff, and a mutation is not. So a PR 12 order read retries a 503 by itself, while a PR 12 or 14 transition must refetch on 409 and offer a retry on 503.
- Whether to give the pool timeout its own code is a later decision. Nothing pins this path (n10).

**N2. The 5-second limit does not bound the answer time.**
- In P1 the 409 came at 7.5 s and in P2 at 8.0 s: when the lock freed or the statement ended, not at 5 s. A transition stuck behind cleanup's long transaction waits as long as `main` did; only the code changed, from 500 to 409.
- The expiry job now logs such a timeout as `code=ORDER_CONFLICT error=AppError` (P3), the same as a lost race.

**N3. Deadlock against cleanup.** See item 3 above. It predates this PR, the API cannot reach it with a live token, and the next cleanup run repairs it. A later cleanup change could take the order rows before the users.

**N4. The smaller survivors.**
- **n06b:** an `AppError`'s message could enter the skip line unnoticed. Those messages are fixed strings, not user data.
- **n08:** an exception added to the list is visible in review, which is the design.
- **n11:** nothing pins that a deadlock (`P2034`) stays a 500.
- None of these is a rule the brief names.

**N5. One transition can answer 503 or 409 on a timeout, as CodeRabbit noted** (`orders.service.ts:107`). The pre-read maps `P2028` to 503 and the write maps it to 409. The pre-read reaches `P2028` only behind a table lock held more than 5 s, or behind a `maxWait` that the 1 s pool timeout makes unreachable. Both answers say "try again", so no client goes wrong; PR 11–14 should handle both.

## Not verified

- The deadlock in N3 was forced, with a sandbox's expiry moved back under a live token. I did not try to reach it through real token timing, which §6.5 rules out.
- The latency figures come from a two-core machine shared with two other agents. They compare the two versions under the same conditions, but they are not a benchmark.
- I read CI's jobs other than the green list only as ticks.

Logs (every command, its output and exit code; each mutant with its diff; the probes and the scripts to replay them; ports and database names masked):
- review: https://github.com/KaneNguyen03/poke-life/tree/d456cf34a2f48c2eab0d241a4b02cd72e8e2d90f/pr/46/3911b5e/review-20261204T061248Z
- live scenario: https://github.com/KaneNguyen03/poke-life/tree/1a1fa51604da28e88c87b70ebb26d911a990c1ed/pr/46/3911b5e/live-20261204T052026Z

Verdict: pass with conditions

