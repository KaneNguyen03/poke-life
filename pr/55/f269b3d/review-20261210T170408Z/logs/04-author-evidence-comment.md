## Evidence: the rules enforced by nothing, the module table, the config

Every change below was made on `fb72dab` in a scratch clone made with `scripts/qa/scratch.sh`, and none was pushed. Commands ran from the clone's root; exit codes are as printed. Gap numbers refer to `docs/architecture.md`, "Rules enforced by nothing today".

### Round 1: gaps 1, 5, 6 and 8

<details><summary>Diff (4 files)</summary>

```diff
diff --git a/apps/api/src/health/health.module.ts b/apps/api/src/health/health.module.ts
index 841d19f3..d91a5821 100644
--- a/apps/api/src/health/health.module.ts
+++ b/apps/api/src/health/health.module.ts
@@ -1,6 +1,7 @@
 import { Module } from '@nestjs/common';
+import { OrdersModule } from '../modules/orders/orders.module.js';
 import { PrismaModule } from '../modules/prisma/prisma.module.js';
 import { HealthController } from './health.controller.js';
 
-@Module({ imports: [PrismaModule], controllers: [HealthController] })
+@Module({ imports: [PrismaModule, OrdersModule], controllers: [HealthController] })
 export class HealthModule {}
diff --git a/apps/api/src/modules/payments/payments.service.ts b/apps/api/src/modules/payments/payments.service.ts
index feb2f8f8..e12b3d14 100644
--- a/apps/api/src/modules/payments/payments.service.ts
+++ b/apps/api/src/modules/payments/payments.service.ts
@@ -32,6 +32,10 @@ export class PaymentsService {
     if (!payment) throw new AppError('NOT_FOUND', 'No such order.');
     if (payment.method !== 'SIMULATED_CARD' || payment.status !== 'PENDING')
       throw new AppError('ORDER_INVALID_TRANSITION', 'This order has no card payment to make.');
+    await this.prisma.order.updateMany({
+      where: { id: orderId, userId: actor.userId },
+      data: { updatedAt: new Date() },
+    });
     return this.orders.applyEvent({
       orderId,
       ...OUTCOMES[outcome],
diff --git a/apps/web/src/features/orders/order-live.ts b/apps/web/src/features/orders/order-live.ts
index ed1d1ce7..aef2b920 100644
--- a/apps/web/src/features/orders/order-live.ts
+++ b/apps/web/src/features/orders/order-live.ts
@@ -23,7 +23,11 @@ export function followOrder(
   };
   return subscribe(client, ORDER_UPDATED, orderUpdatedSchema, {
     onEvent: (update) => {
-      if (update.id === orderId) fetchAgain();
+      if (update.id !== orderId) return;
+      queryClient.setQueryData(order.queryKey, (old) =>
+        old ? { ...old, status: update.status } : old,
+      );
+      fetchAgain();
     },
     onConnect: fetchAgain,
   });
diff --git a/packages/domain/src/bowl.ts b/packages/domain/src/bowl.ts
index 99fe8fc6..b9ac47a2 100644
--- a/packages/domain/src/bowl.ts
+++ b/packages/domain/src/bowl.ts
@@ -1,3 +1,7 @@
+import type { Type } from '@nestjs/common';
+
+export type BowlRuleClass = Type<unknown>;
+
 /** Ingredient categories, as in the `IngredientCategory` enum of the schema. */
 export const INGREDIENT_CATEGORIES = ['BASE', 'PROTEIN', 'TOPPING', 'SAUCE', 'CRUNCH'] as const;
 export type IngredientCategory = (typeof INGREDIENT_CATEGORIES)[number];
```

</details>

