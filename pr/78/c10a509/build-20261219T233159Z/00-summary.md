# PR 78, head c10a509: author's evidence

Paths are redacted: `<checkout>` is the author's worktree, `<qa>` this log folder's source.

| File | What | Result |
| --- | --- | --- |
| 01, 02 | `featureFor` on one file of each new row, `main`'s map then the head's | API platform, API platform, API platform, Web shell and i18n, Menu and demo entry; then Chat for all five |
| 03, 04, 05 | `featureFor` on all 119 tracked test files, `main` and head | 2 move: `apps/api/src/modules/chat/chat.int.test.ts`, `chat.service.test.ts`, API platform to Chat |
| 06 | `node --test allure/index.test.js` with the four new row-test lines, old map | 9 of 10, exit 1: `chat.service.test.ts` is API platform, not Chat |
| 07 | the same on the head | 10 of 10, exit 0 |
| 08 | each new row deleted alone; admin/chat set to Web shell and i18n; Chat renamed Chats | exit 1 each, row test, naming that row's file |
| 09 | throwaway `e2e/zz-chat.spec.ts` (label Chat) and `apps/web/src/features/admin/chat/AdminInbox.test.tsx`, head then `main`'s map | head 10 of 10, exit 0; `main`'s map exit 1, the e2e, admin and row checks red; files removed after |
| 10 | pr-title, plan-scope (title and body), harness-change, doc-links, guards self-test | exit 0 each; "Route: none needed"; 90/90 |
| 11 | `npm run lint` | exit 0 |
| 12 | `npm test -w @poke-life/config` (run in the workspace) | 99 of 99, exit 0; typecheck exit 0 |
| 13 | PR body as opened | 28 lines |

`scripts/qa/allure/features.mjs <map> Chat`: head exit 0, `main`'s map exit 1.
