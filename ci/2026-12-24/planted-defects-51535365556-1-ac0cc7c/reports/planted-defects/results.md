# planted defects (pr): 38/74 caught, 36 problems, 480 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p12-api-test-assertion-fails | 12 | `npm test -w @poke-life/api` | CAUGHT | 10.4 | FAIL  \|unit\| src/health/health.controller.test.ts > health without a database > GET /healthz returns 200 with status ok |
| p12-b1-prettier-checks-dist | 12 | `npm run build -w @poke-life/domain && npx prettier --check packages/domain` | CAUGHT | 1.7 | [warn] packages/domain/dist/assert-never.js |
| p12-b2-packages-resolve-dist-only | 12 | `npm run typecheck -w @poke-life/api` | CAUGHT | 5.2 | prisma/seed/orders.ts(2,34): error TS2307: Cannot find module '@poke-life/contracts' or its corresponding type declarations. |
| p12-build-missing-css | 12 | `npm run build -w @poke-life/web` | CAUGHT | 0.4 | [UNRESOLVED_IMPORT] Could not resolve './missing.css' in src/main.tsx |
| p12-build-type-error-api-main | 12 | `npm run build -w @poke-life/contracts -w @poke-life/domain && npm run build -w @poke-life/api` | CAUGHT | 5.3 | src/main.ts(8,9): error TS2322: Type 'string' is not assignable to type 'number'. |
| p12-domain-test-assertion-fails | 12 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p12-lint-any-web | 12 | `npm run lint -w @poke-life/web` | CAUGHT | 15.3 | 7:18  error  Unexpected any. Specify a different type                                     @typescript-eslint/no-explicit-any |
| p12-lint-unused-var | 12 | `npm run lint -w @poke-life/domain` | CAUGHT | 2.7 | 5:7  error  'unusedPlanted' is assigned a value but never used  @typescript-eslint/no-unused-vars |
| p12-prettier-ci-workflow | 12 | `npx prettier --check .github/workflows/ci.yml` | CAUGHT | 0.4 | [warn] .github/workflows/ci.yml |
| p12-prettier-format | 12 | `npx prettier --check packages/domain/src` | CAUGHT | 0.7 | [warn] packages/domain/src/index.ts |
| p12-sf1-web-tests-resolve-dist | 12 | `npm test -w @poke-life/web` | CAUGHT | 4.3 | Error: Failed to resolve entry for package "@poke-life/contracts". The package may have incorrect main/module/exports specified in its package.json. |
| p12-type-error-api | 12 | `npm run typecheck -w @poke-life/api` | CAUGHT | 5.4 | src/app.setup.ts(6,7): error TS2322: Type 'string' is not assignable to type 'number'. |
| p12-type-error-web | 12 | `npm run typecheck -w @poke-life/web` | CAUGHT | 4.9 | src/main.tsx(5,7): error TS2322: Type 'string' is not assignable to type 'number'. |
| p13-base-max-2 | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-cash-collected-dropped | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-coverage-gate | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-crunch-max-1 | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-crunch-max-3 | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-crunch-min-1 | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-decline-becomes-void | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-duplicate-counted-twice | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-fee-25000 | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-fee-ignores-rules | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-initial-status-swapped | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-kcal-caps-portions-at-3 | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-kcal-ignores-portions | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-kcal-off-by-one | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-kcal-skips-unknown-id | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-kcal-sum-starts-at-1 | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-kcal-unknown-id-is-zero | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-owner-cancels-preparing | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-portion-integer-check-removed | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-portion-max-plus-one | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-portion-min-0 | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-price-ignores-portions | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-protein-max-3 | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-protein-min-0 | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-quote-kcal-first-item-only | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-quote-kcal-zero | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-reason-flag-dropped | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-refund-becomes-void | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-sauce-max-3 | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-sauce-min-0 | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-system-placing-given-to-admin | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-topping-max-4 | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-topping-max-6 | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-transition-flipped | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p13-unavailable-allowed | 13 | `npm test -w @poke-life/domain` | BASELINE_FAILS |  | its check fails on the clean tree |
| p14-database-url-default | 14 | `npm test -w @poke-life/api -- src/modules/config -t parseEnv` | CAUGHT | 5.4 | FAIL  \|unit\| src/modules/config/config.test.ts > parseEnv > names every missing variable |
| p14-jwt-secret-default | 14 | `npm test -w @poke-life/api -- src/modules/config -t parseEnv` | CAUGHT | 5.4 | FAIL  \|unit\| src/modules/config/config.test.ts > parseEnv > names every missing variable |
| p14-jwt-secret-optional | 14 | `npm test -w @poke-life/api -- src/modules/config -t parseEnv` | CAUGHT | 5.4 | FAIL  \|unit\| src/modules/config/config.test.ts > parseEnv > names every missing variable |
| p14-readyz-always-ok | 14 | `npm test -w @poke-life/api` | CAUGHT | 10.7 | FAIL  \|unit\| src/health/health.controller.test.ts > health without a database > GET /readyz returns 503 when the database does not answer |
| p62-lint-common-imports-module | 62 | `npm run lint` | CAUGHT | 33.8 | 1:8  error  src/common may not import a module ("orders")  poke/module-boundaries |
| p62-lint-module-edge-orders-users | 62 | `npm run lint` | CAUGHT | 33.7 | 4:8  error  Module "orders" may not import module "users" (design §6.6)  poke/module-boundaries |
| p62-lint-pure-contracts-imports-node-fs | 62 | `npm run lint` | CAUGHT | 33.7 | 2:8  error  packages/contracts may import only its own files and zod, not "node:fs"  poke/pure-imports |
| p62-lint-pure-domain-imports-node-fs | 62 | `npm run lint` | CAUGHT | 33.6 | 1:8  error  packages/domain may import only its own files and no package, not "node:fs"  poke/pure-imports |
| p65-lint-module-edges-every-folder | 65 | `npm run lint` | CAUGHT | 33.7 | 2:8  error  src/common may not import a module ("orders")  poke/module-boundaries |
| p72-lint-module-edge-ai | 72 | `npm run lint` | CAUGHT | 33.4 | 2:8  error  Module "ai" may not import module "orders" (design §6.6)  poke/module-boundaries |
| p72-lint-module-edge-chat | 72 | `npm run lint` | CAUGHT | 33.6 | 2:8  error  Module "chat" may not import module "orders" (design §6.6)  poke/module-boundaries |
| p72-lint-module-edge-stats | 72 | `npm run lint` | CAUGHT | 33.6 | 3:8  error  Module "stats" may not import module "users" (design §6.6)  poke/module-boundaries |
| p85-suggest-card-unknown-item | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 1.1 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > offers no card that names an ingredient the page does not know, and counts only the cards it offers |
| p85-suggest-row-always-english | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 1.2 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > on a page in vi, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, |
| p85-suggest-row-drops-portions | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 1.1 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > on a page in en, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, |
| p85-suggest-row-first-card-items | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 1.1 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > on a page in en, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, |
| p85-suggest-row-next-card-items | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 1.1 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > on a page in en, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, |
| p85-suggest-row-portions-on-next-item | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 1.1 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > on a page in en, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, |
| p85-suggest-row-reversed | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 1.1 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > on a page in en, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, |
| p85-suggest-row-shows-times-one | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 1.1 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > on a page in en, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, |
| p85-suggest-status-hidden-when-closed | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 1.0 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > says each answer in one status region, and keeps that region outside every hidden element when the panel closes, so an ans |
| p87-suggest-body-layout-when-closed | 87 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 1.1 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > shows nothing of its body in a closed panel: the body adds no box, and the status region is visually hidden before and aft |
| p87-suggest-form-shown-when-closed | 87 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 1.1 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > says each answer in one status region, and keeps that region outside every hidden element when the panel closes, so an ans |
| p87-suggest-row-asked-language | 87 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 1.1 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > on a page in en, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, |
| p87-suggest-row-sorted-by-id | 87 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 1.1 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > on a page in en, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, |
| p87-suggest-status-look-when-closed | 87 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 1.1 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > shows nothing of its body in a closed panel: the body adds no box, and the status region is visually hidden before and aft |