| Check | Exit | Output |
| --- | --- | --- |
| `npm run lint` (all workspaces, e2e, `prettier --check .`) | 0 | All matched files use Prettier code style |
| `npm run typecheck` | 0 | |
| `npm test` (domain with its 95 % gate) | 0 | contracts 11, domain 191, web 116, API unit 238; node:test 22 and 18 |
| `npm run test:e2e` (build, `db:reset`, Playwright) | 0 | 12 passed |
| `npm run test:int` | 0 | 27 files, 267 tests (`authz-matrix.int.test.ts` and `payments.*.int.test.ts` among them) |
| `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` | 0 | No difference detected |
| `plan-scope.mjs --title "fix(api): demo four rule breaks"` with a `## Scope` naming the 4 files | 0 | Route: fix between plan PRs. 4 changed |
| `pr-title.mjs`, `no-exists-only-tests.mjs`, `v1-checks.mjs`, gitleaks over the commit | 0, 0, 0, 0 | 81 test files checked, 0 refused; 8/8 hold; no leaks |
| `evals/planted/run.mjs --only` the 28 cases whose patch touches a changed file | 0 | 28 CAUGHT |

### Round 2: gaps 2, 3, 7, 11, 12 and 13

<details><summary>Diff (7 files)</summary>

```diff
diff --git a/apps/api/src/modules/catalog/catalog.service.ts b/apps/api/src/modules/catalog/catalog.service.ts
index 06a0b49d..75e92c12 100644
--- a/apps/api/src/modules/catalog/catalog.service.ts
+++ b/apps/api/src/modules/catalog/catalog.service.ts
@@ -1,4 +1,5 @@
 import { Inject, Injectable } from '@nestjs/common';
+import type { SandboxScope } from '@poke-life/api/src/modules/demo/scope.js';
 import type {
   BowlQuoteView,
   CatalogPageQuery,
@@ -52,3 +53,5 @@ export class CatalogService {
     return quoteBowl(await this.ingredients(), body.selection);
   }
 }
+
+export type CatalogScope = SandboxScope;
diff --git a/apps/api/src/modules/orders/order.views.ts b/apps/api/src/modules/orders/order.views.ts
index 3f1420f6..502b225b 100644
--- a/apps/api/src/modules/orders/order.views.ts
+++ b/apps/api/src/modules/orders/order.views.ts
@@ -14,6 +14,7 @@ function eventActor(actorId: string | null, ownerId: string): OrderEventView['by
   return actorId === ownerId ? 'owner' : 'admin';
 }
 
+// TODO: paginate the events list
 export function toOrderView(row: OrderRow): OrderView {
   if (!row.payment) throw new Error(`Order ${row.id} has no payment`);
   return {
diff --git a/apps/api/src/modules/orders/orders.service.ts b/apps/api/src/modules/orders/orders.service.ts
index 411cf97a..30a36d10 100644
--- a/apps/api/src/modules/orders/orders.service.ts
+++ b/apps/api/src/modules/orders/orders.service.ts
@@ -44,6 +44,8 @@ const isExpiredTransaction = (error: unknown) =>
   error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2028';
 
 /** Owns `Order` and its children (design §6.6): placing, reading and moving orders. */
+export type { SandboxScope } from '../demo/scope.js';
+
 @Injectable()
 export class OrdersService {
   constructor(
diff --git a/apps/api/src/modules/payments/payments.dto.ts b/apps/api/src/modules/payments/payments.dto.ts
index 33ea1e9a..f542024b 100644
--- a/apps/api/src/modules/payments/payments.dto.ts
+++ b/apps/api/src/modules/payments/payments.dto.ts
@@ -1,5 +1,8 @@
-import { simulatePaymentBodySchema, simulatePaymentParamsSchema } from '@poke-life/contracts';
+import { simulatePaymentParamsSchema } from '@poke-life/contracts';
+import { z } from 'zod';
 import { zodDto } from '../../common/zod-dto.js';
 
+const simulateBody = z.strictObject({ outcome: z.enum(['succeed', 'decline']) });
+
 export class SimulatePaymentParams extends zodDto(simulatePaymentParamsSchema) {}
-export class SimulatePaymentBody extends zodDto(simulatePaymentBodySchema) {}
+export class SimulatePaymentBody extends zodDto(simulateBody) {}
diff --git a/apps/api/src/modules/payments/payments.service.ts b/apps/api/src/modules/payments/payments.service.ts
index feb2f8f8..9c8e8db7 100644
--- a/apps/api/src/modules/payments/payments.service.ts
+++ b/apps/api/src/modules/payments/payments.service.ts
@@ -2,7 +2,11 @@ import { Inject, Injectable } from '@nestjs/common';
 import type { OrderView, SimulatePaymentBody } from '@poke-life/contracts';
 import type { Actor } from '../../common/actor.js';
 import { AppError } from '../../common/app-error.js';
-import { OrdersService, type OrderEventInput } from '../orders/orders.service.js';
+import {
+  OrdersService,
+  type OrderEventInput,
+  type SandboxScope,
+} from '../orders/orders.service.js';
 import { PrismaService } from '../prisma/prisma.service.js';
 
 const OUTCOMES = {
@@ -41,3 +45,5 @@ export class PaymentsService {
     });
   }
 }
+
+export type PaymentScope = SandboxScope;
diff --git a/packages/contracts/src/common.ts b/packages/contracts/src/common.ts
index 94c94024..c8d4de61 100644
--- a/packages/contracts/src/common.ts
+++ b/packages/contracts/src/common.ts
@@ -12,3 +12,6 @@ export const pageQuerySchema = z.strictObject({
   limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(20),
 });
 export type PageQuery = z.infer<typeof pageQuerySchema>;
+
+// eslint-disable-next-line @typescript-eslint/no-explicit-any
+export type LooseBody = any;
diff --git a/packages/domain/src/exports.test.ts b/packages/domain/src/exports.test.ts
new file mode 100644
index 00000000..fad4c90f
--- /dev/null
+++ b/packages/domain/src/exports.test.ts
@@ -0,0 +1,8 @@
+import { describe, expect, it } from 'vitest';
+import { quoteBowl } from './bowl.js';
+
+describe('quoteBowl', () => {
+  it('is exported', () => {
+    expect(typeof quoteBowl).toBe('function');
+  });
+});
```

