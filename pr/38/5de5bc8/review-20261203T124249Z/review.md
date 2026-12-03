# Review 6170025475 on #38

- Reviewed commit: `5de5bc831366c05e60705c040ce1b673596fc6f6`
- Submitted: 2026-12-03T12:42:49Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/38#pullrequestreview-6170025475

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 5de5bc831366c05e60705c040ce1b673596fc6f6, run in a fresh clone on codebox (`scripts/qa/scratch.sh`), with its own Postgres (`poke-life-clone-1b80e8`).

This is a re-review after [my review of `3d08225`](https://github.com/KaneNguyen03/poke-life/pull/38#pullrequestreview-6166329770) and [the author's answer](https://github.com/KaneNguyen03/poke-life/pull/38#issuecomment-7376536286). `5de5bc8` is GitHub's merge of `main` `5503afd` (PR 9b) into `df50af9`. The head did not move while I worked.

**Verdict: pass.** S1, S2 and S3 are fixed with honest tests, and N5 is pinned as well. Each mutant that survived my last review now fails a named test, and so do the S3 cleanup breaks I added. The product code is byte-identical to what I reviewed at `3d08225`. The full suite passes twice at low load, the live scenario passes again on this head, and no added line is a comment outside the keep list.

## Product code unchanged since `3d08225`

| Check | Command | Result |
|---|---|---|
| The PR's non-test diff now and then | `diff <(git diff 5503afd 5de5bc8 -- . ':(exclude)*.test.ts' ':(exclude)apps/api/test/**') <(git diff 8d4f069 3d08225 -- <same>)` | **identical**, byte for byte, including index lines |
| Files changed since `3d08225` that `main` did not change | `comm -23 <(git diff --name-only 3d08225 5de5bc8) <(git diff --name-only 8d4f069 5503afd)` | only the five test files: `order-pricing.test.ts`, `orders-client.ts`, `orders.idempotency`, `orders.transitions`, `sandbox.scope` |
| `main`'s files among the PR's 32 | `comm -12` of the two name lists | none. Under `apps/api` and `packages`, `main` changed only `packages/contracts/src/auth.test.ts` |
| Merge result | `git merge-tree --write-tree origin/main 5de5bc8` | `c8fe2de`, equal to the head's tree |

## What I ran

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Lint, typecheck | `npm run lint`, `npm run typecheck` | exit 0, exit 0 |
| Unit | `npm test` | exit 0 (11 + 191 + 80 + 60 tests; the API's 80 includes the new N5 test) |
| Build, then lint again | `npm run build && npm run lint` | exit 0, exit 0 |
| Database | `npm run db:reset` | exit 0 |
| Integration, run 1 | `npm run test:int`, starting at a 1-minute load of 3.06 | exit 0, 22 files, **206** tests |
| Integration, run 2 | same, starting at 2.05 | exit 0, 22 files, 206 tests |
| Orders files, verbose, twice | `npx vitest run --project int test/orders --reporter=verbose`, starting at 1.43 and 2.20 | 55/55 both times, including "five concurrent PLACED → PREPARING", "two concurrent requests with one key", the COMMIT test, the 7 hash cases and the new cleanup spec |
| Leftovers after the suite | `information_schema.schemata`, `pg_trigger` (non-internal), `pg_proc` like `refuse_%` | 0 test schemas, 0 user triggers, 0 `refuse_*` functions |
| CI on the head | `gh pr checks 38` | 19 pass. CodeRabbit is "skipping", which is normal for a GitHub merge commit and is not a required check. The `api` job ran on `5de5bc8` and its log shows 22 files and 206 tests passed |
| Scope | `node scripts/guards/plan-scope.mjs --pr 38` | Route plan PR 7; 32 files, 10 outside, all explained |
| Exists-only guard | `node scripts/guards/no-exists-only-tests.mjs` | 54 checked, 0 refused |
| Secrets | `gitleaks git . -c .gitleaks.toml --log-opts=5503afd..5de5bc8` | no leaks; no `gitleaks:allow`; no JWT-shaped literal |
| Comments | added `//`, `/*`, `*`, `#` lines (awk over `git diff -U0`) | none added in the five changed files. Over the whole PR there are the same 22 lines as before, all `/** */` doc comments on exported API (`orders.service.ts` 10, `contracts/orders.ts` 11, `contracts/errors.ts` 1) |
| Live scenario (plan PR 7) | `npm run db:reset`, the API from `npm run dev -w @poke-life/api`, a fresh sandbox and its admin session, then curl | **pass**: cash order with the plan bowl (rice 1, salmon 2, edamame 1, shoyu 1) and gyoza gives `201` `PLACED`, `totalKcal` 915 = 705 + 210; then `PREPARING` 200; then `DELIVERED` 409 `ORDER_INVALID_TRANSITION` |

## The new tests, read against the findings

- **S1** (`orders.idempotency.int.test.ts`, the new `it.each`). With the same key, changing only `contactName`, `phone`, `address`, `note`, removing `note`, changing `expectedTotalVnd` or changing `paymentMethod` each gets `422 IDEMPOTENCY_KEY_REUSED`. In each case the unchanged body, sent with its keys reversed, then replays 200 with the same id, and there is 1 row. The expected values are literals.
- **S2** (`orders.transitions.int.test.ts`, "keeps neither the status change nor its event when the transition fails at COMMIT").
  - It fails at COMMIT, not earlier: the trigger is a `CONSTRAINT TRIGGER … AFTER UPDATE ON orders DEFERRABLE INITIALLY DEFERRED`, so it fires only at COMMIT, after the update and the event insert.
  - The two breaks below show the deferral is what makes it work. With the event written outside the transaction (k16), it fails. With the same k16 but the test's trigger changed to `NOT DEFERRABLE` (k16c), the error comes at the `UPDATE`, before the event insert, and all 133 tests pass.
  - It checks both rows: the order is `PLACED`, version 0, and the events are exactly `[{ from: null, to: 'PLACED' }]`. k16 fails the event assertion. k16b, the update outside the transaction, is not caught by this test: the deferred trigger also fails the update's own autocommit. The five-way race test catches k16b.
  - It cleans up: the trigger is limited to that order (`WHEN (NEW.id = …)`), `finally` drops the trigger and the function, and the test then shows that the same transition succeeds (200).
- **S3** (`sandbox.scope.int.test.ts`, "removes every row a demo visitor wrote through the order routes, custom bowl included, and leaves another sandbox and the seed sandbox alone").
  - Every row is written through the routes: two demo sandboxes from `POST /demo/sandboxes`, each with an admin session; custom bowl + soup orders; an admin move and an owner cancel; and a seed guest's custom-bowl order.
  - Before cleanup it pins literal footprints: the visitor has users 2, orders 2, lines 3, ingredient lines 4, events 4, payments 2. The neighbour has 2/1/2/4/2/1, and the seed has 1/1/2/4/1/1.
  - After cleanup the visitor's footprint is all 0, and so are its children, counted by order ids and line ids captured before the cleanup. The neighbour sandbox's footprint and the seed sandbox's footprint are each asserted equal to their "before".
- **N5** (`order-pricing.test.ts`). A total of 2,147,483,647 is accepted and one more is refused.

## Mutants, re-run (`cd apps/api && npx vitest run src/modules/orders src/modules/http src/openapi test/orders test/authz test/demo`: 19 files, 133 tests, green at baseline; one change at a time, then reverted; I waited for a 1-minute load ≤ 4 before each)

| # | Change | At `3d08225` | Now | Caught by |
|---|---|---|---|---|
| k02 | `version` dropped from the `updateMany` where | survived, equivalent | survived, **equivalent** | `status` stays in the where and §5.4 has no cycle, so a lost race still updates 0 rows |
| k03a | request hash ignores `address` | survived | **killed** | "… only address changed with 422 …" |
| k03b | request hash ignores `expectedTotalVnd` | survived | **killed** | "… only expectedTotalVnd changed …" |
| k03c | request hash ignores `note` | survived | **killed** | "… only note changed …" and "… only note, removed changed …" |
| k03d | request hash ignores `paymentMethod` | survived | **killed** | "… only paymentMethod changed …" |
| k03e | request hash ignores `contactName` (new) | n/a | **killed** | "… only contactName changed …" |
| k03f | request hash ignores `phone` (new) | n/a | **killed** | "… only phone changed …" |
| k13 | int4 bound `>` → `>=` | survived | **killed** | "accepts a total of exactly 2,147,483,647 VND and refuses 1 VND more" |
| k13b | int4 bound `>` → `> INT4_MAX + 1` (new) | n/a | **killed** | same |
| k16 | transition event written with `this.prisma` instead of `tx` | survived | **killed** | "keeps neither the status change nor its event when the transition fails at COMMIT" |
| k16b | transition update written with `this.prisma` instead of `tx` (new) | n/a | **killed** | "lets one of five concurrent PLACED → PREPARING win" |
| k16c | k16 plus the S2 test's trigger changed to `NOT DEFERRABLE` (a check on the test, not the code) | n/a | survived, **as it should** | the deferral is what makes the test catch a failure at COMMIT |
| k22 | reason not trimmed in `applyEvent` | survived, equivalent | survived, **equivalent** | the contract's `text()` already trims, and k23, the contract-side trim, was killed last time |
| c1 | cleanup deletes every non-seed sandbox, expired or not | n/a | **killed** | the new S3 spec, and PR 5's cleanup spec |
| c2 | cleanup deletes every sandbox, seed included | n/a | **killed** | the new S3 spec, and two PR 5 specs, including the seed one |
| c3 | an order filed with `sandboxId: null` | killed | **killed** | the new S3 spec, and "files an order under the user row's sandbox" |
| c4 | a sandbox order filed under the seed sandbox | n/a | **killed** | the new S3 spec, and "files an order under the user row's sandbox" |

Every per-mutant log, with its diff, the load at its start, its exit code and its output, is in the logs below.

## Blockers

None.

## Should fix

None. S1, S2 and S3 from the last review are fixed (above).

## Notes

- **N1.** My first review's Notes N1–N4, N6 and N7 still stand, unchanged, and the author left them as recommended. N1 is the catalog read before the transaction. N2 is the same-key race during a price change; PR 11 should confirm `CART_STALE` under the same `Idempotency-Key`. N3 is archived versus unavailable, N4 is `by: owner` for an admin's own order, N6 covers departures 2–8 and 10, and N7 is that payments stay `PENDING` until PR 8. N5 is now pinned.
- **N2.** The S2 test fails a transition at COMMIT, so it catches a write that leaves the transaction (k16). It does not catch an update that leaves the transaction (k16b), because the deferred trigger fires on that autocommit too. The five-way race test catches k16b, so nothing is unpinned. When PR 8 adds the payment change to `applyEvent`, the same COMMIT test is the place to assert that the payment row did not change.

## Not verified

- I did not re-run my first review's 22 killed mutants; the product code they target is byte-identical and the tests that killed them are unchanged or extended.
- Everything listed under "Not verified" in my first review still applies: the `writes` rate limit was not driven to 429, and PR 11's handling of `CART_STALE` and `UNKNOWN_*` cannot be checked yet.

Logs (every step, both suite runs, each mutant with its diff and output, the live transcript, my scripts): https://github.com/KaneNguyen03/poke-life/tree/ffb70f92cbbef30aa9328cc0c52d2d665b3c1672/pr/38/5de5bc8/review-20261203T124120Z

Verdict: pass

