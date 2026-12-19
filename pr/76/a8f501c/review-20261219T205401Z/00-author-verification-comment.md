## Verification at `a8f501c`

Logs: [qa-logs `pr/76/a8f501c/build-20261219T203636Z`](https://github.com/KaneNguyen03/poke-life/tree/a1b44e50a6395aaf50bd99f10648e0aedbcb6394/pr/76/a8f501c/build-20261219T203636Z)

**Map self-test** (`node --test allure/index.test.js`): 10 tests, 10 pass (8 on `main`). The whole `npm test -w @poke-life/config` passes 99 of 99, exit 0.

**Each new check red once.** These runs use only the three map tests. After each one the change was undone and the tree was clean again (`red.sh`, `red-*.txt`).

| Wrong change | every row | e2e labels | admin not menu |
| --- | --- | --- | --- |
| The new tests against `main`'s map | ✖ layout is Menu | ✖ `e2e/stats.spec.ts: Admin statistics` | ✖ 15 admin files |
| M1 `Admin statistics` renamed `Admin stats` | ✖ | ✖ `stats.spec.ts` | ✔ |
| M2 new spec declaring `Admin users` | ✔ | ✖ `zz-probe-users.spec.ts` | ✔ |
| M3 new spec, label written `description` first | ✔ | ✖ "a form this test cannot read" | ✔ |
| M4 admin `orders/` row deleted | ✖ Menu | ✔ | ✖ 4 orders files |
| M5 new `admin/users/UsersPage.test.tsx`, no row | ✔ | ✔ | ✖ that file |
| M6 admin `catalog/` row → Orders | ✖ Orders | ✔ | ✔ |
| M7 `apps/api/test/stats/` row deleted | ✖ API platform | ✔ | ✔ |

**`featureFor`, before → after:**

| File | Before | After |
| --- | --- | --- |
| `apps/web/src/features/admin/layout/AdminLayout.test.tsx` | Menu and demo entry | Auth and session slots |
| `apps/web/src/features/admin/orders/OrdersBoard.test.tsx`, `board-live.test.ts` | Menu and demo entry | Orders |
| `apps/web/src/features/admin/catalog/CatalogPage.test.tsx`, `catalog-admin.test.ts` | Menu and demo entry | Catalog |
| `apps/web/src/features/admin/stats/StatsPage.test.tsx`, `stats.test.ts` | Menu and demo entry | Admin statistics |
| `apps/api/src/modules/stats/stats.service.ts`, `apps/api/test/stats/stats.int.test.ts` | API platform | Admin statistics |
| `apps/api/src/modules/orders/orders.service.ts` | Orders | Orders |
| `apps/api/src/modules/catalog/catalog-admin.service.ts` | Catalog | Catalog |
| Every `e2e/*.spec.ts` (path) | Other | Other |

Declared `e2e/` labels: `admin-orders`, `orders` and `tracking` declare Orders, `header` declares Web shell and i18n, `ordering` declares Checkout and payment, and `stats` declares Admin statistics (a `FEATURES` value now, not before). `catalog` declares none. Running `node scripts/qa/allure/features.mjs packages/config/allure/index.js "Admin statistics"` exits 1 before this PR and 0 after.

**Local checks:**
- `npm run lint`: exit 0
- `npm run typecheck -w @poke-life/config`: exit 0
- `node scripts/guards/guards.test.mjs`: 90/90, exit 0
- `node scripts/guards/doc-links.mjs`: exit 0
- `node scripts/guards/no-exists-only-tests.mjs`: exit 0
- `plan-scope --title … --body-file`: exit 0, "Route: none needed (no product path changed)"
- `pr-title`: exit 0
- `harness-change`: exit 0, lists the 2 files

**CI on `a8f501c`, every job green:**
- [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/50535827989): api, audit, build, e2e, lint, migrate-diff, typecheck, unit (it runs the three new checks)
- [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/50535827908): guards-selftest, harness-change (labelled `harness`), plan-scope (`Route: none needed`), pr-title, secret-scan
- [planted-defects](https://github.com/KaneNguyen03/poke-life/actions/runs/50535827925): planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, review-scorer-selftest
- [docs](https://github.com/KaneNguyen03/poke-life/actions/runs/50535827869): docs-links
- [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/50535827879): qa-scripts
- [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/50535827822): defect-register
- [agent-guard](https://github.com/KaneNguyen03/poke-life/actions/runs/50535827834): agent-guard

CodeRabbit skipped this PR and gave no review.

**Not verified:** no Allure upload ran, so the labels in a real report are not checked; they come from `featureFor` alone.

