## Why

`poke-life report 7` (19 December 2026) filed the admin pages' tests under the wrong features. `apps/web/src/features/admin/` mapped to Menu and demo entry. `apps/api/src/modules/stats/` and `apps/api/test/stats/` had no row, so they fell to API platform. `allure-run.sh --feature "Admin statistics"` refused the dashboard's recording, because `e2e/stats.spec.ts` declares a label that was not a `FEATURES` value.

## What changed

- `packages/config/allure/index.js` gets six rows. The admin `orders/` folder goes under Orders and `catalog/` under Catalog. The admin `stats/` folder, `apps/api/src/modules/stats/` and `apps/api/test/stats/` go under **Admin statistics**, a new feature named after the label the spec already declares. The admin `layout/` folder goes under Auth and session slots.
- Why Auth and session slots for the layout and home: `AdminLayout.tsx` is the admin slot's gate. It holds `adminGuard`, the redirect to `/admin/login` and the signed-in admin's name and email, and the home page renders `SessionCheck` from `features/auth/`. Three of its five tests are about the slot's session; only its navigation links are shell.
- `packages/config/allure/index.test.js`: the row test now names the six new rows, and the layout row moves to Auth. Two new checks read the files on disk:
  - every label an `e2e/*.spec.ts` declares is a `FEATURES` value; a label written in a form the check cannot read fails rather than being skipped;
  - no file under `apps/web/src/features/admin/` maps to Menu and demo entry.
- The row `apps/web/src/features/admin/` → Menu and demo entry is unchanged. No file reaches it now, and a new admin page without its own row lands there, which fails the second check.

## Scope

`packages/config/allure/index.js` and `packages/config/allure/index.test.js` only. Both are harness paths (`packages/config/**`), which `scripts/guards/README.md` says are never product paths. So this PR changes no product path and takes no route (`plan-scope` prints none), and `harness-change` labels it `harness`. The title uses the `fix(<scope>)` form that `pr-title` accepts.

## Tradeoffs

- **Limit for the next PR that touches `e2e/catalog.spec.ts`:** that spec declares no feature label, so its Playwright results file under `Other`. That PR should give its `describe` the label `Catalog`. The new check only judges labels a spec declares; it does not require one.
- The menu check covers `apps/web/src/features/admin/` only. A new API module still falls to API platform until it gets a row (plan PR 17's `chat/` included).

## Blast Radius

Only the labels of the next Allure upload change: the admin web tests leave Menu and demo entry, and the stats API tests leave API platform. Every test runs as before. `allure-run.sh` reads the map unchanged, and `--feature "Admin statistics"` now passes its check.

## Verification

In the verification comment: the map's self-test count, each new check red once, `featureFor` before and after, the guards with their exit codes, and the CI jobs.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

