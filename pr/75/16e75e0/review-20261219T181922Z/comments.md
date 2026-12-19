## Comment 7871289453 at 2026-12-19T17:15:10Z

https://github.com/KaneNguyen03/poke-life/pull/75#issuecomment-7871289453

<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- This is an auto-generated comment: rate limited by coderabbit.ai -->

> [!WARNING]
> ## Review limit reached
> 
> You've used all free OSS reviews for now. Wait for the free limit to reset to keep reviewing this public repository.
> 
> **Next included review available in 53 minutes.**
> 
> [Check out review usage here](https://app.coderabbit.ai/dashboard/review-capacity?orgId=6cf402a2-3e8e-4422-96f3-9ed39d823d7f).
> 
> <details>
> <summary><strong>View limit details</strong></summary>
> <dl>
> <dd>
> <br>
> 
> **Limit details:** You’ve used the included review currently available.
> 
> [Learn how review limits work](https://docs.coderabbit.ai/management/rate-limits).
> 
> **Review configuration:**
> 
> <details>
> <summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/cog-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/cog.svg" width="16" height="16" align="absmiddle" alt=""></picture> Run configuration</strong></summary>
> <dl>
> <dd>
> <br>
> 
> - **Source mode**: Auto
> - **Repository**: [KaneNguyen03/poke-life](<https://github.com/KaneNguyen03/poke-life>)
> - **Branch**: [KaneNguyen03/pr16-admin-stats](<https://github.com/KaneNguyen03/poke-life/tree/KaneNguyen03%2Fpr16-admin-stats>)
> - **File**: [.coderabbit.yaml](<https://github.com/KaneNguyen03/poke-life/blob/16e75e05e8a5adaca02af6c8b8e01f154681f6ff/.coderabbit.yaml>)
> - **Commit**: [16e75e0](<https://github.com/KaneNguyen03/poke-life/commit/16e75e05e8a5adaca02af6c8b8e01f154681f6ff>)
> - **Layers**: Repository YAML
> - **Review profile**: CHILL
> - **Plan**: Advanced
> - **Run ID**: `fccfc144-fffa-4398-b543-4df7c43296c6`
> 
> </dd>
> </dl>
> </details>
> 
> <details>
> <summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture> Commits</strong></summary>
> <dl>
> <dd>
> <br>
> 
> Reviewing files that changed from the base of the PR and between 905cfc5f061527271e5f88e17a257bb3b2a5b44b and 16e75e05e8a5adaca02af6c8b8e01f154681f6ff.
> 
> </dd>
> </dl>
> </details>
> 
> <details>
> <summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files selected for processing: 24</strong></summary>
> <dl>
> <dd>
> <br>
> 
> * `apps/api/prisma/seed.ts`
> * `apps/api/prisma/seed/orders.int.test.ts`
> * `apps/api/prisma/seed/orders.ts`
> * `apps/api/src/app.module.ts`
> * `apps/api/src/modules/stats/stats.controller.ts`
> * `apps/api/src/modules/stats/stats.module.ts`
> * `apps/api/src/modules/stats/stats.service.ts`
> * `apps/api/test/authz/authz-matrix.int.test.ts`
> * `apps/api/test/stats/stats.int.test.ts`
> * `apps/web/src/app/routes.tsx`
> * `apps/web/src/features/admin/layout/AdminLayout.test.tsx`
> * `apps/web/src/features/admin/layout/AdminLayout.tsx`
> * `apps/web/src/features/admin/stats/StatsPage.test.tsx`
> * `apps/web/src/features/admin/stats/StatsPage.tsx`
> * `apps/web/src/features/admin/stats/stats.test.ts`
> * `apps/web/src/features/admin/stats/stats.ts`
> * `apps/web/src/shared/i18n/locales/en.json`
> * `apps/web/src/shared/i18n/locales/vi.json`
> * `docs/architecture.md`
> * `e2e/stats.spec.ts`
> * `evals/planted/cases/p72-lint-module-edge-stats/case.json`
> * `evals/planted/cases/p72-lint-module-edge-stats/defect.patch`
> * `packages/contracts/src/index.ts`
> * `packages/contracts/src/stats.ts`
> 
> </dd>
> </dl>
> </details>
> 
> </dd>
> </dl>
> </details>

<!-- end of auto-generated comment: rate limited by coderabbit.ai -->

<!-- pre_merge_checks_walkthrough_start -->

<details>
<summary><strong>Pre-merge checks: <sup><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-counter-failed-14-v2.svg" width="14" height="14" align="middle" alt="Failed" title="Failed"></picture></sup> 1</strong></summary>
<dl>
<dd>
<br>

<strong><sup><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-counter-failed-14-v2.svg" width="14" height="14" align="middle" alt="Failed" title="Failed"></picture></sup> Failed checks: 1 warning</strong>

| Check | Details |
| :- | :- |
| ![Warning](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-warning.svg)&nbsp;Technical Debt Is Declared | **Summary:** The PR adds one debt item that its body does not name as a design difference. The PR head is `16e75e0` on `KaneNguyen03/pr16-admin-stats` (PR `#75`, author `KaneNguyen03`). I compared it wi…<br><br>**Resolution:** Add a debt entry to the PR body that names the difference and its location. For example: "Seed sandbox is not rebuilt nightly. `seedOrders` (`apps/api/prisma/seed/orders.ts`) runs only from `npm run db:seed`. Design §6.5 and §11 require a n… |

<details>
<summary><strong>Full details: Technical Debt Is Declared</strong></summary>
<dl>
<dd>
<br>

**Explanation**

**Summary:** The PR adds one debt item that its body does not name as a design difference. The PR head is `16e75e0` on `KaneNguyen03/pr16-admin-stats` (PR `#75`, author `KaneNguyen03`). I compared it with its base `905cfc5`, the parent of the PR's first commit `1fa3c3e`. The base `origin/main` in this checkout is stale, so I did not use it. **What the PR adds that a later change must pay for:** 1. **Seed sandbox is not rebuilt nightly (design difference, not named as such).** `apps/api/prisma/seed/orders.ts` (`seedOrders`, `SEED_ORDER_DAYS = 60`) runs only from `npm run db:seed` through `apps/api/prisma/seed.ts`. The design requires otherwise. `docs/v2-design.md` §6.5 says the seed sandbox "holds 60 days of fictional orders, so the board and the statistics are not empty". §11 (Housekeeping) says "a nightly job … rebuilds the seed sandbox with its 60 days of orders dated relative to that night, so the default 30-day statistics window is never empty". The PR body says only that "`seedOrders` runs only from `npm run db:seed`, not inside `seed()`". It does not say that the seed will go stale, or that the 30-day default window will be empty after about 29 days on a deployed instance. The nightly rebuild is assigned to plan PR 21b (`docs/v2-plan.md`, PR 21b), so the difference stays in place after this PR. **What the PR body already names (passes):** - The stale harness documentation in `scripts/guards/README.md` and `evals/planted/add-case.mjs`. The body names both files and says a later harness PR corrects them. - The range limit (1 to 366 days) and the revenue bucketing by placed day. These are described as tradeoffs. They do not contradict the design, which says only "revenue per day from DELIVERED orders". - The `stats` edge, the real admin's scope over every sandbox and the 769-line size. These are design-consistent or are process notes, not debt. **What I checked and did not find:** - No added `TODO`, `FIXME`, `skip`, `xit`, `.only`, `@ts-ignore`, `eslint-disable` or `any` markers in the PR's added lines. - No removed or weakened test lines. The only changes to existing tests add a route row and a nav entry. - The route is lazy-loaded, which meets the architecture rule for admin pages. - The default range is 30 days, which matches §7.3. The check fails on the unnamed seed-rebuild difference.

**Resolution**

Add a debt entry to the PR body that names the difference and its location. For example: "Seed sandbox is not rebuilt nightly. `seedOrders` (`apps/api/prisma/seed/orders.ts`) runs only from `npm run db:seed`. Design §6.5 and §11 require a nightly rebuild with dates relative to that night. Until plan PR 21b adds the timer, the 60-day seed window goes stale, and the default 30-day statistics window is empty after about 29 days on a deployed instance." Keep the existing entry for the stale harness documentation. Then re-run the check.

</dd>
</dl>
</details>

</dd>
</dl>
</details>

<!-- pre_merge_checks_walkthrough_end -->

<!-- autopilot:start -->
- [ ] <!-- {"checkboxId":"2708ad07-9f24-4260-9c11-7dc76a49f2e3"} --> <strong title="Keep fixing CodeRabbit findings and required CI, and resolving merge conflicts">Autofix</strong> · Keep fixing CodeRabbit findings and required CI, and resolving merge conflicts
<!-- autopilot:end -->
<!-- tips_start -->



Thanks for using [CodeRabbit](https://coderabbit.ai?utm_source=oss&utm_medium=github&utm_campaign=KaneNguyen03/poke-life&utm_content=75)! It's free for OSS, and your support helps us grow. If you like it, consider giving us a shout-out.

<details>
<summary><strong>Share</strong></summary>
<dl>
<dd>
<br>

- [X](https://twitter.com/intent/tweet?text=I%20just%20used%20%40coderabbitai%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20the%20proprietary%20code.%20Check%20it%20out%3A&url=https%3A//coderabbit.ai)
- [Mastodon](https://mastodon.social/share?text=I%20just%20used%20%40coderabbitai%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20the%20proprietary%20code.%20Check%20it%20out%3A%20https%3A%2F%2Fcoderabbit.ai)
- [Reddit](https://www.reddit.com/submit?title=Great%20tool%20for%20code%20review%20-%20CodeRabbit&text=I%20just%20used%20CodeRabbit%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20proprietary%20code.%20Check%20it%20out%3A%20https%3A//coderabbit.ai)
- [LinkedIn](https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fcoderabbit.ai&mini=true&title=Great%20tool%20for%20code%20review%20-%20CodeRabbit&summary=I%20just%20used%20CodeRabbit%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20proprietary%20code)

</dd>
</dl>
</details>

<!-- tips_end -->

<!-- verify_invitation_start -->
### CodeRabbit Verify

<!-- verify-organization-approval -->
<!-- verify-funding-notice:start -->
Verify needs a billing update. Ask a billing admin to review Agent access. [Open billing](<https://app.coderabbit.ai/settings/billing?orgId=6cf402a2-3e8e-4422-96f3-9ed39d823d7f&orgProvider=github>)
<!-- verify-funding-notice:end -->
<!-- verify_invitation_end -->

## Comment 7871411537 at 2026-12-19T17:23:15Z

https://github.com/KaneNguyen03/poke-life/pull/75#issuecomment-7871411537

## Verification of `16e75e0`

Logs: [build](https://github.com/KaneNguyen03/poke-life/tree/91768ed7b3e735be4df7df9f81b68f79179e0dd0/pr/75/16e75e0/build-20261219T171528Z) (clean-clone runs, mutations, probe), [live](https://github.com/KaneNguyen03/poke-life/tree/f1162569d0021086883de4e10ac66e03cff96c5b/pr/75/16e75e0/live-20261219T171528Z). Ports and machine paths are masked.

### Checks, in a clean clone of this head merged with `main` (`scripts/qa/scratch.sh new`)

| Check | Exit | Result |
| --- | --- | --- |
| `npm ci` | 0 | |
| `npm run lint` | 0 | before and after `npm run build` |
| `npm run typecheck` | 0 | |
| `npm test` | 0 | web 44 files / 537 tests; API, domain, contracts, config green |
| `npm run build` | 0 | |
| `npm run test:int -w @poke-life/api` (after `db:reset`) | 0 | 29 files, 278 tests (stats 7, seed orders 3, authz matrix with `GET /admin/stats`) |
| `npm run test:e2e` (build, reset, whole suite) | 0 | 19/19 |
| `node scripts/guards/guards.test.mjs` | 0 | 90/90 |
| `node scripts/guards/module-table.mjs` | 0 | 15 rows; `stats` built |
| `node scripts/guards/plan-scope.mjs --title "feat(admin): statistics" --body-file …` | 0 | route plan PR 16; 9 paths outside, each named under `## Scope` |
| `node evals/planted/run.test.mjs` | 0 | 29/29, the module-folder check included |
| `node evals/planted/run.mjs --only p72-lint-module-edge-stats` | 0 | `CAUGHT … 3:8 error Module "stats" may not import module "users" (design §6.6) poke/module-boundaries` |

**The planted case, red then green.** Switched off for `src/modules/stats/**` in `apps/api/eslint.config.js` (a scratch change, never pushed: `rule-off.diff`): `SURVIVED p72-lint-module-edge-stats`, `0/1 caught`, exit 1. Without the case's folder, `run.test.mjs` fails with `apps/api/src/modules/stats: no planted lint case`, exit 1. Both restored, both green again.

### Live scenario (plan 16), from `npm run db:reset`, dev servers, Chromium, two demos in two contexts

| Condition | Expected | Actual | |
| --- | --- | --- | --- |
| Demo A: today's revenue after one cash order of 150,000 ₫, placed in the customer tab and moved to Delivered on A's board | +150,000 ₫ | no orders → 150,000 ₫ (+150,000) | pass |
| Demo A: "Delivered" | +1 | 0 → 1 | pass |
| Demo A: the API's `revenueByDay[today]` | +150,000 | +150,000 | pass |
| Demo B (other sandbox): today's revenue | unchanged | unchanged (no orders) | pass |
| Demo B: "Delivered" | unchanged | 0 → 0 | pass |

Run at `75565384` and again at this head (the second after local midnight); both pass.

### Each metric against the seed, by hand

The seed's first day (the local day before the run) holds orders n = 0…6: baskets 0…6, order 2 doubled (`n % 5 == 2`), order 5 cancelled (`n % 13 == 5`). Prices and kcal are the catalog's: bowl fee 30,000, delivery 15,000.

| n | Order | Total |
| --- | --- | --- |
| 0 | Classic Salmon 159,000 + Miso soup 25,000 | 199,000 |
| 1 | custom bowl: rice 10,000, salmon ×2 90,000, avocado 15,000, edamame 10,000, shoyu 5,000 = 160,000 (785 kcal) | 175,000 |
| 2 | Spicy Tuna ×2, doubled → ×4 = 676,000 | 691,000 |
| 3 | Teriyaki Chicken 139,000 + Vegetable gyoza 45,000 | 199,000 |
| 4 | custom bowl: brown rice 12,000, tofu ×2 50,000, edamame, mango 12,000, ponzu 5,000 = 119,000 (590 kcal) + Matcha mochi 35,000 | 169,000 |
| 5 | Garden Tofu, cancelled | not counted |
| 6 | custom bowl: rice, tuna 50,000, cucumber 5,000, seaweed salad 12,000, spicy mayo 8,000, crispy onion 6,000 = 121,000 (603 kcal) + Salted edamame 30,000 | 166,000 |

| Metric (query in `stats.service.ts`) | By hand | API (`from=to=` that day, demo A's admin; demo B's identical) |
| --- | --- | --- |
| `revenueByDay` | 199 + 175 + 691 + 199 + 169 + 166 = 1,599,000 | 1,599,000 |
| `ordersByStatus` | DELIVERED 6, CANCELLED 1, others 0 | same |
| `averageOrderVnd` | 1,599,000 / 6 = 266,500 | 266,500 |
| `topProducts` | Spicy Tuna 4; then the ones by name: Classic Salmon, Matcha mochi, Miso soup, Salted edamame 1 | same, in that order |
| `topIngredients` | Edamame, Salmon, Sushi rice, Tofu 2; Avocado 1 | same, in that order |
| `averageBowlKcal` | (785 + 590 + 603) / 3 = 659.3 → 659 | 659 |

The integration test hand-computes the same six from its own orders (`apps/api/test/stats/stats.int.test.ts`: 784,000 ₫ over three days, average 112,000 ₫, 522 kcal).

### Each new test, red once

39 wrong changes, one at a time, each file restored (`mutations.log`; tree clean after each): 22 in the web (the one main action, a refused range's message and values, the empty state, each figure, status order, Vietnamese names, bar scale, the chart's `aria-hidden`, the table, wrapping, the 30-day default and its time zone, the fallback, the cache key, the nav entry, the one-day chart width, an empty list, "1 portion", `sr-only` on the table), 12 in the API (DELIVERED-only revenue, UTC buckets, UTC range bounds, `scopeFor` ignored, write scope, average over every status, status counts outside the range, products by line, ingredients without quantity, top 6, kcal per line, products of every status), 5 in the seed (today filled, the clock ignored, the old run kept, a total without the fee, a name reading "Test"). All 39 exit 1 on the test written for them. The e2e case: a dashboard that throws on mount fails it (`e2e-red.log`), and it passed 3 of 3 runs (`--repeat-each 3`).

### The page, measured in Chromium (dev servers, a demo admin)

- **Large text:** 5 widths (320, 340, 360, 375, 390) × 4 root sizes (100, 150, 175, 200 %) × en and vi = 40 cells, 0 scroll sideways (`probe.json`). The first sweep found 12; an `sr-only` table is never narrower than its content. Moving `sr-only` to a wrapping `div` fixed it (`16e75e0`), pinned by a test.
- **One main action:** "Show" is the only solid `brand` control while loading, with data, for an empty range and on an error (unit test, red with "Show" made quiet).
- **Targets at 390:** Home 65×44, Orders board 118×44, Catalog 81×44, Statistics 91×44, From 173×44, To 173×44, Show 95×44. **Focus:** "Show" by Tab: `outline: solid 3px rgb(31, 90, 166)`, offset 3px.
- **Text equivalents:** the chart SVG is `aria-hidden="true"`. The accessibility tree holds `table "Revenue per day"` with a row per day (e.g. `row "Nov 20 2,171,000 ₫"`), and each list as `paragraph: Delivered 169`.
- **Colours:** bars on their card 4.92:1 light, 6.15:1 dark; bar on its track 4.13 / 5.53. Every pair is a §7.4.3 token pair.

### CI on `16e75e0`: 22 of 22 jobs pass

| Workflow (run) | Jobs |
| --- | --- |
| [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/50516002885) | `lint`, `typecheck`, `unit`, `build`, `api`, `e2e`, `migrate-diff`, `audit`: pass |
| [planted-defects](https://github.com/KaneNguyen03/poke-life/actions/runs/50516002856) | `planted-defects` (58/58 caught; `p72-lint-module-edge-stats: new in this change`, `CAUGHT … Module "stats" may not import module "users"`), `planted-defects-db`, `planted-defects-v1`, `planted-runner-selftest`, `review-scorer-selftest`: pass |
| [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/50516002931) | `pr-title`, `plan-scope`, `secret-scan`, `harness-change`, `guards-selftest`: pass |
| [docs](https://github.com/KaneNguyen03/poke-life/actions/runs/50516002958), [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/50516002960), [agent-guard](https://github.com/KaneNguyen03/poke-life/actions/runs/50516002884), [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/50516002983) | `docs-links`, `defect-register`, `agent-guard`, `qa-scripts`: pass |

CodeRabbit did not review (status "skipping").


## Comment 7871458329 at 2026-12-19T17:26:20Z

https://github.com/KaneNguyen03/poke-life/pull/75#issuecomment-7871458329

@coderabbitai review

