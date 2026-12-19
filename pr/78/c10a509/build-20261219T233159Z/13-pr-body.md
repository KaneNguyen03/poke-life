## Why

Plan PR 18 (the customer's chat drawer and the admin inbox) adds `apps/web/src/features/chat/` and `apps/web/src/features/admin/chat/`, and its e2e spec will declare a chat feature label. With today's map the drawer's tests file under Web shell and i18n, and the inbox's fall to the `admin/` catch-all (Menu and demo entry), which turns #76's admin check red. A chat label in `e2e/` is not a `FEATURES` value either, which turns #76's e2e check red. PR 18 may not change this harness file, so the rows land first. The chat API from #77 has no row yet, so its tests file under API platform.

## What changed

- `packages/config/allure/index.js` gets four rows, all mapped to a new feature **Chat**: `apps/api/src/modules/chat/`, `apps/api/test/chat/`, `apps/web/src/features/chat/` and `apps/web/src/features/admin/chat/`. No other row is added, removed or given a new value.
- `packages/config/allure/index.test.js`: the row test names one file under each new row. `chat.service.test.ts` is real. The other three are named, because `apps/api/test/chat/` holds only `matrix-rows.ts` and the two web folders do not exist yet. The `admin/chat/` line expects Chat, so a file there cannot fall to the catch-all.

## Scope

`packages/config/allure/index.js` and `packages/config/allure/index.test.js` only. Both are harness paths (`packages/config/**`), so `plan-scope` takes no route ("Route: none needed") and `harness-change` labels the PR `harness`. Nothing in `scripts/qa/allure-run.sh`, `e2e/` or `apps/` changes, and no other feature's row changes.

## Tradeoffs

- PR 18's e2e label must be exactly `Chat`; #76's e2e check refuses any other value.
- `apps/api/test/chat/matrix-rows.ts` holds the chat rows of the authorization matrix. They run in `apps/api/test/authz/authz-matrix.int.test.ts`, so their results stay under Auth and session slots. The row catches only a chat test placed in that folder later.
- The map works per file. Tests that PR 18 adds beside the mount points its section names (`apps/web/src/app/Shell.tsx`, `apps/web/src/app/routes.tsx`, `apps/web/src/features/admin/layout/AdminLayout.tsx`) stay under Menu and demo entry or Auth and session slots.

## Blast Radius

Only the labels of the next Allure upload change. The chat API's two test files, `apps/api/src/modules/chat/chat.service.test.ts` and `apps/api/src/modules/chat/chat.int.test.ts`, move from **API platform** to **Chat**. The other 117 tracked test files keep their feature (`featureFor` with `main`'s map and with this head, over all 119). `allure-run.sh --feature Chat` now passes its check (`features.mjs` exit 0; exit 1 on `main`). Every test runs as before.

## Verification

In the verification comment: the map's self-test red then green with its count, each new row deleted alone turning it red, #76's two checks with PR 18-shaped files, `featureFor` before and after, the guards with their exit codes, and the CI jobs.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
