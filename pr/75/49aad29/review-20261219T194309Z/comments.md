## Comment 7872953892 at 2026-12-19T19:02:10Z

https://github.com/KaneNguyen03/poke-life/pull/75#issuecomment-7872953892

## Verification of `49aad29` (fix round for the review at `16e75e0`)

**Correction to my comment on `16e75e0`.** That comment said "Ports and machine paths are masked". They were not all masked. Two lines of the saved build log show this machine's loopback database address with the scratch clone's port: `pr/75/16e75e0/build-20261219T171528Z/verify/07-db-reset.log:27` and `verify/13-e2e.log:63` (Prisma's `Datasource "db"` line). My redaction masked only this worktree's three ports by value, and the clone had its own. The saved live log's `Datasource` line (`live-20261219T171528Z/01-reset.txt:20`) shows the loopback address with its port masked. `qa-logs` is never rewritten, so those lines stay. From this round, every log is masked by pattern before `save-log.sh`: the `Datasource` line, any `localhost`, `127.0.0.1`, `0.0.0.0` or `::1` with a port, port variables, database URLs, machine paths and the checkout's database names. A scan for those patterns runs on the folder before each save. Both folders saved below scanned clean.

Logs: [build](https://github.com/KaneNguyen03/poke-life/tree/1148d3cab43e0d760b2a127c64aee8a0ee83f79b/pr/75/49aad29/build-20261219T185540Z) (clean-clone runs, mutants), [live](https://github.com/KaneNguyen03/poke-life/tree/daae39e02cdf5885a000120372597d07bbea4005/pr/75/49aad29/live-20261219T185540Z). Both scanned clean before saving.

### The review's findings

| Finding | Fix (commit) | Red before, green after |
| --- | --- | --- |
| S1: seed numbered newest day first | `fe1ea06`: days built oldest first, a day's orders in time order | new test `numbers its orders in the order they were placed…` (`prisma/seed/orders.int.test.ts`). Red on the reviewed code (days newest first) and with unsorted times; green now. After `db:reset`, a fresh demo's Delivered column holds #373 (19 Dec, local 19:10) down to #320 (10 Dec): numbers and dates fall together (live `04-board.txt`) |
| S2: isolation pinned on 2 of 6 metrics | `42f896f`, `fad7aa8`: sandbox 2 now holds a delivered order with a side and two custom bowls; sandbox 1's and sandbox 2's whole answers are compared with hand-computed ones | M4, M5, M6, M7 (`scopeFor` dropped from one query each) killed by `sandbox 1's admin sees none of sandbox 2's order in any metric…` |
| S3: top-5 product cap and bowl kcal unpinned | `42f896f`, `fad7aa8`: 7 distinct delivered products in the range; a side beside a custom bowl in one order; sandbox 2's bowl ×2 so kcal per bowl (413) differs from kcal per line (456) | M8 (`LIMIT 6`), M9 (`LIMIT 4`), M10 (kcal from `o.total_kcal`) killed by `ranks the top 5 products…` (M8 also by the contract's `.max(5)` in every call) |
| S4: saved build log shows a database port | correction above; pattern masking and a leak scan before every save | n/a |
| N1: `docs/architecture.md:269` | `f6bdbc0`: the clause dropped, the cleanup-timer half kept | n/a |
| N2: `from=0000-01-01` answered 500 | `42f896f`: the contract's date refuses years before 0001 | `?from=0000-01-01&to=0000-01-02` added to the 400 list: 500 on the reviewed contract, 400 now |
| N4: the seed goes stale | the body's Tradeoffs, with your note on 21b's numbering | n/a |

Also merged `main` (#74, `49aad29`).

Hand-computed test figures, real admin, 1–3 Dec:
- Revenue: 607,000 + 609,000 + 289,000 = 1,505,000.
- Delivered 8, average 188,125.
- Products: Miso soup 3, Vegetable gyoza 3, Classic Salmon 1, Garden Tofu 1, Matcha mochi 1 (Salted edamame and Spicy Tuna are 6th and 7th).
- Ingredients: Ponzu 4, Salmon 3, Avocado 2, Brown rice 2, Cucumber 2.
- Kcal per bowl: (525 + 645 + 458×2 + 195×2) / 6 = 412.7 → 413.

Sandbox 1: 50,000 average, products Miso soup 1 and Vegetable gyoza 1, no ingredients, no kcal. Sandbox 2: 169,500 average, gyoza 2, four ingredients ×2, 195 kcal.

**Mutants, all on the final test data:** M4–M10 and N2, plus the first round's 12 API mutants (A1–A12; A11, kcal averaged per line, survived the first rewrite and is killed since `fad7aa8`) and the seed's (S1a/S1b/S2–S5): every one exit 1, the tree clean after each (`mutations-*.log`).

### Checks, in a clean clone of `49aad29` (`scripts/qa/scratch.sh new`)

Each step waited for the load rule; the load at each start is in `verify/load.txt` (all under 6).

| Check | Exit | Result |
| --- | --- | --- |
| `npm ci` | 0 | |
| `npm run lint` | 0 | before and after `npm run build` |
| `npm run typecheck` | 0 | |
| `npm test` | 0 | contracts 11, domain 191, API 116, web 537 |
| `npm run build` | 0 | |
| `npm run test:int -w @poke-life/api` (after `db:reset`) | 0 | 29 files, 279 tests |
| `npm run test:e2e` (build, reset, whole suite) | 0 | 19/19 |
| `node scripts/guards/guards.test.mjs` | 0 | 90/90 |
| `node scripts/guards/module-table.mjs` | 0 | 15 rows |
| `node evals/planted/run.test.mjs` | 0 | 30/30 (with #74's test) |
| `node evals/planted/run.mjs --only p72-lint-module-edge-stats` | 0 | `CAUGHT … Module "stats" may not import module "users"` |
| `node scripts/guards/plan-scope.mjs --title "feat(admin): statistics" --body-file … --base origin/main` | 0 | route plan PR 16; 9 outside, each named |
| `node scripts/guards/pr-title.mjs --title "feat(admin): statistics"` | 0 | |

### Live scenario (plan 16), from `npm run db:reset`, dev servers, two demos in two contexts

| Condition | Expected | Actual | |
| --- | --- | --- | --- |
| Demo A: today's revenue after one cash order of 150,000 ₫, placed in the customer tab and moved to Delivered on A's board | +150,000 ₫ | no orders → 150,000 ₫ | pass |
| Demo A: "Delivered" | +1 | 0 → 1 | pass |
| Demo A: the API's `revenueByDay[today]` | +150,000 | +150,000 | pass |
| Demo B (other sandbox): today's revenue and "Delivered" | unchanged | unchanged | pass |
| A fresh demo's board, Delivered column | the newest seed days first | #373 19 Dec … #320 10 Dec, 50 cards | pass |

The seed's oldest day (now 21 Oct, orders n = 0…6, the same as in my first comment's hand table) answers exactly the hand figures as both demos' admins: 1,599,000 ₫; 6 delivered and 1 cancelled; 266,500; Spicy Tuna 4 then four by name; Edamame, Salmon, Sushi rice, Tofu 2 and Avocado 1; 659 kcal.

### CI on `49aad29`

22 of 22 jobs pass.

| Workflow (run) | Jobs |
| --- | --- |
| [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/50526575304) | `lint`, `typecheck`, `unit`, `build`, `api`, `e2e`, `migrate-diff`, `audit`: pass |
| [planted-defects](https://github.com/KaneNguyen03/poke-life/actions/runs/50526575316) | `planted-defects` (58/58; `p72-lint-module-edge-stats: new in this change`, CAUGHT), `planted-defects-db`, `planted-defects-v1`, `planted-runner-selftest`, `review-scorer-selftest`: pass |
| [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/50526575401) | `pr-title`, `plan-scope`, `secret-scan`, `harness-change`, `guards-selftest`: pass |
| [docs](https://github.com/KaneNguyen03/poke-life/actions/runs/50526575275), [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/50526575302), [agent-guard](https://github.com/KaneNguyen03/poke-life/actions/runs/50526575280), [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/50526575405) | `docs-links`, `defect-register`, `agent-guard`, `qa-scripts`: pass |

CodeRabbit: "skipping".


## Comment 7873125430 at 2026-12-19T19:14:02Z

https://github.com/KaneNguyen03/poke-life/pull/75#issuecomment-7873125430

@coderabbitai review

