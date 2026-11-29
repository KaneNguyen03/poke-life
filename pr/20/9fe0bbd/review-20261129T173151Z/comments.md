## Comment 7256820354 at 2026-11-29T13:48:50Z

https://github.com/KaneNguyen03/poke-life/pull/20#issuecomment-7256820354

### Planted-defect runs (codebox host, `c` = this branch)

#### Full `pr` tier
# planted defects (pr): 25/25 caught, 0 problems, 142 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p12-b1-prettier-checks-dist | 12 | `npm run build -w @poke-life/domain && npx prettier --check packages/domain` | CAUGHT | 3.2 | [warn] packages/domain/dist/assert-never.js |
| p12-b2-packages-resolve-dist-only | 12 | `npm test -w @poke-life/api` | CAUGHT | 3.5 | + Error: Cannot find module '@poke-life/contracts': @poke-life/contracts cannot be resolved in file:///home/ubuntu/orca/workspaces/poke-life/harness-planted/apps/api/src/health/health.controller.ts |
| p12-build-missing-css | 12 | `npm run build -w @poke-life/web` | CAUGHT | 0.6 | [UNRESOLVED_IMPORT] Could not resolve './missing.css' in src/main.tsx |
| p12-lint-any-web | 12 | `npm run lint -w @poke-life/web` | CAUGHT | 6.4 | 2:18  error  Unexpected any. Specify a different type                                     @typescript-eslint/no-explicit-any |
| p12-lint-unused-var | 12 | `npm run lint -w @poke-life/domain` | CAUGHT | 5.6 | 5:7  error  'unusedPlanted' is assigned a value but never used  @typescript-eslint/no-unused-vars |
| p12-prettier-format | 12 | `npx prettier --check packages/domain/src` | CAUGHT | 1.1 | [warn] Code style issues found in the above file. Run Prettier with --write to fix. |
| p12-sf1-web-tests-resolve-dist | 12 | `npm test -w @poke-life/web` | CAUGHT | 1.0 | Error: Failed to resolve entry for package "@poke-life/contracts". The package may have incorrect main/module/exports specified in its package.json. |
| p12-type-error-api | 12 | `npm run typecheck -w @poke-life/api` | CAUGHT | 6.1 | src/app.setup.ts(3,7): error TS2322: Type 'string' is not assignable to type 'number'. |
| p12-type-error-web | 12 | `npm run typecheck -w @poke-life/web` | CAUGHT | 3.6 | src/main.tsx(6,7): error TS2322: Type 'string' is not assignable to type 'number'. |
| p13-base-max-2 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 2.3 | Tests  1 failed \| 190 passed (191) |
| p13-cash-collected-dropped | 13 | `npm test -w @poke-life/domain` | CAUGHT | 2.4 | Tests  1 failed \| 190 passed (191) |
| p13-coverage-gate | 13 | `npm test -w @poke-life/domain` | CAUGHT | 2.3 | ERROR: Coverage for lines (87.03%) does not meet global threshold (95%) |
| p13-crunch-max-3 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 2.5 | Tests  1 failed \| 190 passed (191) |
| p13-fee-25000 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 2.4 | Tests  2 failed \| 189 passed (191) |
| p13-kcal-ignores-portions | 13 | `npm test -w @poke-life/domain` | CAUGHT | 2.4 | Tests  3 failed \| 188 passed (191) |
| p13-owner-cancels-preparing | 13 | `npm test -w @poke-life/domain` | CAUGHT | 2.4 | Tests  1 failed \| 190 passed (191) |
| p13-protein-max-3 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 2.4 | Tests  2 failed \| 189 passed (191) |
| p13-protein-min-0 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 2.5 | Tests  2 failed \| 189 passed (191) |
| p13-reason-flag-dropped | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.5 | Tests  1 failed \| 190 passed (191) |
| p13-sauce-max-3 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 2.4 | Tests  1 failed \| 190 passed (191) |
| p13-topping-max-4 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 2.3 | Tests  3 failed \| 188 passed (191) |
| p13-topping-max-6 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 2.5 | Tests  1 failed \| 190 passed (191) |
| p13-transition-flipped | 13 | `npm test -w @poke-life/domain` | CAUGHT | 2.3 | Tests  2 failed \| 189 passed (191) |
| p14-jwt-secret-optional | 14 | `npm test -w @poke-life/api` | CAUGHT | 32.3 | Tests  2 failed \| 4 passed (6) |
| p14-readyz-always-ok | 14 | `npm test -w @poke-life/api` | CAUGHT | 4.9 | Tests  1 failed \| 5 passed (6) |

#### Database tier (local postgres:17, `scripts/docker.sh compose`)
# planted defects (db): 2/2 caught, 0 problems, 25 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p14-check-email-lowercase-dropped | 14 | `npm run test:int -w @poke-life/api` | CAUGHT | 8.5 | × rejects a row that breaks users_email_lowercase 16ms |
| p14-check-quantity-range-widened | 14 | `npm run test:int -w @poke-life/api` | CAUGHT | 8.3 | × rejects a row that breaks order_lines_quantity_range 37ms |

#### Weakened test: `describe.skip` on "quoteBowl category limits" (not pushed)
# planted defects (pr): 2/6 caught, 5 problems, 17 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p13-base-max-2 | 13 | `npm test -w @poke-life/domain` | SURVIVED | 2.4 |  |
| p13-crunch-max-3 | 13 | `npm test -w @poke-life/domain` | SURVIVED | 2.6 |  |
| p13-fee-25000 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 2.3 | Tests  2 failed \| 171 passed \| 18 skipped (191) |
| p13-sauce-max-3 | 13 | `npm test -w @poke-life/domain` | SURVIVED | 2.5 |  |
| p13-topping-max-4 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 2.3 | Tests  1 failed \| 172 passed \| 18 skipped (191) |
| p13-topping-max-6 | 13 | `npm test -w @poke-life/domain` | SURVIVED | 2.3 |  |
| working tree |  | `` | DIRTY |  | M packages/domain/src/bowl.test.ts |


