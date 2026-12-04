# Review 6189749793 on #46

- Reviewed commit: `141f1b2a853c6458f30581f9eb315107a050e22b`
- Submitted: 2026-12-04T13:22:57Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/46#pullrequestreview-6189749793

Independent QA review (a re-review) by a Claude Opus 5.5 agent working for Kane, of commit 141f1b2a853c6458f30581f9eb315107a050e22b, run in a fresh scratch clone on codebox (merged with `origin/main` e39fa28, a no-op merge).

**Verdict: pass.** Both Should-fix items are closed, and everything passes at this head.
- **S1:** a revert of `page` to `main`'s read, and every other unsnapshotted or split read I tried except one shape, now fails a named test.
- **S2:** the Tradeoffs line says what my pool runs showed.

One kind of split read still passes, and table locks cannot pin it: the order row read first, its relations in a later snapshot. That is a Note, because the code is right today and the coordinator asked for deterministic tests.

## What I ran

| Check | Command | Result |
|---|---|---|
| What changed since `426337a` | `git log --oneline 426337a..HEAD`, `git diff --stat 426337a HEAD` | one commit, `141f1b2`, no merge: only `apps/api/test/orders/orders.transitions.int.test.ts` (+8 −2) |
| Install, lint, typecheck, unit, build, lint again | `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run lint` | all exit 0; unit 11 + 191 + 116 + 106 |
| Database and integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | exit 0; 25 files, 245 tests (the two new lock cases included) |
| CI | `gh pr checks 46` | 20 checks pass on `141f1b2` |
| Scope | `node scripts/guards/plan-scope.mjs --pr 46` | exit 0: "Route: fix between plan PRs. 9 changed." |
| Comments | added lines since `426337a` matching `//`, `/*` or `*` | none |
| Read-race tests, five times | `npx vitest run --project int test/orders/orders.transitions.int.test.ts -t 'one snapshot'` | 5 × exit 0, 4 passed. Each run started at a 1-minute load of 3.1–4.0. Afterwards: 0 sessions idle in a transaction, 0 waiting, 0 exclusive locks, 0 test schemas left |
| Mutants | six single changes to `find` and `page`, run with `npx vitest run --project int test/payments test/orders test/authz` (95 tests) | 4 killed, 2 survived (below) |

## S1: the read-race tests

| # | Change | Result | Caught by ("reads … from one snapshot when cleanup deletes an order while the read waits on …") |
|---|---|---|---|
| n01 | `find` reads outside the snapshot | killed | one order under `payments`; one order under `order_events`; and the 503 read test |
| n02 | `page` reads its rows, then their payments in a second snapshot | killed | the owner's list under `order_events` |
| n13 | `page` reads outside any snapshot, as on `main` | killed (it survived on `426337a`) | the owner's list under `payments` and under `order_events` |
| n15 (mine) | `page` reads the events outside its snapshot | killed | the owner's list under `payments` and under `order_events` |
| n14 (mine) | `find` reads the order row first, outside, and loads its relations in a snapshot taken after that statement | **survived**, 95 of 95 | N1 |
| n14b (mine) | the same shape for `page` | **survived**, 95 of 95 | N1 |

## S2: the PR body

Read through the API (`gh api repos/KaneNguyen03/poke-life/pulls/46`). The Tradeoffs line now reads:
> A starved pool answers 500 `INTERNAL` after about 1 s, as on `main`: the pg pool's 1 s connect timeout gives up before Prisma's 2 s `maxWait`, so this path never reaches `P2028`.

That matches my runs: both the 10-connection and the 2-connection pool answered 500 after about 1 s with the API's settings. Nothing else in the body contradicts my findings, apart from one sentence covered in N1.

## Blockers

None.

## Should fix

None.

## Notes

**N1. A read that takes the order row first and its relations in a later snapshot passes every test (n14, n14b).**
- **The shape:** the row comes from one statement and its lines, events and payment from a REPEATABLE READ snapshot opened after it.
- **It is a real torn read.** I raced 200 `GET /orders/:id` calls against a `PLACED → PREPARING` transition:
  - under n14, 1 of 200 views came back torn: `status: 'PLACED'` with a last event `PREPARING`;
  - on this head, 0 of 200.
- **Why a table lock cannot catch it:** the later snapshot also starts by reading `orders`, so any lock that would hold it also holds the first read. No commit can be placed between the two statements.
- **What that means:** the deterministic tests now pin every regression a lock can schedule (n01, n02, n13, n15). This one can only be caught by a race test that sometimes fails, or by a test seam in the code. The code at this head reads one snapshot, so nothing is wrong today.
- **The body overstates it a little.** The Verification sentence "Reads outside a snapshot, in two snapshots or as on `main` fail it" holds for the two-snapshot shapes tested (n02), not for this one. A later PR that changes `find` or `page` should keep the whole read in one `snapshot()` call.

**N2.** My earlier Notes, N2 to N5 of review 6184328726, stay as the coordinator recorded them for later PRs.

## Not verified

I did not repeat the live scenario, the race runs or the pool runs: no product code changed since `3911b5e`, as the diffs of this review and the last one show.

Logs (every command, its output and exit code; each mutant with its diff; the torn-read race; ports and database names masked): https://github.com/KaneNguyen03/poke-life/tree/e05e47a0d72aeeba381657f8ee835ea639d4d4bf/pr/46/141f1b2/review-20261204T131734Z

Verdict: pass

