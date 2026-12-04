# Review 6187385988 on #46

- Reviewed commit: `426337a97ab7bcc0684f4fa15d5781c680180d3d`
- Submitted: 2026-12-04T10:30:45Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/46#pullrequestreview-6187385988

Independent QA review (a re-review) by a Claude Opus 5.5 agent working for Kane, of commit 426337a97ab7bcc0684f4fa15d5781c680180d3d, run in a fresh scratch clone on codebox (merged with `origin/main` e39fa28, a no-op merge).

**Verdict: pass with conditions.** Both of my Should-fix items are closed: n02 and n07 now each fail a named test. Everything passes at this head, and no product code changed. Two conditions remain:
- moving the list case from the `payments` lock to `order_events` let a revert of `page` to `main`'s read pass every test (my new mutant n13);
- the PR body's Tradeoffs correction did not land.

## What I ran

| Check | Command | Result |
|---|---|---|
| What changed since `3911b5e` | `git diff --name-only 3911b5e 426337a`, compared with `git diff --name-only d80528b e39fa28` | 23 files. 21 came from the merge of `main` (20 under `apps/web`, plus `package-lock.json`), each identical to `e39fa28`. The other 2 are `payment-step.test.ts` (+2) and `orders.transitions.int.test.ts` (+6 −6). No product file changed |
| The PR's own diff | `git diff --stat origin/main...HEAD` | still the same 9 files |
| Install, lint, typecheck, unit, build, lint again | `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run lint` | all exit 0; unit 11 + 191 + 116 + 106 |
| Database and integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | exit 0; 25 files, 243 tests |
| CI | `gh pr checks 46` | 20 checks pass on `426337a` |
| Scope | `node scripts/guards/plan-scope.mjs --pr 46` | exit 0: "Route: fix between plan PRs. 9 changed." |
| Comments | added lines since `3911b5e` matching `//`, `/*` or `*` | none |
| The transitions file, five times | `npx vitest run --project int test/orders/orders.transitions.int.test.ts` | 5 × exit 0, 13 passed, 16–20 s |
| Leftovers after each run | `pg_stat_activity` and `pg_locks` in my database | 0 sessions idle in a transaction, 0 waiting, 0 exclusive locks, 0 test schemas left |
| Mutants | n01, n02, n07 again, plus a new n13 | below |

The 1-minute load at each step's start was 3.4–4.0. Other agents kept the machine near 4 the whole time, so "low load" here means at or below 4.

## The earlier findings

| # | Change | At `3911b5e` | At `426337a` | Caught by |
|---|---|---|---|---|
| n02 | `page` reads its rows, then their payments in a second snapshot | survived (S1) | **killed** | "reads the owner’s list from one snapshot when cleanup deletes an order while the read waits on order_events, then answers 404 for it" |
| n07 | N5's check lets `admin` send a card outcome | survived (S2) | **killed** | "refuses: admin pays, AWAITING_PAYMENT → PLACED …" and "refuses: admin declines, AWAITING_PAYMENT → CANCELLED …" |
| n01 | `find` reads outside the snapshot | killed | killed | "reads one order from one snapshot … waits on payments …" (the `payments` lock), and the 503 test. The `order_events` list case does not catch it |
| n13 (new) | `page` reads outside any snapshot, as on `main` | killed (by the list case under the `payments` lock) | **survived**: 93 of 93 int tests pass | S1 below |

## Blockers

None.

## Should fix

**S1. A revert of `page` to `main`'s read now passes every test** (n13).
- **What changed:** the list case used to run under the `payments` lock, and that killed this exact revert (it was the author's own mutant "`page` without the snapshot" on `4a6cd39`). Commit `6bf7be9` moved the list case to `order_events` (`orders.transitions.int.test.ts:302`).
- **Why that stops catching it:** Prisma reads the payment before the events. So a list read outside any snapshot gets its payment before it waits, then finds the events already deleted. It returns `status: 'PLACED'` and `paymentStatus: 'PENDING'` with `events: []`, and the test checks only the first two fields.
- **Fix, either way.** I tried both in my clone, running only the read-race tests (`-t 'one snapshot'`):
  - **A.** Keep the list case under both locks, adding a third row `['the owner’s list', 'payments', …]`. On head: 3 passed. Under n13 and under n02: 1 failed each.
  - **B.** Keep the two rows and add `events: [{ from: null, to: 'PLACED' }]` to the `toMatchObject` at `:315`. On head: 2 passed. Under n13 and under n02: 1 failed each.

**S2. The Tradeoffs correction (my N1) is not in the PR body.**
- The reply says it is fixed. But `gh api repos/KaneNguyen03/poke-life/pulls/46` still reads: "`P2028` also comes from a pool that cannot hand out a connection within 2 s. That answers 409 `ORDER_CONFLICT` too; "try again" fits both."
- The body's edit history has an edit at 07:19:25 UTC, and that version and all five earlier ones carry the same sentence. So the update did not land; on this repository `gh pr edit` can fail without saying so.
- **Fix:** replace the line, for example via `gh api -X PATCH repos/KaneNguyen03/poke-life/pulls/46 -F body=@<file>`, with what my runs showed:
  > A starved pool answers 500 `INTERNAL` after about 1 s, as on `main`: the pg pool's 1 s connect timeout gives up before Prisma's 2 s `maxWait`, so this path never reaches `P2028`.
- It matters because PRs 11–14 will read this body to learn which codes order calls can answer.

## Notes

- **The merge of `main`** brought only PR 10's web files and the lockfile. None of the nine files of this PR changed through it.
- **The new tests are honest.** The list case waits for the lock wait itself (`waitingOn` on `pg_stat_activity`), so it does not depend on timing. The `holding` helper closes its connection in `finally`, so the lock never outlives the test, and the file's later tests passed in all five runs.
- **The earlier notes** N2 to N5 of my last review stay as the coordinator recorded them for later PRs.

## Not verified

- I did not repeat the live scenario, the race runs or the pool runs: no product code changed since `3911b5e`, as the diff above shows.
- The five runs had to be at a load of 3.7–4.0, not lower: other agents kept the machine busy.

Logs (every command, its output and exit code; each mutant with its diff; the two fix checks; ports and database names masked): https://github.com/KaneNguyen03/poke-life/tree/9e92deb7b2f455363c6bab224a4b21e55e5ddcb6/pr/46/426337a/review-20261204T101926Z

Verdict: pass with conditions

