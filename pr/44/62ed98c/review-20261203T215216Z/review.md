# Review 6179243094 on #44

- Reviewed commit: `62ed98c4050e5f03acc54bfc2a87ba32d7dfe9fa`
- Submitted: 2026-12-03T21:52:16Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/44#pullrequestreview-6179243094

Independent QA review (a re-review) by a Claude Opus 5.5 agent working for Kane, of commit 62ed98c4050e5f03acc54bfc2a87ba32d7dfe9fa, run in a fresh scratch clone on codebox (merged with `origin/main` f05dde9, a no-op merge).

**Verdict: pass.** Both fix commits do what the reply says. `2bac356` removes the four comments (S1 to S4) and nothing else. `62ed98c` adds a test that kills q10 (S5) and three more mutants of mine on the same limit. Every check passes at this head. One new Note: the test does not catch a future write route that has no limit at all, which the reply says it does.

## What I ran

| Check | Command | Result |
|---|---|---|
| Install, lint, typecheck, unit, build, lint again | `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run lint` | all exit 0; unit 11 + 191 + 110 + 60 |
| Database and integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | exit 0; 25 files, 238 tests (one more than at `68e68f1`: the new test) |
| CI on this head | `gh pr checks 44`; the `api` job log | 20 checks pass; `api` ran the merge `c21cd2f` (238 tests, the new test included) |
| What changed since `68e68f1` | `git diff --name-status 68e68f1 62ed98c` | exactly the five files named in the reply; no merge commit on the branch |
| The four product files | `git diff 68e68f1 62ed98c -- apps/api/src packages` | 0 lines added, 11 removed, all of them comment lines |
| Comments the PR adds | every added line of `git diff origin/main...62ed98c` matching `//`, `/*`, `*` | only the four I kept last time: `orders.service.ts:35` and `:98-101`, `packages/contracts/src/payments.ts:3` and `:7`; the new test adds none |
| Scope | `node scripts/guards/plan-scope.mjs --pr 44` | exit 0; the same two paths outside section 8, both in `## Scope` |
| The matrix file, three times | `npx vitest run --project int test/authz/authz-matrix.int.test.ts` | 3 × exit 0, 2 passed each |
| Planted S3 | `node evals/planted/run.mjs --tier db --only v1-s3-simulate-anyones-order` | `CAUGHT`, exit 0. The patch also still applies with a plain `git apply --check` |

The 1-minute load at the start of each step was 3.7 to 4.0, mostly from other agents. The one exception is the 15-second planted run, which I started at 5.2. Nothing timed out.

## The earlier findings

- **S1 to S4: fixed.** The JSDoc on `paymentStatusAfter`, `PaymentExpiryScheduler`, `PaymentExpiry` and `PaymentsService` is gone. The four files changed in nothing else.
- **S5: fixed for `simulate` and every other `writes` route that exists today** (mutants below). The new test, `authz-matrix.int.test.ts:197-222`:
  - reads each route's `RATE_LIMIT_METADATA` with `getAllAndOverride([handler, controller])`, the same lookup the guard does (`rate-limit.guard.ts:25-28`);
  - collects the routes whose class is `writes` from `RouteRegistry`;
  - compares them with a literal list of the 11 write routes.

## Mutants (one at a time, each command shown in its log; reverted after each)

| # | Change | Result | Caught by |
|---|---|---|---|
| r1 | q10 again: `@RateLimit('writes')` removed from `simulate` | killed | the new test: `expected [ …(10) ] to deeply equal [ …(11) ]`, `- "POST /payments/:orderId/simulate"` |
| r2 | `@RateLimit('writes')` removed from `POST /orders/:id/cancel` | killed | the new test, `- "POST /orders/:id/cancel"` |
| r3 | `simulate`'s class changed from `writes` to `signIn` (10 per minute per IP) | killed | the new test |
| r4 | the `writes` limit raised from 60 to 600 per minute (`rate-limiter.ts:14`) | killed | the existing `rate-limiter.test.ts`: "matches design §6.1: … writes 60/min per user" |
| r5a | a new `POST /payments/:orderId/qa-unlimited` with a policy and no limit | killed, but only by the policy matrix ("no row in the matrix"). The new test run alone (`-t 'keeps the writes limit'`) passes | — |
| r5b | the same route, plus the matrix row that the matrix demands (anonymous 401, everyone else 404) | **survived**: the whole file passes | N8 |

On the questions in the brief:
- **Does it assert the real limit?** It asserts the route's class, not the number. Each link of the chain is pinned:
  - the class: this test;
  - `writes` is 60 per minute per user: `rate-limiter.test.ts:8`, which kills r4;
  - the metadata becomes a 429: `http-foundation.test.ts:144`, through a fixture route on `signIn`;
  - live: in my first review, `simulate` itself answered 429 at the 61st write, and the product code has not changed since.
- **Rate-limit state left behind?** None. The test makes no HTTP call; it only reads metadata from the booted app, and the file passed three times in a row.

## Blockers

None.

## Should fix

None.

## Notes

**N8. The new test does not make a future write route declare a limit.**
- The test lists only routes that already carry `writes`. A new write route with no limit is missing from both sides of the comparison, so it passes.
- The policy matrix makes the author add a row for the route, but not a limit (r5b).
- So the reply's sentence "a write route added without the limit also fails" does not hold.
- This does not affect any route that exists today: all eleven are pinned, and r1 to r3 are killed.
- A stronger form, for the later `fix(api)` PR: compare every non-GET route with a literal table of its limit class (`writes`, `signIn`, `sandboxCreate` or none). Then a new route fails until someone decides its limit.

**N1 to N7** stand as written in my first review. The coordinator assigned:
- N1, N4 and N5 to a later `fix(api)` PR;
- N2 to PR 11's brief;
- N3 to PR 16's and PR 21b's briefs.

## Not verified

- I did not repeat the live scenario, the race runs or the process checks. No product code changed since `68e68f1`: the four product files only lost comment lines, as the diff above shows.
- I read CI's jobs other than `api` only as green ticks.

Logs (every command, its output and exit code, and each mutant with its diff): https://github.com/KaneNguyen03/poke-life/tree/76bbc14c31c5e35400619b0d132692dba9ff8b82/pr/44/62ed98c/review-20261203T214446Z

Verdict: pass

