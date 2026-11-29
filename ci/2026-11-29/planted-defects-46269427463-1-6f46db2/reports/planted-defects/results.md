# planted defects (pr): 25/25 caught, 0 problems, 63 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p12-b1-prettier-checks-dist | 12 | `npm run build -w @poke-life/domain && npx prettier --check packages/domain` | CAUGHT | 1.1 | [warn] packages/domain/dist/assert-never.js |
| p12-b2-packages-resolve-dist-only | 12 | `npm test -w @poke-life/api` | CAUGHT | 1.1 | ::error file=/home/runner/work/poke-life/poke-life/apps/api/src/modules/config/config.test.ts,title=[unit] src/modules/config/config.test.ts > booting the API > exits non-zero and names JWT_SECRET whe |
| p12-build-missing-css | 12 | `npm run build -w @poke-life/web` | CAUGHT | 0.3 | [UNRESOLVED_IMPORT] Could not resolve './missing.css' in src/main.tsx |
| p12-lint-any-web | 12 | `npm run lint -w @poke-life/web` | CAUGHT | 1.9 | 2:18  error  Unexpected any. Specify a different type                                     @typescript-eslint/no-explicit-any |
| p12-lint-unused-var | 12 | `npm run lint -w @poke-life/domain` | CAUGHT | 1.8 | 5:7  error  'unusedPlanted' is assigned a value but never used  @typescript-eslint/no-unused-vars |
| p12-prettier-format | 12 | `npx prettier --check packages/domain/src` | CAUGHT | 0.4 | [warn] Code style issues found in the above file. Run Prettier with --write to fix. |
| p12-sf1-web-tests-resolve-dist | 12 | `npm test -w @poke-life/web` | CAUGHT | 0.5 | ::error file=/home/runner/work/poke-life/poke-life/apps/web/src/contracts.test.ts,title=src/contracts.test.ts,line=1,column=1::Error: Failed to resolve entry for package "@poke-life/contracts". The pa |
| p12-type-error-api | 12 | `npm run typecheck -w @poke-life/api` | CAUGHT | 1.7 | src/app.setup.ts(3,7): error TS2322: Type 'string' is not assignable to type 'number'. |
| p12-type-error-web | 12 | `npm run typecheck -w @poke-life/web` | CAUGHT | 1.0 | src/main.tsx(6,7): error TS2322: Type 'string' is not assignable to type 'number'. |
| p13-base-max-2 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 0.7 | Tests  1 failed \| 190 passed (191) |
| p13-cash-collected-dropped | 13 | `npm test -w @poke-life/domain` | CAUGHT | 0.7 | Tests  1 failed \| 190 passed (191) |
| p13-coverage-gate | 13 | `npm test -w @poke-life/domain` | CAUGHT | 0.7 | ERROR: Coverage for lines (87.03%) does not meet global threshold (95%) |
| p13-crunch-max-3 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 0.7 | Tests  1 failed \| 190 passed (191) |
| p13-fee-25000 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 0.7 | Tests  2 failed \| 189 passed (191) |
| p13-kcal-ignores-portions | 13 | `npm test -w @poke-life/domain` | CAUGHT | 0.7 | Tests  3 failed \| 188 passed (191) |
| p13-owner-cancels-preparing | 13 | `npm test -w @poke-life/domain` | CAUGHT | 0.7 | Tests  1 failed \| 190 passed (191) |
| p13-protein-max-3 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 0.7 | Tests  2 failed \| 189 passed (191) |
| p13-protein-min-0 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 0.7 | Tests  2 failed \| 189 passed (191) |
| p13-reason-flag-dropped | 13 | `npm test -w @poke-life/domain` | CAUGHT | 0.7 | Tests  1 failed \| 190 passed (191) |
| p13-sauce-max-3 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 0.7 | Tests  1 failed \| 190 passed (191) |
| p13-topping-max-4 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 0.7 | Tests  3 failed \| 188 passed (191) |
| p13-topping-max-6 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 0.7 | Tests  1 failed \| 190 passed (191) |
| p13-transition-flipped | 13 | `npm test -w @poke-life/domain` | CAUGHT | 0.7 | Tests  2 failed \| 189 passed (191) |
| p14-jwt-secret-optional | 14 | `npm test -w @poke-life/api` | CAUGHT | 30.6 | Tests  2 failed \| 4 passed (6) |
| p14-readyz-always-ok | 14 | `npm test -w @poke-life/api` | CAUGHT | 1.3 | Tests  1 failed \| 5 passed (6) |
