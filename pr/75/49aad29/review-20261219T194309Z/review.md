# Review 6425956889 on #75

- Reviewed commit: `49aad29c13ccb33168624b70d8f62cb59b2cff36`
- Submitted: 2026-12-19T19:43:09Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/75#pullrequestreview-6425956889

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 49aad29c13ccb33168624b70d8f62cb59b2cff36, run in a fresh scratch clone (`scripts/qa/scratch.sh new`) on Kane's shared build machine.

**Verdict: pass.** S1 to S4 of my first review are fixed, and each fix to the code is pinned by a test that fails without it (my own mutants M4–M10 and four new ones are killed); my SQL agrees with the API on all six metrics for every range and every admin on the new seed; every plan check, the live scenario, the whole e2e suite and all 22 CI jobs pass at this head; and the merge of `main` brings only #74's files. The two new findings are Notes that no admin or customer would meet.

My first review was of `16e75e0` ([pass with conditions](https://github.com/KaneNguyen03/poke-life/pull/75#pullrequestreview-6425560435), S1 to S4). Since then the author made four commits (`fe1ea06` S1, `42f896f` and `fad7aa8` S2, S3 and N2, `f6bdbc0` N1) and merged `main` (`49aad29`, bringing #74).

## What I ran

A fresh clone of `49aad29` from `scripts/qa/scratch.sh new` (the head already contains `main` `bb8f1d0`, so the tree tested is the tree that would land). Node 26.13.1, npm 11.20.0, Playwright 1.65.1. Every build, test run, e2e run, planted run and mutant started at a 1-minute load of 6.00 or less (a gate script waited for it). Logs: [qa-logs, review-20261219T194231Z](https://github.com/KaneNguyen03/poke-life/tree/399cfb70215f98ec4550e0d9f2d0d8328b1eb836/pr/75/49aad29/review-20261219T194231Z).

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0, nothing new |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0: web 44 files / 537 tests, API 16 / 116, domain 4 / 191, contracts 2 / 11 |
| Build, then lint again | `npm run build && npm run lint` | exit 0, exit 0 |
| Integration | `npm run db:reset && npm run test:int -w @poke-life/api` | exit 0: 29 files, 279 tests |
| E2E, whole suite | `npm run db:reset && npm run test:e2e` | exit 0: 19 passed |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 90/90 |
| Module table | `node scripts/guards/module-table.mjs` | OK, 15 rows |
| Scope | `node scripts/guards/plan-scope.mjs --pr 75` | exit 0: plan PR 16, 24 changed, 9 outside, each named under `## Scope` |
| Title | `node scripts/guards/pr-title.mjs --pr 75` | `PR title ok: feat(admin): statistics` |
| Planted self-test (#74's copy) | `node evals/planted/run.test.mjs` | 30/30, the module-folder test among them |
| Planted case, with #74's index refresh | `node evals/planted/run.mjs --only p72-lint-module-edge-stats` | `CAUGHT p72-lint-module-edge-stats (lint, exit 1) 3:8 error Module "stats" may not import module "users" (design §6.6)`, exit 0 |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD" --redact` | 12 commits, no leaks; no `.env` tracked |
| CI on `49aad29` | `gh pr checks 75` and the job logs | all 22 pass, by name: `lint`, `typecheck`, `unit`, `build`, `api`, `e2e`, `migrate-diff`, `audit`, `planted-defects`, `planted-defects-db`, `planted-defects-v1`, `planted-runner-selftest`, `review-scorer-selftest`, `pr-title`, `plan-scope`, `secret-scan`, `harness-change`, `guards-selftest`, `docs-links`, `defect-register`, `agent-guard`, `qa-scripts`; CodeRabbit "skipping". `api`: 279 tests, the new isolation, year-0000 and seed-numbering tests among them; `planted-defects`: p72 CAUGHT, 58/58; `e2e`: 19 passed |

### S1 to S3, again with my own mutants and computations

| # | Wrong change (one at a time, file restored after each) | Command | Result |
| --- | --- | --- | --- |
| M1 | a CANCELLED order counted in revenue (revenue query only) (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | killed (`revenue counts only DELIVERED orders and matches a hand-computed total`) |
| M2 | day bucket in UTC (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | killed (`revenue counts only DELIVERED orders and matches a hand-computed total`) |
| M3 | range start bound in UTC (from = UTC midnight) (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | killed (`an order at 23:30 UTC falls on the next local day, and a range ends at local midnight`) |
| M4 | scopeFor dropped from averageOrderVnd only (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | killed (`sandbox 1’s admin sees none of sandbox 2’s order in any metric; both see the seed sandbox’s`) |
| M5 | scopeFor dropped from topProducts only (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | killed (`sandbox 1’s admin sees none of sandbox 2’s order in any metric; both see the seed sandbox’s`) |
| M6 | scopeFor dropped from topIngredients only (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | killed (`sandbox 1’s admin sees none of sandbox 2’s order in any metric; both see the seed sandbox’s`) |
| M7 | scopeFor dropped from averageBowlKcal only (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | killed (`sandbox 1’s admin sees none of sandbox 2’s order in any metric; both see the seed sandbox’s`) |
| M8 | top-5 products limit off by one (LIMIT 6) (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | killed (`revenue counts only DELIVERED orders and matches a hand-computed total`) |
| M9 | top-5 products limit off by one (LIMIT 4) (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | killed (`ranks the top 5 products and custom-bowl ingredients by quantity, and averages kcal per custom bowl …`) |
| M10 | custom bowl kcal from the order's total_kcal (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | killed (`sandbox 1’s admin sees none of sandbox 2’s order in any metric; both see the seed sandbox’s`) |
| M14 | range check widened to 367 days (`stats.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | killed (`takes up to 366 days and refuses a longer range, one that ends before it starts, or year 0000`) |
| M15 | planted case catches widened to any folder (`case.json`) | `node evals/planted/run.test.mjs` | killed (`FAIL #65 S1, #72 S1: every module folder of apps/api has a pr lint case that needs that folder’s …`) |
| M16 | repeatable-read isolation dropped (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | **survived** |
| M22 | ordersByStatus ignores the range end (counts after to) (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | killed (`counts every order of the range by status, and averages the DELIVERED ones`) |
| M11 | seed's dates fixed instead of relative to the run (`orders.ts`) | `npm run test:int -w @poke-life/api -- prisma/seed/orders.int.test.ts` | killed (`a seed run with the clock 40 days ahead still fills the last 30 days, and replaces the older run`) |
| M23 | S1 undone: seed days newest first again (`orders.ts`) | `npm run test:int -w @poke-life/api -- prisma/seed/orders.int.test.ts` | killed (`numbers its orders in the order they were placed, so the board shows the newest days first`) |
| M24 | S1 half undone: a day's order times left unsorted (`orders.ts`) | `npm run test:int -w @poke-life/api -- prisma/seed/orders.int.test.ts` | killed (`numbers its orders in the order they were placed, so the board shows the newest days first`) |
| M25 | N2 undone: year 0000 accepted again (`stats.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | killed (`takes up to 366 days and refuses a longer range, one that ends before it starts, or year 0000`) |
| M26 | custom-bowl kcal averaged per line, not per bowl (`stats.service.ts`) | `npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts` | killed (`ranks the top 5 products and custom-bowl ingredients by quantity, and averages kcal per custom bowl …`) |

18 killed, 1 survived. M4–M7 now die on `sandbox 1’s admin sees none of sandbox 2’s order in any metric…` (`stats.int.test.ts:147-164`), M8–M10 and M26 on `ranks the top 5 products and custom-bowl ingredients… averages kcal per custom bowl (not per order)` (`:177-194`); M8 also breaks every call through the contract's `.max(5)`. M23 and M24 (S1 undone two ways) die on the new `numbers its orders in the order they were placed…` (`prisma/seed/orders.int.test.ts:44-51`), and M25 (N2 undone) on the year-0000 case (`stats.int.test.ts:216`). M16 survives as in my first round (N5 there, unchanged).

**The seed, after `npm run db:reset`:** 373 orders (344 DELIVERED, 29 CANCELLED); #1 is 21 Oct 11:20 local, #373 is 19 Dec 19:10; ordered by `number`, no order is placed before the one numbered just below it (`0` out of order; `corr(number, created_at)` 0.9998). The 50 highest-numbered DELIVERED orders span 10 to 19 Dec.

**A fresh demo** (`06-fresh-demo.txt`): its own orders 0, its customer's history `[]`, its board's columns 0, 0, 0, 0, Delivered 50, Cancelled 29; the Delivered column opens on #373 (19 Dec) and ends at #320 (10 Dec).

**My SQL against the API on the new seed** (the same independent formulation as before: local day `created_at + 7 hours`, scope `sandbox_id IN (own, seed)`, ranking and rounding in Python, bowl kcal from `order_line_ingredients`): 108 comparisons, 108 equal (the six metrics × the default 30 days, 28 Nov–2 Dec with my four boundary orders at 16:59:59, 17:00 and 23:30 UTC, each of 30 Nov, 1 Dec and 2 Dec, and 26 Nov–4 Dec × the real admin, demo A's admin and demo B's admin).

### What the commits could have broken

**The live scenario (plan 16)**, from `npm run db:reset`, dev servers, two demos in two browser contexts:

| Condition | Expected | Actual | |
| --- | --- | --- | --- |
| Demo A, the dashboard's row for today | +150,000 ₫ after one 150,000 ₫ cash order is delivered | `Dec 20 0 ₫` → `Dec 20 150,000 ₫` | pass |
| Demo A, "Delivered" | +1 | 167 → 168 | pass |
| Demo A, the range's revenue | +150,000 ₫ | 42,210,000 ₫ → 42,360,000 ₫ | pass |
| Demo B, today and "Delivered" | unchanged | `Dec 20 0 ₫`, 167 → `Dec 20 0 ₫`, 167 | pass |

(The capture `live-A-board-after.png` was taken the moment "Mark delivered" answered 200, before the board's refetch, so it still shows #374 under "Out for delivery"; a fresh load of the board puts #374 under Delivered, `07-board-check.txt`.)

**Who sees what** (`GET /admin/stats`, last 30 days): real admin 200, demo A's admin 200, demo B's admin 200, demo A's customer 403 `FORBIDDEN`, signed out 401 `UNAUTHENTICATED`; sandbox B's delivered order moved B's and the real admin's figures and not A's.

**Ranges:** `from=0000-01-01&to=0000-01-02` now answers 400 `VALIDATION_FAILED` (N2 fixed); one day, 365 and 366 days, `0001-01-01`, `9999-12-31`, 12–14 June 1975 and two foreign DST dates answer 200 with the right number of days; 367 days (in the test), `from` after `to`, `2026-13-01`, `2026-02-30`, `garbage`, a missing `to`, an unknown key, a repeated `from` and a quote answer 400.

### S4: the saved log

- **The correction** ([comment of 19:02](https://github.com/KaneNguyen03/poke-life/pull/75#issuecomment-7872953892)) says plainly what was saved and where: the two `Datasource` lines of the first build log, by file and line, with the loopback address and the clone's port; that the live log's port was masked; that `qa-logs` keeps them. It does not repeat the value.
- **This round's logs** (`qa-logs` `1148d3c` build, 38 files; `daae39e` live, 7 files): no address with a port, no database URL, no machine path, no `/tmp` path, no private IP and no token. All three `Datasource` lines read `at "<host>:<port>"`. My scan is `s4-scan.txt` in my logs.
- **The masking step** exists and ran before each save: the author's script masks by pattern (the `Datasource` line, loopback and `localhost` with a port, port variables, database URLs, machine and `/tmp` paths, the checkout's database names), then scans the folder and exits 1 on a hit. One pattern misses: the compose project name ends in `\b`, which does not match before `_pgdata` or `_default`, so the clone's project name stays in four volume and network lines (`build-20261219T185540Z/verify/07-db-reset.log:10-13`, `verify/16-db-destroy.log:10-13`). It is a hash of a deleted scratch path, not an address or a port: N2 below.

### The merge of `main`

`49aad29` has the parents `fad7aa8` (the author's last commit) and `bb8f1d0` (`main`). Its tree (`c4eac4e`) equals `git merge-tree --write-tree fad7aa8 bb8f1d0`, so it was resolved with no hand edit. Against `fad7aa8` it changes exactly #74's five files (`evals/planted/README.md`, `add-case.mjs`, `lib.mjs`, `run.test.mjs`, `scripts/guards/README.md`), with the same patch-id as `main`'s `905cfc5..bb8f1d0`, and none of the five is one of this PR's 24 files (`merge-check.txt`).

### My first review's findings at this head

| Finding | Status | Evidence |
| --- | --- | --- |
| S1 seed numbered backwards | fixed (`fe1ea06`) | days built oldest first, a day's times sorted (`apps/api/prisma/seed/orders.ts:169-191`); numbers follow `created_at` with no exception; a fresh board opens on #373, 19 Dec; M23, M24 killed by the new seed test |
| S2 isolation pinned on 2 of 6 metrics | fixed (`42f896f`, `fad7aa8`) | sandbox 2 holds a delivered side and two custom bowls; both sandbox admins' whole answers are compared with hand-computed ones (`stats.int.test.ts:147-164`); M4–M7 killed |
| S3 top-5 cap and kcal field unpinned | fixed (`42f896f`, `fad7aa8`) | seven delivered products in the range (top 5 ends on Matcha mochi, `:179-185`), a side beside a bowl, kcal per bowl 413 against 456 per line (`:193`); M8–M10 and M26 killed |
| S4 port in the saved log | fixed | the correction and this round's logs, below |
| N1 `architecture.md:269` | fixed (`f6bdbc0`) | the clause is gone; the cleanup-timer half stays (`docs/architecture.md:269`) |
| N2 year 0000 answered 500 | fixed (`42f896f`) | `packages/contracts/src/stats.ts:7-9` refuses it; 400 live and in the test (`stats.int.test.ts:216`); M25 killed |
| N4 the seed goes stale | named | the body's `## Tradeoffs`, with 21b's numbering |
| N3, N5, N6, N7 | open, as Notes | not in this round's scope (see Notes) |

### Scope and hygiene

- **Paths:** 24 changed files, the same 24 as at `16e75e0`; `plan-scope` exits 0 with the same 9 outside, each named. The contracts index change is still only the `stats` export block.
- **Body:** 40 lines, the fixed headings in order. Its figures match what I counted: 1,417 changed lines (+1,408 / −9), 606 of them tests; `test:int` 29 files / 279 tests; planted 30/30; web 537.
- **Comments:** the four commits add no comment of any kind (`hygiene.txt`); the three doc comments of the first round are unchanged.
- **Private details:** none in the four new commits, the merge, the body or the new comments (the one hit is the correction naming `127.0.0.1` as a masked pattern, with no port).

### Runs of my first round not repeated

The four commits change the seed, the stats integration test, one doc line and the contract's date; the merge changes only `evals/planted/` and `scripts/guards/README.md`. No web file, no SQL and no planted case changed since `16e75e0`. So I did not repeat:
- the web mutants (M12, M13, M17–M19, M21) and the job breaks B1–B3: the code they break is byte for byte the same;
- the page probe (one main action in every state, colours, accessibility tree, targets, focus, the 80 large-text cells, the address and Back): same page;
- the planted case with the rule switched off: the case and the lint config are unchanged (the case is CAUGHT again below, with #74's refresh);
- the cleanup of an expired demo: no code it touches changed;
- the `db:reset` timing and size: the seed still writes 373 orders with the same baskets, only numbered and timed in another order (I counted them again after the reset).

## Blockers

None.

## Should fix

None. S1 to S4 of my first review are fixed (above).

## Notes

**N1. CodeRabbit's one finding, classed: a false alarm from a stale base.** CodeRabbit did not review `49aad29` either ("Review limit reached"; the author's `@coderabbitai review` of 19:14 is unanswered). Its pre-merge check "Technical debt is declared" still warns, but it measured "112 files and 10,668 added lines" against an `origin/main` its checkout had not updated: the three items it asks the body to name (the `DemoPanel` frame of #66, Renovate's `wrangler` group of #67, the agent guard's limit of #69) are other merged PRs' and are not in this PR's 24 files. For this PR's own patch it says the debt is named ("these pass"): the seed's relative dates until 21b, `db:seed` only, revenue bucketing and the real admin's scope, the size. Nothing to change.

**N2. The author's masking misses the compose project name in volume and network lines.** The pattern `poke-life-[a-z0-9-]+-[0-9a-f]{6}\b` ends in a word boundary, which never falls before `_pgdata` or `_default`, so four lines of each of `qa-logs` `1148d3c` `pr/75/49aad29/build-20261219T185540Z/verify/07-db-reset.log:10-13` and `verify/16-db-destroy.log:10-13` keep the scratch clone's project name (the container line beside them is masked). It is a hash of a scratch path that no longer exists, not an address, a port or a credential, so it is not S4 again. Drop the `\b` (or match `[0-9a-f]{6}(?=[_-]|\b)`) and add the name to the scan.

My first review's N3 (the page does not say revenue includes the delivery fee, by placed day), N5 (the transaction is not declared `READ ONLY`), N6 (days without a year; the empty range is not announced) and N7 (three page rules pinned by no test) stand as they were. They are Notes, and none was in this round's scope.

## Not verified

- Browsers other than Chromium and a real screen reader; the page itself was not probed again (no web change since my first round).
- `seedOrders` under the `prod` seed profile: same code path, only `dev` was run.
- CodeRabbit's review: it has not reviewed this head.
- The nightly seed rebuild: it does not exist until plan PR 21b.

## Verdict record

```json
{
  "verdict": "pass",
  "commit": "49aad29c13ccb33168624b70d8f62cb59b2cff36",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "CodeRabbit's debt warning is a false alarm from a stale base; this PR's own debt is named",
      "evidence": [
        {
          "command": "CodeRabbit pre-merge check on 49aad29 (no review: rate limited)",
          "output": "measured 112 files and 10,668 added lines; its three unnamed items are #66, #67 and #69's, none in this PR's 24 files"
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The author's mask misses the compose project name in volume and network lines (not an address or port)",
      "evidence": [
        {
          "command": "git grep on qa-logs 1148d3c, pr/75/49aad29/build-20261219T185540Z/verify/",
          "output": "07-db-reset.log:10-13 and 16-db-destroy.log:10-13 keep the clone's project name; no address, port, URL or path"
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "plan-scope --pr 75 exit 0 at 49aad29: the same 24 files, 9 outside the section each named under ## Scope; the merge adds only #74's 5 files, none of them this PR's"
    },
    "tests_added": {
      "result": "pass",
      "reason": "the fix round adds the seed-numbering test and rewrites the isolation, ranking and range tests; each fix has a test that fails without it (M4-M10, M23-M26 killed)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's mutations-final.log and mutations-r2*.log on qa-logs 1148d3c show each new or rewritten test red on the reviewed code or its mutant, then green; my M23-M26 confirm it"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the four fix commits add no comment; the three doc comments on exported API from the first round are unchanged"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD with --redact: 12 commits, no leaks; no .env tracked; no private detail in the new commits, the merge, the body or the comments; S4 corrected"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "from npm run db:reset, two demos in two contexts: demo A's today 0 to 150,000 VND and Delivered 167 to 168; demo B unchanged; a fresh demo's Delivered column opens on #373, 19 Dec"
    }
  }
}
```

Verdict: pass

