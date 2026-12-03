## Comment 7376536286 at 2026-12-03T11:19:31Z

https://github.com/KaneNguyen03/poke-life/pull/38#issuecomment-7376536286

### QA fixes for review 6166329770

| Finding | Status | Commit |
|---|---|---|
| S1 — hash must cover each body field | Fixed: one-field changes to contactName, phone, address, note (changed or removed), expectedTotalVnd and paymentMethod answer 422; the unchanged body with reordered keys replays with 200 and the same id | `d1439ee` |
| S2 — transition atomicity | Fixed: a deferred constraint trigger fails at COMMIT, after the status update and event insert; 500 leaves PLACED/version 0 and only the creation event, then removing the trigger allows the transition | `1b8f79a` |
| S3 — sandbox writer/cleanup flow | Fixed: two fresh demo sandboxes and a seed guest place through the order routes, custom bowls included; the first admin transitions its order and the owner cancels a second order; cleanup removes only the expired sandbox, with children checked by captured order/line ids | `0a4bb01` |
| N5 — int4 boundary | Fixed: exactly 2,147,483,647 VND accepted, 1 VND more refused | `2baa5fa` |
| N1, N2, N3, N4, N6, N7 | Left as the review recommends: accepted catalog window, the same-key/price-edit corner case and PR 11 recommendations, deliberate archived/unavailable distinction, actor-id-derived event author, documented scope departures, payment updates belonging to PR 8 | n/a |

**Red: reproduced the missing coverage.** On `d7fdf7c` (the reviewed `3d08225` plus harness-only main; `git diff 3d08225 d7fdf7c -- apps packages` is empty), each of k03a/address, k03b/expectedTotalVnd, k03c/note, k03d/paymentMethod and k16/event written with `this.prisma` independently passed all 19 files / 124 tests, exit 0, with the reviewer's exact test command:

```sh
cd apps/api
npx vitest run src/modules/orders src/modules/http src/openapi test/orders test/authz test/demo
```

**Green: the added tests catch those breaks.** Same command on `2baa5fa` (the fix commits), one mutant at a time, then reverted:

| Mutant | Result on the new tests |
|---|---|
| k03a hash without `address` | exit 1: `answers the same key with only address changed with 422, and the unchanged body with 200` |
| k03b hash without `expectedTotalVnd` | exit 1: `… only expectedTotalVnd changed …` |
| k03c hash without `note` | exit 1: `… only note changed …` and `… only note, removed changed …` |
| k03d hash without `paymentMethod` | exit 1: `… only paymentMethod changed …` |
| k16 event written with `this.prisma` | exit 1: `keeps neither the status change nor its event when the transition fails at COMMIT` |
| k13 int4 bound `>` → `>=` | exit 1: `accepts a total of exactly 2,147,483,647 VND and refuses 1 VND more` |
| S3 break: cleanup also deletes unexpired sandboxes | exit 1: the new spec gets `deleted` 4, expected 1 (PR 5's cleanup test fails too) |
| S3 break: cleanup skips sandboxes that have orders | exit 1: the new spec gets `deleted` 0, expected 1 |

S3's literal before/after counts:
- Expired visitor: users 2 → 0, orders 2 → 0, lines 3 → 0, ingredient snapshots 4 → 0, events 4 → 0, payments 2 → 0; sandbox 1 → 0.
- Other demo sandbox: users 2, orders 1, lines 2, ingredient snapshots 4, events 2, payments 1 — unchanged.
- Seed fixture: users 1, orders 1, lines 2, ingredient snapshots 4, events 1, payments 1 — unchanged; seed sandbox retained.

**Clean clone:** a fresh clone of `df50af9` (`scripts/qa/scratch.sh`): `npm ci`, lint, typecheck, unit (2 + 191 + 80 + 25), build, lint, `db:reset`, `test:int` (22 files, 206 tests), every step exit 0.

**CI on `df50af9`:** all 17 required checks other than `qa-review` pass (lint, typecheck, unit, build, audit, api, migrate-diff: [run 47089485069](https://github.com/KaneNguyen03/poke-life/actions/runs/47089485069); planted-defects, planted-defects-v1, planted-runner-selftest: [run 47089485187](https://github.com/KaneNguyen03/poke-life/actions/runs/47089485187); pr-title, plan-scope, secret-scan, guards-selftest: [run 47089770424](https://github.com/KaneNguyen03/poke-life/actions/runs/47089770424); defect-register: [run 47089485059](https://github.com/KaneNguyen03/poke-life/actions/runs/47089485059); docs-links: [run 47089485066](https://github.com/KaneNguyen03/poke-life/actions/runs/47089485066); qa-scripts: [run 47089485095](https://github.com/KaneNguyen03/poke-life/actions/runs/47089485095)).

**Evidence:** [fix log](https://github.com/KaneNguyen03/poke-life/tree/4aa47c45c5bc0e5b65ebadf6bbe4e2e96fe0408c/pr/38/df50af9/fix-20261203T104655Z): red and green runs with each diff and output, and the clean-clone steps.

Only five test/test-helper files changed in this fix round; production code, contracts, schema, migrations and seed did not change. Main's intervening harness commits were merged normally, without force-pushing. The live scenario was not rerun: this round changes tests only; the independent review already reran it on the unchanged product code.


