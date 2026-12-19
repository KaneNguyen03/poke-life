## Comment 7874846356 at 2026-12-19T21:16:06Z

https://github.com/KaneNguyen03/poke-life/pull/76#issuecomment-7874846356

### QA fixes for review 6426307048

Verification at `4153e81`. Logs: [qa-logs `pr/76/4153e81/fix-20261219T211515Z`](https://github.com/KaneNguyen03/poke-life/tree/0bb0e0b0086f43634f2b72286dcdec8f50f211d9/pr/76/4153e81/fix-20261219T211515Z)

| Finding | Status | Commit |
| --- | --- | --- |
| S1 the e2e label check reads too little | fixed | `4153e81` |
| S2 the catch-all row is pinned by nothing | fixed | `7cce915` |
| N1 the layout's two remaining splits | left (Note, as the review says: not this PR's) | n/a |
| N2 the body's catalog limit | body corrected (`## Tradeoffs`) | n/a |

**S1.** The check now reads every `.ts` file under `e2e/`, not only `*.spec.ts`. It fails when a file names Allure (`/allure/i`) anywhere but in a feature annotation it reads. A label the check does read must still be a `FEATURES` value. An `allure-js-commons` import therefore fails, whether it uses `feature()` or `label('feature', …)`, and so does an annotation in `e2e/fixtures.ts` with an unknown label. Every current mention of Allure under `e2e/` is one of the six readable annotations.

**S2.** I took the remedy that pins the catch-all row in the row test, under `apps/web/src/features/admin/page-without-a-row/Page.test.tsx` → Menu and demo entry. I chose it over "every admin file must match a longer key" because only the pin turns R15 red. Under the longer-key rule, deleting the catch-all alone changes nothing and stays green. With the pin, deleting the catch-all or giving it another feature fails the row test, and a new admin page with no row still fails the menu check. The map itself is unchanged.

**Red before, green after.** The command was `node --test --test-name-pattern='every row|e2e|admin page' allure/index.test.js` in `packages/config`. Each break was undone after its run, and the tree was clean at the end (`red.sh`, `summary-before.txt`, `summary-after.txt`).

| # | Break | `a8f501c` | `4153e81` | Caught by |
| --- | --- | --- | --- | --- |
| R7 | new spec, `await feature('Admin users')` from `allure-js-commons` | exit 0 | **exit 1** | "e2e/zz-users.spec.ts names Allure outside a feature annotation this test reads" |
| R8 | new spec, `allure.label('feature', 'Admin users')` | exit 0 | **exit 1** | the same message |
| R9 | annotation `Admin users` added to `e2e/fixtures.ts` | exit 0 | **exit 1** | `[ { file: 'e2e/fixtures.ts', label: 'Admin users' } ]` |
| R15 | `admin/` catch-all row deleted | exit 0 | **exit 1** | row test: the pin maps to Web shell and i18n |
| R16 | R15, then a new `admin/users/` page with no row | exit 0 | **exit 1** | the same |
| R17 | catch-all set to Web shell and i18n, then a new `admin/chat/` page with no row | exit 0 | **exit 1** | the same |

I also replayed the reviewer's own `tools/red.sh`, R0 to R16, on `4153e81`, with only the clone and output paths and the test filter changed. All 17 exit 1 (`reviewer-red/summary.txt`), so none of the breaks that were caught before got through.

**Map self-test** (`node --test allure/index.test.js`): 10 tests, 10 pass, exit 0. The two checks were rewritten, not added. `npm test -w @poke-life/config` passes 99 of 99, exit 0.

**Local checks:**
- `npm run lint`: exit 0
- `npm run typecheck -w @poke-life/config`: exit 0
- `node scripts/guards/guards.test.mjs`: 90/90, exit 0
- `doc-links.mjs`: exit 0
- `no-exists-only-tests.mjs`: exit 0
- `plan-scope --title … --body-file` (the new body): exit 0, "Route: none needed (no product path changed)"
- `pr-title`: exit 0
- `harness-change`: exit 0, the 2 files
- No added line holds a comment.

**CI on `4153e81`, every job green:**
- [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/50539844191): api, audit, build, e2e, lint, migrate-diff, typecheck, unit (it runs the three map checks)
- [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/50539844244): guards-selftest, harness-change, plan-scope, pr-title, secret-scan
- [planted-defects](https://github.com/KaneNguyen03/poke-life/actions/runs/50539844145): planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, review-scorer-selftest
- [docs](https://github.com/KaneNguyen03/poke-life/actions/runs/50539844183): docs-links
- [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/50539844159): qa-scripts
- [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/50539844210): defect-register
- [agent-guard](https://github.com/KaneNguyen03/poke-life/actions/runs/50539844178): agent-guard

A second pr-guards run on this head, [50539844264](https://github.com/KaneNguyen03/poke-life/actions/runs/50539844264), shows as cancelled. The push and the body edit started two runs in the same second, and the workflow's `cancel-in-progress` cancelled one of them. The run that finished, 50539844244, read the updated body and passed. Nothing was re-run.

The CodeRabbit check reads "skipping" on this head. My earlier comment said CodeRabbit skipped the PR; as the review notes, it did post a summary after a request, with no actionable comments.

**Not verified:** I did not run the full `npm test`, `npm run build` or `test:int` locally, on a shared two-core host. CI's unit, build, api and e2e jobs passed on `4153e81`. No Allure upload ran.


## Comment 7874857156 at 2026-12-19T21:16:53Z

https://github.com/KaneNguyen03/poke-life/pull/76#issuecomment-7874857156

@coderabbitai review

