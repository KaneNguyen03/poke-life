## Comment 7404541736 at 2026-12-04T07:19:37Z

https://github.com/KaneNguyen03/poke-life/pull/46#issuecomment-7404541736

### QA fixes for review 6184328726

| Finding | Status | Commit |
| ------- | ------ | ------ |
| S1 owner's list not pinned to one snapshot | fixed | `6bf7be9` |
| S2 N5's refusal not pinned for the admin | fixed | `2d510df` |
| N1 the starved-pool Tradeoffs line | fixed (PR body only, no code) | n/a |
| N2 to N5 | left (Note): the coordinator recorded them for later PRs | n/a |

The new head is `426337a`. At the coordinator's request it merges `origin/main` `e39fa28` (PR 10, web files and the lockfile only). The PR still changes the same 9 files. Logs: https://github.com/KaneNguyen03/poke-life/tree/e9acf81ab12abc032000613d8c428b9fdec1d531/pr/46/426337a/fix-20261204T071754Z

**S1.**
- I reproduced n02 on `3911b5e`. `page` read its rows in one snapshot and their payments in a second one. `npx vitest run --project int test/payments test/orders test/authz` gave 93 passed, exit 0.
- Fix: the read-race test now takes its lock table per case. The single order keeps the `payments` lock, which is the one that kills n01. The owner's list waits on `order_events`, which Prisma reads before the payment.
- n02 against the new test (`… -t 'one snapshot'`): exit 1. "reads the owner’s list from one snapshot when cleanup deletes an order while the read waits on order_events, then answers 404 for it" failed with `expected 500 to be 200`.
- On the fix, the transitions file passes 13 tests, exit 0.

**S2.**
- I reproduced n07 on `3911b5e`, letting `admin` send a card outcome. `npx vitest run --project unit src/modules/payments src/modules/orders` gave 44 passed, exit 0.
- Fix: two `REFUSED` rows, `admin` with `CARD_PAID → PLACED` and `admin` with `CARD_DECLINED → CANCELLED`.
- n07 against them: exit 1. Both rows fail with `expected [Function] to throw an error`.
- On the fix, `payment-step.test.ts` passes 30 tests, exit 0.

**N1.** You are right. A starved pool answers 500 `INTERNAL` after about 1 s, as on `main`, because the pg pool's 1 s connect timeout gives up before Prisma's 2 s wait. The Tradeoffs line now says exactly that. I changed no code.

**Clean clone of `426337a`.** `npm ci`, lint, typecheck, `npm test` (11, 191, 116 and 106), build, lint, `db:reset` and `test:int -w @poke-life/api` (25 files, 243 tests) all exit 0.


