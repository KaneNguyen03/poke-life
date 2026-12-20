# Review 6427155764 on #78

- Reviewed commit: `c10a509b57b6b632b071eb0dc0c41d804b132509`
- Submitted: 2026-12-20T00:03:55Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/78#pullrequestreview-6427155764

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit c10a509b57b6b632b071eb0dc0c41d804b132509, run in a fresh scratch clone (the head merged with `main` 9d428a5, a no-op merge) on codebox.

**Pass.** The four rows file exactly what they should under `Chat`. Over all 119 tracked test files, only the chat API's two test files move. PR 18's drawer, inbox and e2e label all pass the map's self-test on this head and fail it on `main`'s map. Each new row is pinned by its own row-test line, the admin catch-all pin still refuses a new admin page with no row, and every CI job on the head is green. Two Notes, neither for this PR to change.

Logs (redacted): [qa-logs `pr/78/c10a509/review-20261220T000143Z`](https://github.com/KaneNguyen03/poke-life/tree/878a90f99216213b488e395e87694d5fc8f4ab4e/pr/78/c10a509/review-20261220T000143Z). The scripts that produced them are in its `scripts/` folder.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Map self-test, head | `node --test allure/index.test.js` in `packages/config` | 10 of 10, exit 0 (`02-selftest-head.txt`) |
| The new row-test lines against `main`'s map (M1) | `main`'s `index.js`, the head's test | 9 of 10, exit 1: `every row of the map`, `'API platform'` for `'Chat'` (`03-matrix.txt`) |
| PR 18-shaped files on `main` (M2) | `main`'s map and test, plus `admin/chat/AdminInbox.tsx`, `chat/ChatDrawer.tsx`, `e2e/zz-chat.spec.ts` with label `Chat` | 8 of 10, exit 1: the e2e label check (`label: 'Chat'`) and the admin check (`admin/chat/AdminInbox.tsx`) |
| The same files on the head (H1) | as above | 10 of 10, exit 0 |
| The admin catch-all pin (H2) | head plus `apps/web/src/features/admin/users/UsersPage.tsx` | exit 1: `no file of an admin page is filed under the menu`, `+ 'apps/web/src/features/admin/users/UsersPage.tsx'` |
| An e2e label that is not a value (H3) | head plus `e2e/zz-chat.spec.ts` with label `Chats` | exit 1, e2e label check |
| `features.mjs` | `node scripts/qa/allure/features.mjs <map> Chat` | head exit 0. `main`'s map exit 1, `--feature "Chat" is not a value of FEATURES` |
| `featureFor` before and after | `before-after.mjs`, `main`'s map and the head's, over `git ls-files` `*.test.*`/`*.spec.*` | 119 files, 2 move (table below; `04-before-after.txt`) |
| A real reporter run, no upload | `ALLURE_RESULTS_DIR=<scratch>/allure npx vitest run` on `chat.service.test.ts` and two PR 18-shaped tests | `feature=Chat` on all three results (`06-reporter.txt`) |
| PR 18's paths under `main`'s guards | throwaway local commits on the head (never pushed): `plan-scope.mjs --base <head>`, `harness-change.mjs` | PR 18 paths only: `Route: plan PR 18`, 0 outside, exit 0, `No harness files changed`, self-test 10 of 10 (`12-pr18-guards.txt`) |
| Lint, before and after build | `npm run lint` | exit 0 both, Prettier clean |
| Typecheck, test, build | `npm run typecheck`, `npm test`, `npm run build` | exit 0 each. Vitest 67 files, 856 tests; `@poke-life/config` 99 of 99 (`07-full.txt`) |
| Guards' self-test | `node scripts/guards/guards.test.mjs` | 90/90, exit 0 |
| Docs | `doc-links.test.mjs`, `doc-links.mjs --list`, `module-table.test.mjs`, `module-table.mjs` | 15/15; 224 links; 11/11; 15 rows. All exit 0 |
| Scope guard (`main`'s copy, via `extract-base.sh`) | `plan-scope.mjs --pr 78` and `--title --body-file` | `Route: none needed (no product path changed).`, exit 0 |
| Title guard (`main`'s copy) | `PR_TITLE=… pr-title.mjs` | `PR title ok`, exit 0 |
| Harness label (`main`'s copy) | `harness-change.mjs` | the two files, exit 0. The PR has the label `harness` |
| Env files, exists-only tests (`main`'s copy) | `no-env-files.sh`, `no-exists-only-tests.mjs` | `no tracked env file`; `107 checked, 0 refused` |
| Secrets | `gitleaks git . --log-opts=origin/main..HEAD` | 1 commit, no leaks |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | none |
| Merge result | `git merge-tree --write-tree origin/main c10a509` | `71a0f80…`, equal to the tested tree and the head's tree |
| CI on `c10a509` | `gh pr checks 78`; check runs of the commit | 22 of 22 `success` (below). CodeRabbit `skipped` |
| PR body | 29 lines; headings | `## Why`, `## What changed`, `## Scope`, `## Tradeoffs`, `## Blast Radius`, `## Verification`, in order. Every figure matches what I measured |

**CI jobs on `c10a509`**, each `completed success` (`09-check-runs.txt`): agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit. The logs I read (`10-ci-extracts.txt`):

- `unit`: the row test, the e2e label check and the admin check each `✔`, in `ℹ pass 99`.
- `plan-scope`: `Route: none needed`.
- `harness-change`: the two files.
- `pr-title`, `guards-selftest`, `docs-links`, `qa-scripts`: their pass lines.

The three guard jobs ran `main`'s copy (`guards: from the base commit 9d428a5…`). The agent guard refused none of my commands.

**CodeRabbit** has made no review of this head (`13-coderabbit-and-mounts.txt`). There are 0 reviews and 0 inline comments. Its check run reads `skipped: Review skipped: manual review required for this OSS repository`. Its comment still reads `Review limit reached`, last updated 23:39:48Z, twelve seconds after the author's `@coderabbitai review` at 23:39:36Z. There are no CodeRabbit findings to class.

### Every test file's feature, `main` → head

| `main` → head | Files |
| --- | --- |
| API platform → **Chat** | 2: `apps/api/src/modules/chat/chat.int.test.ts`, `apps/api/src/modules/chat/chat.service.test.ts` |
| unchanged | 117: API platform 14, Admin statistics 3, Auth and session slots 11, Catalog 7, Checkout and payment 5, Contracts 3, Database and seed 4, Demo sandboxes 6, Domain rules 1, Menu and demo entry 7, Orders 20, Other 22, Web shell and i18n 14 |

The other chat tests #77 added are filed where their files' features are. `schema.int.test.ts`'s `chat_messages_body_length` cases stay under Database and seed, beside every other CHECK. `apps/api/test/chat/matrix-rows.ts` runs inside `authz-matrix.int.test.ts`, under Auth and session slots, as the catalog and order rows do. The realtime gateway test's every-gateway event list stays under API platform. The body names the matrix case.

### PR 18's shape

| Path (PR 18-shaped) | `main` | Head |
| --- | --- | --- |
| `apps/web/src/features/chat/ChatDrawer.tsx`, `ChatDrawer.test.tsx` (customer drawer) | Web shell and i18n | **Chat** |
| `apps/web/src/features/admin/chat/AdminInbox.tsx`, `AdminInbox.test.tsx` | Menu and demo entry | **Chat** |
| `apps/web/src/features/admin/users/UsersPage.tsx` (an admin page with no row) | Menu and demo entry | Menu and demo entry, so the admin check fails it (H2) |
| `apps/api/src/modules/chatbot/x.test.ts`, `apps/web/src/features/chatter/x.test.ts` | API platform; Web shell and i18n | unchanged (the rows end in `/`) |

On #78's head, PR 18's own paths pass `main`'s scope guard with 0 outside the section and no harness file, so PR 18 needs no change to this harness file. This closes the gap that the last #76 review (6426459675, N2) called A5: `features/chat/` falling under Web shell and i18n with every check green.

### Breaks and mutations (`03-matrix.txt`, `11-breaks.txt`)

| # | Change | Command | Result |
| --- | --- | --- | --- |
| B1 | `const unused = 1;` in `index.js` (job `lint`) | `eslint allure/index.js --max-warnings 0` | exit 1, `'unused' is assigned a value but never used` |
| B2 | `featureFor(1)` in `index.test.js` (job `typecheck`) | `npm run typecheck -w @poke-life/config` | exit 2, `TS2345` |
| B3 | a new row double-quoted (job `lint`, Prettier) | `prettier --check` | exit 1 |
| M1 | all four rows gone (`main`'s map) | self-test | killed: `chat.service.test.ts` |
| D1 | `apps/api/src/modules/chat/` row deleted | self-test | killed: `AssertionError: apps/api/src/modules/chat/chat.service.test.ts` |
| D2 | `apps/api/test/chat/` row deleted | self-test | killed: `apps/api/test/chat/chat.int.test.ts` |
| D3 | `apps/web/src/features/chat/` row deleted | self-test | killed: `apps/web/src/features/chat/ChatDrawer.test.tsx` (Web shell and i18n) |
| D4 | `apps/web/src/features/admin/chat/` row deleted | self-test | killed: `AdminInbox.test.tsx` (Menu and demo entry); with PR 18's file, the admin check too |
| V1 | `admin/chat/` set to `Web shell and i18n` | self-test | killed, row test |
| V2 | every `Chat` renamed `Chats`, row test in step, PR 18's e2e label `Chat` | self-test | killed, e2e label check |
| V3 | prefix `admin/chats/`, PR 18's file present | self-test | killed, row test and admin check |
| V5 | `features/chat/` value `chat` | self-test | killed |
| V6 | `modules/chat/` value `API platform` | self-test | killed |
| V7 | trailing `/` dropped from `apps/api/src/modules/chat/` | self-test | survived, equivalent: no tracked or named path changes; only a sibling such as `modules/chatbot/` would. No rule asks for the slash, and `packages/domain/src/bowl` has none |
| V4 | the four rows moved to the end of the map | self-test | survived by design: the longest prefix wins in any order |
| V8 | `admin/chat/` row deleted and its row-test line set to Menu and demo entry, in step | self-test | green while no file exists under `admin/chat/`; killed by the admin check once PR 18's file does |
| V9 | #76's A3: catch-all, its pin and the `admin/chat/` line all moved to Web shell and i18n | self-test | survived, as on `main` (#76 review 6426459675, N2). Not this PR's. If PR 18 tried it, `main`'s plan-scope refuses the map unless it is named under `## Scope`, and harness-change labels it `harness` either way (T2, T3 in `12-pr18-guards.txt`) |

No test reads its expected value from the code under test: the row test's expectations are literals.

## Blockers

None.

## Should fix

None.

## Notes

**N1. PR 18's tests beside its three mount points will not read under Chat.** A test beside each mount point files as `featureFor` says (`13-coderabbit-and-mounts.txt`). `apps/web/src/app/Shell.test.tsx` and `apps/web/src/app/routes.test.tsx` go to Menu and demo entry, through the `apps/web/src/app/` row at `packages/config/allure/index.js:37`. `apps/web/src/features/admin/layout/AdminLayout.test.tsx` goes to Auth and session slots, through `:25`. Two of plan PR 18's unit checks naturally sit there: "the admin navigation links to the inbox", and "the customer's drawer does not render on `/admin/login` or on any page under `/admin`". The body says so under `## Tradeoffs`, the map works per file, and PR 18 may not edit it, so nothing changes here. This is for PR 18's review. If those results should read under Chat, they need a file under `features/chat/` or `features/admin/chat/`.

**N2. Three of the four new row-test lines name files that do not exist yet.** They are `packages/config/allure/index.test.js:55`, `:56` and `:57`, in a test titled "through a real test path". `main` already names five such paths (`:33`, `:35`, `:36`, `:47`, `:52`), and the body says which lines are named. The `apps/api/test/chat/` row at `index.js:32` covers no test file today, which the body also says. No change needed. PR 18's real file names could replace `:56` and `:57`.

## Not verified

- No Allure upload and no `scripts/qa/allure-run.sh` run (no upload in this review). The real reporter run wrote to a scratch folder only.
- `chat.int.test.ts`'s label comes from `featureFor`, not a reporter run: it needs a database, and I started none. It sits in the same folder, under the same base, as `chat.service.test.ts`, which the reporter run labelled `Chat`.
- `npm run test:int` and the e2e suite were not run locally. CI's `api` and `e2e` jobs passed on this head. No Playwright run carried a `Chat` label: the e2e check is a text check, and I ran that.
- PR 18's real files do not exist. I used placeholders of its shape.
- CodeRabbit made no review (above).

## The verdict record

```json
{
  "verdict": "pass",
  "commit": "c10a509b57b6b632b071eb0dc0c41d804b132509",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "PR 18's tests beside Shell.tsx, routes.tsx and AdminLayout.tsx will file under Menu and demo entry or Auth and session slots, not Chat",
      "evidence": [{ "file": "packages/config/allure/index.js", "line": 37 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Three of the four new row-test lines name files that do not exist yet, as five lines on main already do",
      "evidence": [{ "file": "packages/config/allure/index.test.js", "line": 55 }]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "Only packages/config/allure/index.js and index.test.js, both harness paths; main's plan-scope says Route: none needed, exit 0; harness-change lists both and the PR has the label harness"
    },
    "tests_added": {
      "result": "pass",
      "reason": "One row-test line per new row (index.test.js:54-57); deleting each row alone turns the self-test red on that row's line (D1-D4)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "The author's log and mine: the new lines against main's map 9 of 10, exit 1 (chat.service.test.ts is API platform); the head 10 of 10, exit 0"
    },
    "no_comments": {
      "result": "pass",
      "reason": "git diff origin/main...HEAD adds no line with //, /* or #"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks on the one commit: no leaks; no tracked env file; the body, the verification comment and the author's saved logs hold no private path, address or port"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "No plan live scenario for this harness PR; the featureFor table over all 119 tracked test files stands in: only the chat API's two test files move, to Chat"
    }
  }
}
```

Verdict: pass

