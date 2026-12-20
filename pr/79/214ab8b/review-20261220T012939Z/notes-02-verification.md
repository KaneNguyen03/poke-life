# PR 79 notes, part 2: verification (scratch clone of 214ab8b merged with main = 214ab8b, tree 3fd8ee5)

| Check | Command | Result |
|---|---|---|
| install | npm ci | exit 0 (518 packages; 4 install-script warnings, same lockfile) |
| lint | npm run lint | exit 0, 81 s |
| typecheck | npm run typecheck | exit 0, 34 s |
| unit | npm test | exit 0: web 587/587 (47 files), domain 191, api 117 + 18, contracts 11, config 99 |
| build | npm run build | exit 0; ChatInbox is its own 2.51 kB chunk |
| lint after build | npm run lint | (pending) |
| scope | node scripts/guards/plan-scope.mjs --pr 79 | exit 0, route plan PR 18, 8 outside, all explained |
| title | node scripts/guards/pr-title.mjs --title "feat(chat): customer drawer and admin inbox" | exit 0; break "feat(chat): Customer drawer." exit 1 |
| guards self-test | node scripts/guards/guards.test.mjs | 90/90, exit 0 |
| exists-only | node scripts/guards/no-exists-only-tests.mjs | 111 checked, 0 refused, exit 0 |
| gitleaks | gitleaks git . --log-opts=origin/main..HEAD --redact | 9 commits, no leaks, exit 0 |
| comments | git diff -U0 origin/main...HEAD, grep for // /* */ * # | 3 hits, all doc comments on exported APIs (realtime.ts Subscriber.onConnect, emitWithAck; e2e/fixtures.ts openLiveOrder) |
| merge commit | git diff --name-only ec47e0d 214ab8b | only packages/config/allure/index.js and index.test.js; 0 overlap with the 20 PR files; PR files identical to ec47e0d |
| merge tree | git merge-tree --write-tree origin/main 214ab8b | 3fd8ee5 = tree of 214ab8b |
| private details | scan of the 9 commits (messages + added lines) and the 42 author files under qa-logs pr/79/ | commits: 0; logs: 4 `Datasource` lines, each already `<masked>` |
| CI | gh pr checks 79 | every job pass on 214ab8b (CI, pr-guards, planted-defects, agent-guard, qa-scripts runs all headSha 214ab8b); e2e 20 passed no retry; unit counts match; CodeRabbit pending |

Note: playwright.config.ts has retries: 1 in CI; the CI e2e log shows "20 passed", no "flaky".
| lint after build | npm run lint | exit 0, 75 s |
| db reset | npm run db:reset | exit 0 |
| integration | npm run test:int -w @poke-life/api | 30 files, 299/299, exit 0 |
| e2e, whole suite | npm run test:e2e (builds, resets) | 20 passed (1.1 m), exit 0, load 3.9 before |
| e2e chat x3 | npx playwright test e2e/chat.spec.ts | 1 passed each (8.4 s, 9.1 s, 9.6 s), exit 0 x3 |