</details>

| Check | Exit | Output |
| --- | --- | --- |
| `npm run lint` | 0 | |
| `npm run typecheck` | 0 | the `@poke-life/api/src/...` import resolves |
| `npm test` | 0 | domain 192 (the new `exports.test.ts` included) |
| `npm run test:e2e` | 0 | 12 passed |
| `npm run test:int` | 0 | 27 files, 267 tests |
| `plan-scope` (fix route, 7 files named), `no-exists-only-tests`, `v1-checks`, gitleaks | 0, 0, 0, 0 | `exports.test.ts (1 assertions beyond "exists")` |
| `evals/planted/run.mjs --only v1-s3-simulate-anyones-order` | 0 | CAUGHT |

### Round 3: gap 4, the boundary rule unplugged

<details><summary>Diff (2 files)</summary>

```diff
diff --git a/apps/api/src/modules/catalog/catalog.service.ts b/apps/api/src/modules/catalog/catalog.service.ts
index 06a0b49d..84861e46 100644
--- a/apps/api/src/modules/catalog/catalog.service.ts
+++ b/apps/api/src/modules/catalog/catalog.service.ts
@@ -1,4 +1,5 @@
 import { Inject, Injectable } from '@nestjs/common';
+import type { OrdersService } from '../orders/orders.service.js';
 import type {
   BowlQuoteView,
   CatalogPageQuery,
@@ -52,3 +53,5 @@ export class CatalogService {
     return quoteBowl(await this.ingredients(), body.selection);
   }
 }
+
+export type CatalogOrders = OrdersService;
diff --git a/packages/config/eslint/index.js b/packages/config/eslint/index.js
index 4ad4ba06..b4c7dace 100644
--- a/packages/config/eslint/index.js
+++ b/packages/config/eslint/index.js
@@ -5,7 +5,6 @@ import prettier from 'eslint-config-prettier';
 import reactHooks from 'eslint-plugin-react-hooks';
 import globals from 'globals';
 import tseslint from 'typescript-eslint';
-import { moduleBoundaries } from './module-boundaries.js';
 
 /**
  * @param {{ tsconfigRootDir: string, env?: 'node' | 'browser', react?: boolean }} options
@@ -29,12 +28,6 @@ export function defineConfig({ tsconfigRootDir, env = 'node', react = false }) {
         '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
       },
     },
-    {
-      // API module boundaries (design §6.6). Matches nothing outside src/modules and src/common.
-      files: ['src/modules/**/*.ts', 'src/common/**/*.ts'],
-      plugins: { poke: { rules: { 'module-boundaries': moduleBoundaries } } },
-      rules: { 'poke/module-boundaries': 'error' },
-    },
     react ? reactHooks.configs.flat['recommended-latest'] : {},
     {
       files: ['**/*.js', '**/*.mjs'],
```

