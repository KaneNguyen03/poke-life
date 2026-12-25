# planted defects (pr): 82/82 caught, 0 problems, 543 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p12-api-test-assertion-fails | 12 | `npm test -w @poke-life/api` | CAUGHT | 13.2 | FAIL  \|unit\| src/health/health.controller.test.ts > health without a database > GET /healthz returns 200 with status ok |
| p12-b1-prettier-checks-dist | 12 | `npm run build -w @poke-life/domain && npx prettier --check packages/domain` | CAUGHT | 1.3 | [warn] packages/domain/dist/assert-never.js |
| p12-b2-packages-resolve-dist-only | 12 | `npm run typecheck -w @poke-life/api` | CAUGHT | 4.2 | prisma/seed/orders.ts(2,34): error TS2307: Cannot find module '@poke-life/contracts' or its corresponding type declarations. |
| p12-build-missing-css | 12 | `npm run build -w @poke-life/web` | CAUGHT | 0.3 | [UNRESOLVED_IMPORT] Could not resolve './missing.css' in src/main.tsx |
| p12-build-type-error-api-main | 12 | `npm run build -w @poke-life/contracts -w @poke-life/domain && npm run build -w @poke-life/api` | CAUGHT | 4.2 | src/main.ts(8,9): error TS2322: Type 'string' is not assignable to type 'number'. |
| p12-domain-test-assertion-fails | 12 | `npm test -w @poke-life/domain` | CAUGHT | 3.2 | FAIL  src/assert-never.test.ts > assertNever > throws with the unexpected value in the message |
| p12-lint-any-web | 12 | `npm run lint -w @poke-life/web` | CAUGHT | 12.1 | 7:18  error  Unexpected any. Specify a different type                                     @typescript-eslint/no-explicit-any |
| p12-lint-unused-var | 12 | `npm run lint -w @poke-life/domain` | CAUGHT | 2.2 | 5:7  error  'unusedPlanted' is assigned a value but never used  @typescript-eslint/no-unused-vars |
| p12-prettier-ci-workflow | 12 | `npx prettier --check .github/workflows/ci.yml` | CAUGHT | 0.3 | [warn] .github/workflows/ci.yml |
| p12-prettier-format | 12 | `npx prettier --check packages/domain/src` | CAUGHT | 0.5 | [warn] packages/domain/src/index.ts |
| p12-sf1-web-tests-resolve-dist | 12 | `npm test -w @poke-life/web` | CAUGHT | 3.4 | Error: Failed to resolve entry for package "@poke-life/contracts". The package may have incorrect main/module/exports specified in its package.json. |
| p12-type-error-api | 12 | `npm run typecheck -w @poke-life/api` | CAUGHT | 4.2 | src/app.setup.ts(6,7): error TS2322: Type 'string' is not assignable to type 'number'. |
| p12-type-error-web | 12 | `npm run typecheck -w @poke-life/web` | CAUGHT | 3.7 | src/main.tsx(5,7): error TS2322: Type 'string' is not assignable to type 'number'. |
| p13-base-max-2 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.1 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > BASE: 1 + 1 is TOO_MANY |
| p13-cash-collected-dropped | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.1 | FAIL  src/payment-status.test.ts > nextPaymentStatus: every status × event > PENDING on CASH_COLLECTED → SUCCEEDED |
| p13-coverage-gate | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.0 | ERROR: Coverage for lines (94.53%) does not meet global threshold (95%) |
| p13-crunch-max-1 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.2 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > CRUNCH: 2 is allowed |
| p13-crunch-max-3 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.1 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > CRUNCH: 2 + 1 is TOO_MANY |
| p13-crunch-min-1 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.1 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > CRUNCH: 0 is allowed |
| p13-decline-becomes-void | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.0 | FAIL  src/payment-status.test.ts > nextPaymentStatus: every status × event > PENDING on CARD_DECLINED → FAILED |
| p13-duplicate-counted-twice | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.0 | FAIL  src/bowl.test.ts > quoteBowl > rejects unknown, unavailable and duplicated ingredients |
| p13-fee-25000 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.0 | FAIL  src/bowl.test.ts > quoteBowl > prices the plan bowl: 705 kcal, fee + Σ price × portions |
| p13-fee-ignores-rules | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.1 | FAIL  src/bowl.test.ts > quoteBowl > uses the rules passed in |
| p13-initial-status-swapped | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.0 | FAIL  src/order-status.test.ts > initialOrderStatus > starts a card order awaiting payment and a cash order placed |
| p13-kcal-caps-portions-at-3 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.0 | FAIL  src/bowl.test.ts > bowlKcal > totals a recipe that breaks order-time rules: unavailable, and above maxPortions |
| p13-kcal-ignores-portions | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.2 | FAIL  src/bowl.test.ts > bowlKcal > totals a recipe that breaks order-time rules: unavailable, and above maxPortions |
| p13-kcal-off-by-one | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.8 | FAIL  src/bowl.test.ts > bowlKcal > is 0 for no items |
| p13-kcal-skips-unknown-id | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.1 | FAIL  src/bowl.test.ts > bowlKcal > throws on an id missing from the catalog |
| p13-kcal-sum-starts-at-1 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.2 | FAIL  src/bowl.test.ts > bowlKcal > is 0 for no items |
| p13-kcal-unknown-id-is-zero | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.1 | FAIL  src/bowl.test.ts > bowlKcal > throws on an id missing from the catalog |
| p13-owner-cancels-preparing | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.1 | FAIL  src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors [v1:D5] > PREPARING → CANCELLED by owner: allowed=false |
| p13-portion-integer-check-removed | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.0 | FAIL  src/bowl.test.ts > quoteBowl > rejects 1.5 portions |
| p13-portion-max-plus-one | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.1 | FAIL  src/bowl.test.ts > quoteBowl > rejects 4 portions |
| p13-portion-min-0 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.0 | FAIL  src/bowl.test.ts > quoteBowl > rejects 0 portions |
| p13-price-ignores-portions | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.0 | FAIL  src/bowl.test.ts > quoteBowl > prices the plan bowl: 705 kcal, fee + Σ price × portions |
| p13-protein-max-3 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.1 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > PROTEIN: 2 + 1 is TOO_MANY |
| p13-protein-min-0 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.7 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > PROTEIN: 1 - 1 is TOO_FEW |
| p13-quote-kcal-first-item-only | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.1 | FAIL  src/bowl.test.ts > quoteBowl properties > does not depend on the order of the selection |
| p13-quote-kcal-zero | 13 | `npm test -w @poke-life/domain` | CAUGHT | 1.1 | FAIL  src/bowl.test.ts > quoteBowl > prices the plan bowl: 705 kcal, fee + Σ price × portions |
| p13-reason-flag-dropped | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.2 | FAIL  src/order-status.test.ts > transitionRequiresReason > requires a reason only for the failed-delivery cancel |
| p13-refund-becomes-void | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.1 | FAIL  src/payment-status.test.ts > nextPaymentStatus: every status × event > SUCCEEDED on ORDER_CANCELLED → REFUNDED |
| p13-sauce-max-3 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.3 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > SAUCE: 2 + 1 is TOO_MANY |
| p13-sauce-min-0 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.2 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > SAUCE: 1 - 1 is TOO_FEW |
| p13-system-placing-given-to-admin | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.4 | FAIL  src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors [v1:D5] > AWAITING_PAYMENT → PLACED by admin: allowed=false |
| p13-topping-max-4 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.0 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > TOPPING: 5 is allowed |
| p13-topping-max-6 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.4 | FAIL  src/bowl.test.ts > quoteBowl category limits (design §5.3) > TOPPING: 5 + 1 is TOO_MANY |
| p13-transition-flipped | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.2 | FAIL  src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors [v1:D5] > PLACED → PREPARING by admin: allowed=true |
| p13-unavailable-allowed | 13 | `npm test -w @poke-life/domain` | CAUGHT | 3.2 | FAIL  src/bowl.test.ts > quoteBowl > rejects unknown, unavailable and duplicated ingredients |
| p14-database-url-default | 14 | `npm test -w @poke-life/api -- src/modules/config -t parseEnv` | CAUGHT | 4.8 | FAIL  \|unit\| src/modules/config/config.test.ts > parseEnv > names every missing variable |
| p14-jwt-secret-default | 14 | `npm test -w @poke-life/api -- src/modules/config -t parseEnv` | CAUGHT | 4.7 | FAIL  \|unit\| src/modules/config/config.test.ts > parseEnv > names every missing variable |
| p14-jwt-secret-optional | 14 | `npm test -w @poke-life/api -- src/modules/config -t parseEnv` | CAUGHT | 4.8 | FAIL  \|unit\| src/modules/config/config.test.ts > parseEnv > names every missing variable |
| p14-readyz-always-ok | 14 | `npm test -w @poke-life/api` | CAUGHT | 13.5 | FAIL  \|unit\| src/health/health.controller.test.ts > health without a database > GET /readyz returns 503 when the database does not answer |
| p62-lint-common-imports-module | 62 | `npm run lint` | CAUGHT | 27.7 | 1:8  error  src/common may not import a module ("orders")  poke/module-boundaries |
| p62-lint-module-edge-orders-users | 62 | `npm run lint` | CAUGHT | 27.1 | 4:8  error  Module "orders" may not import module "users" (design §6.6)  poke/module-boundaries |
| p62-lint-pure-contracts-imports-node-fs | 62 | `npm run lint` | CAUGHT | 27.1 | 2:8  error  packages/contracts may import only its own files and zod, not "node:fs"  poke/pure-imports |
| p62-lint-pure-domain-imports-node-fs | 62 | `npm run lint` | CAUGHT | 27.8 | 1:8  error  packages/domain may import only its own files and no package, not "node:fs"  poke/pure-imports |
| p65-lint-module-edges-every-folder | 65 | `npm run lint` | CAUGHT | 27.9 | 2:8  error  src/common may not import a module ("orders")  poke/module-boundaries |
| p72-lint-module-edge-ai | 72 | `npm run lint` | CAUGHT | 27.7 | 2:8  error  Module "ai" may not import module "orders" (design §6.6)  poke/module-boundaries |
| p72-lint-module-edge-chat | 72 | `npm run lint` | CAUGHT | 27.7 | 2:8  error  Module "chat" may not import module "orders" (design §6.6)  poke/module-boundaries |
| p72-lint-module-edge-ops | 72 | `npm run lint` | CAUGHT | 28.3 | 2:8  error  Module "ops" may not import module "orders" (design §6.6)  poke/module-boundaries |
| p72-lint-module-edge-stats | 72 | `npm run lint` | CAUGHT | 28.2 | 3:8  error  Module "stats" may not import module "users" (design §6.6)  poke/module-boundaries |
| p85-suggest-card-unknown-item | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 0.8 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > offers no card that names an ingredient the page does not know, and counts only the cards it offers |
| p85-suggest-row-always-english | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 0.8 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > on a page in vi, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, |
| p85-suggest-row-drops-portions | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 0.8 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > on a page in en, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, |
| p85-suggest-row-first-card-items | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 0.9 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > on a page in en, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, |
| p85-suggest-row-next-card-items | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 0.9 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > on a page in en, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, |
| p85-suggest-row-portions-on-next-item | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 0.9 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > on a page in en, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, |
| p85-suggest-row-reversed | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 0.9 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > on a page in en, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, |
| p85-suggest-row-shows-times-one | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 0.8 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > on a page in en, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, |
| p85-suggest-status-hidden-when-closed | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 0.9 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > says each answer in one status region, and keeps that region outside every hidden element when the panel closes, so an ans |
| p87-suggest-body-layout-when-closed | 87 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 0.9 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > shows nothing of its body in a closed panel: the body adds no box, and the status region is visually hidden before and aft |
| p87-suggest-form-shown-when-closed | 87 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 0.8 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > says each answer in one status region, and keeps that region outside every hidden element when the panel closes, so an ans |
| p87-suggest-row-asked-language | 87 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 0.9 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > on a page in en, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, |
| p87-suggest-row-sorted-by-id | 87 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 0.9 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > on a page in en, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, |
| p87-suggest-status-look-when-closed | 87 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 0.9 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > shows nothing of its body in a closed panel: the body adds no box, and the status region is visually hidden before and aft |
| p88-compose-no-ip-range | 88 | `node --test --test-reporter=spec --test-name-pattern="gives other containers addresses from 10.88.0.128/25 only, so none can take 10.88.0.10, and keeps the gateway at 10.88.0.1" infra/test/deploy.test.mjs` | CAUGHT | 0.2 | ✖ gives other containers addresses from 10.88.0.128/25 only, so none can take 10.88.0.10, and keeps the gateway at 10.88.0.1 (91.575219ms) |
| p88-deploy-no-lock | 88 | `node --test --test-reporter=spec --test-name-pattern="refuses to start, and touches nothing, while another infra/deploy.sh runs in the same checkout" infra/test/deploy.test.mjs` | CAUGHT | 0.5 | ✖ refuses to start, and touches nothing, while another infra/deploy.sh runs in the same checkout (442.008162ms) |
| p88-deploy-padded-key | 88 | `node --test --test-reporter=spec --test-name-pattern="refuses ANTHROPIC_API_KEY set to a published value padded with spaces inside quotes, which the API trims" infra/test/deploy.test.mjs` | CAUGHT | 0.2 | ✖ refuses ANTHROPIC_API_KEY set to a published value padded with spaces inside quotes, which the API trims (136.504841ms) |
| p88-deploy-restore-second-signal | 88 | `node --test --test-reporter=spec --test-name-pattern="finishes the restore when a second SIGINT reaches its process group during it" infra/test/deploy.test.mjs` | CAUGHT | 0.2 | ✖ finishes the restore when a second SIGINT reaches its process group during it (118.627259ms) |
| p88-deploy-signal-after-ready | 88 | `node --test --test-reporter=spec --test-name-pattern="neither restores nor stops the tunnel start on a signal that lands after readiness" infra/test/deploy.test.mjs` | CAUGHT | 1.7 | ✖ neither restores nor stops the tunnel start on a signal that lands after readiness (1580.669923ms) |
| p88-deploy-signal-status | 88 | `node --test --test-reporter=spec --test-name-pattern="says a single SIGINT interrupted it when compose answers the signal itself and exits 130, also when it started with SIGINT ignored, as a background job of a script does" infra/test/deploy.test.mjs` | CAUGHT | 0.2 | ✖ says a single SIGINT interrupted it when compose answers the signal itself and exits 130, also when it started with SIGINT ignored, as a background job of a script does (72.800654ms) |
| p88-deploy-traps-after-migration | 88 | `node --test --test-reporter=spec --test-name-pattern="restores the previous tag, and says so, on SIGTERM during the migration" infra/test/deploy.test.mjs` | CAUGHT | 0.2 | ✖ restores the previous tag, and says so, on SIGTERM during the migration (64.701368ms) |

- p88-compose-no-ip-range: new in this change
- p88-deploy-no-lock: new in this change
- p88-deploy-padded-key: new in this change
- p88-deploy-restore-second-signal: new in this change
- p88-deploy-signal-after-ready: new in this change
- p88-deploy-signal-status: new in this change
- p88-deploy-traps-after-migration: new in this change