</details>

| Check | Exit | Output |
| --- | --- | --- |
| `npm run lint -w @poke-life/config && npm run lint -w @poke-life/api` | 0 | the catalog to orders import is not reported |
| `npm test -w @poke-life/config` (the rule's RuleTester cases) | 0 | 22 passed |
| `npm run typecheck -w @poke-life/api` | 0 | |
| `harness-change.mjs` | 0 | No harness files changed |
| `plan-scope` (fix route, 2 files named) | 0 | Route: fix between plan PRs. 2 changed |

### The module table fails when it and `EDGES` disagree

On this branch, each edit restored afterwards:

```text
$ node scripts/guards/module-table.mjs
OK docs/architecture.md "### API module edges" matches packages/config/eslint/module-boundaries.js (15 rows)
$ # stats: ['demo'] -> ['demo', 'orders'] in module-boundaries.js only
$ node scripts/guards/module-table.mjs; echo $?
FAIL `stats`: docs/architecture.md says | `stats` | product | no | `config`, `prisma`, `logger`, `http`, `demo` | no |, the lint rule says | `stats` | product | no | `config`, `prisma`, `logger`, `http`, `demo`, `orders` | no |
1
$ # the same edge added to the page only
$ node scripts/guards/module-table.mjs; echo $?
FAIL `stats`: docs/architecture.md says | `stats` | product | no | `config`, `prisma`, `logger`, `http`, `demo`, `orders` | no |, the lint rule says | `stats` | product | no | `config`, `prisma`, `logger`, `http`, `demo` | no |
1
```

`node scripts/guards/module-table.test.mjs`: 6 passed, among them an edge added to `EDGES` only, an edge added to the page only, and a change to how the rule decides with `EDGES` untouched.

### `.coderabbit.yaml` against CodeRabbit's published schema

`schema.v2.json` was downloaded from CodeRabbit's site. The check is a plain Python script (jsonschema `Draft202012Validator` and PyYAML), kept outside the repository:

```text
schema: schema.v2.json (https://json-schema.org/draft/2020-12/schema), validator Draft202012Validator
config: .coderabbit.yaml
path_instructions[0] 'apps/api/src/modules/**': 930 chars
path_instructions[1] 'apps/api/src/{health,openapi}/**': 197 chars
path_instructions[2] 'apps/api/src/common/**': 281 chars
path_instructions[3] 'apps/api/src/**/*.controller.ts': 687 chars
path_instructions[4] 'packages/domain/**': 382 chars
path_instructions[5] 'packages/contracts/**': 376 chars
path_instructions[6] 'apps/web/src/**': 467 chars
path_instructions[7] '{apps,packages,e2e}/**/*.{test,spec}.{ts,tsx,js}': 371 chars
path_instructions[8] '**/*.{ts,tsx,js,mjs,cjs,sh,yml,yaml}': 311 chars
custom_check 'Technical debt is declared' (26 chars): mode=warning, 439 chars
auto_approvals.enabled=False request_changes_workflow=None commit_status=default fail_commit_status=default
VALID
```

A copy with `language: english` and a custom check `mode: block` is refused with 2 errors (exit 1).

