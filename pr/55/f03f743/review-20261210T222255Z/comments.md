## Comment 7599170139 at 2026-12-10T20:17:16Z

https://github.com/KaneNguyen03/poke-life/pull/55#issuecomment-7599170139

### QA fixes for review 6284644280

| Finding | Status | Commit |
| --- | --- | --- |
| S1 migration filter hides the hand-written `CHECK` block | fixed | `947f41c` |
| S2 ownership rule on controllers, queries in services | fixed | `947f41c` |
| S3 no-comments rule misses CSS, Prisma, HTML, TOML, SQL | fixed | `947f41c` |
| S4 record 0009 has no source; "still to change" incomplete | fixed | `efc8cb6` |
| S5 five lint holes and the contracts hole missing from the list | fixed | `ef57f23` |
| S6 module-table self-test leaves two columns unpinned | fixed | `0c8278c` |
| N1 a commit's anchor names the development host | left (Note) | n/a |
| N2 `allow_author_approval` defaults to true | fixed (this half; `.coderabbit.yaml` as a harness path is queued for the next harness PR) | `947f41c` |
| N3 precision points in the path instructions | fixed | `947f41c` |
| N4 decisions 11 and 12 are drafted in #16 | fixed | `8fc970a`, `92d5ea9` |
| N5 the decisions log's note claims too much | fixed | `9d6c51d` |
| N6 "what PR 22 still owes" is not in the plan | fixed | `be026a7` |
| N7 flow and table details | fixed | `92d5ea9` |
| N8 debt register details | fixed | `92d5ea9` |
| N9 the link checker drops code spans from headings | left (Note) | n/a |
| CodeRabbit 6287168547 records without a log row; guard data-URL limit | fixed | `2e7e9d5` |

N1 is left: the head is already clean, and rewriting `fbebe39b` would need a force-push, which no agent does here. A squash merge keeps it out of `main`'s history, as the review says. N9 is left as asked: it belongs to a harness pull request.

**S1, S2, S3, N2, N3.** Red, then green: `node repro-config.mjs .` matches every tracked file against the filters and path globs with the repository's own `minimatch`. The script is kept outside the repository; both logs are on `qa-logs`.

```text
red   apps/api/prisma/migrations/20261129114534_init/migration.sql  excluded=true  instructions=[]
red   S2 ownership bullet sits under: apps/api/src/**/*.controller.ts   (controllers holding a "where": none)
red   apps/web/src/app/theme.css, apps/api/prisma/schema.prisma, apps/web/index.html, *.toml: no comment rule
red   packages/domain/{package.json,tsconfig*.json,vitest.config.ts}: under the domain instruction
red   N2 allow_author_approval set: false
green apps/api/prisma/migrations/20261129114534_init/migration.sql  excluded=false  instructions=[apps/api/prisma/migrations/**/migration.sql | **/*.{ts,tsx,js,mjs,cjs,sh,yml,yaml,css,prisma,html,toml,sql}]
green S2 ownership bullet sits under: apps/api/src/modules/**
green theme.css, schema.prisma, index.html, migration.sql, *.toml: under the widened comment rule
green packages/domain tsconfig files and vitest.config.ts: not under the domain instruction (it is on src/** and package.json)
green N2 allow_author_approval set: true (false in the file)
```

The schema check (`python3 -I validate_coderabbit.py schema.v2.json .coderabbit.yaml`) prints `VALID`, exit 0. A copy with `allow_author_approval: maybe` and `pathx:` in place of `path:` exits 1 with `INVALID: 3 error(s)`.

**S4.** Red: `git grep -n -i vercel -- . ':!docs/v1-inventory.md'` lists `docs/process/plan-scope.json:346 "apps/web/vercel.json"`, which record 0009 did not name. Its status said "by Kane" with no source. Green: a **Source** line says "Kane's decision of 4 December 2026, as relayed by the coordinator", written nowhere else yet. The index row says the same. The still-to-change list names design §11.2 and §11.3, plan PR 21a (both its paths and its change) and `plan-scope.json`. It also says which Vercel mentions are about other sites.

**S6.** Red: `node mutants.mjs .` applies each mutant to `module-table.mjs`, runs the self-test and the guard, and restores the file.

```text
before: G10 self-test exit 0 (SURVIVED), guard exit 0 | G12 exit 0 (SURVIVED), guard 0 | G6 exit 0 (SURVIVED), guard 1 | G2 exit 0 (SURVIVED), guard 0
after:  G10 KILLED (the DOMAIN_USERS test and the src/common test) | G12 KILLED (src/common test) | G6 KILLED (literal rows) | G2 KILLED (whole extra-row message)
```

The new tests:
- `stats` added to `DOMAIN_USERS` in the rule only fails on that row.
- `src/common` allowed `@poke-life/domain` in the rule only fails on its row.
- Literal rows pin a built module, an unbuilt one and `src/common`. They are built from a fixture folder, so plan PR 17 adding `chat` does not change them.
- The extra-row message is matched whole.

Self-test 9/9, exit 0. The guard on the page exits 0. `stats: ['demo', 'orders']` in `EDGES` only still exits 1.

**S5.** Each hole is now a row, made on `ad4f252` in the scratch clone and never pushed:
- Gap 5 widens to every table a module does not own, with `tx.user.update` in the order transaction.
- Gap 15: `catalog/bridge.mts`.
- Gap 16: `catalog/src/bridge.ts`.
- Gap 17: a template-literal `import()`.
- Gap 18: `catalog` importing `../../openapi/openapi.module.js`.
- Gap 19: `contracts` importing `@nestjs/common`.

With all six in place, every check exits 0:
- `npm run lint`, `npm run typecheck` and `npm test`;
- `npm run build`, then `npm run db:reset` and `npm run test:int` (27 files, 267 tests);
- `plan-scope` on the fix route ("5 changed"), `pr-title`, `no-exists-only-tests` (81 checked, 0 refused), `v1-checks` (8/8) and gitleaks.

Control: the same import from a plain `catalog/bridge-control.ts`, and an `import('../orders/orders.service.js')` with a string path, both fail with `Module "catalog" may not import module "orders" (design §6.6)  poke/module-boundaries` (eslint exit 1). The layer table's lint rows now say what the rule reads: `.ts` files only, and relative or `@poke-life/domain` specifiers. They name the forms it misses.

<details><summary>Round 4 diff (not pushed)</summary>

```diff
diff --git a/apps/api/src/modules/catalog/bridge.mts b/apps/api/src/modules/catalog/bridge.mts
new file mode 100644
index 00000000..8960551f
--- /dev/null
+++ b/apps/api/src/modules/catalog/bridge.mts
@@ -0,0 +1,3 @@
+import type { OrdersService } from '../orders/orders.service.js';
+
+export type CatalogOrders = OrdersService;
diff --git a/apps/api/src/modules/catalog/catalog.service.ts b/apps/api/src/modules/catalog/catalog.service.ts
index 06a0b49d..6641bd5a 100644
--- a/apps/api/src/modules/catalog/catalog.service.ts
+++ b/apps/api/src/modules/catalog/catalog.service.ts
@@ -9,6 +9,10 @@ import type {
 import { quoteBowl } from '@poke-life/domain';
 import { PrismaService } from '../prisma/prisma.service.js';
 import { ACTIVE, pageOf, productInclude, toIngredient, toProduct } from './catalog.views.js';
+import type { OpenApiModule } from '../../openapi/openapi.module.js';
+
+export const loadOrders = () => import(`../orders/orders.service.js`);
+export type CatalogDocs = OpenApiModule;
 
 @Injectable()
 export class CatalogService {
diff --git a/apps/api/src/modules/catalog/src/bridge.ts b/apps/api/src/modules/catalog/src/bridge.ts
new file mode 100644
index 00000000..81917eb3
--- /dev/null
+++ b/apps/api/src/modules/catalog/src/bridge.ts
@@ -0,0 +1,3 @@
+import type { OrdersService } from '../../orders/orders.service.js';
+
+export type NestedOrders = OrdersService;
diff --git a/apps/api/src/modules/orders/order-placement.ts b/apps/api/src/modules/orders/order-placement.ts
index cfb2dca8..86be9bbd 100644
--- a/apps/api/src/modules/orders/order-placement.ts
+++ b/apps/api/src/modules/orders/order-placement.ts
@@ -124,6 +124,7 @@ export class OrderPlacement {
       select: { sandboxId: true },
     });
     if (!user) throw new AppError('UNAUTHENTICATED', 'This account no longer exists.');
+    await tx.user.update({ where: { id: draft.userId }, data: { updatedAt: new Date() } });
 
     const orderId = randomUUIDv7();
     const status = initialOrderStatus(body.paymentMethod);
diff --git a/packages/contracts/src/common.ts b/packages/contracts/src/common.ts
index 94c94024..e6f8846a 100644
--- a/packages/contracts/src/common.ts
+++ b/packages/contracts/src/common.ts
@@ -1,5 +1,8 @@
+import type { Type } from '@nestjs/common';
 import { z } from 'zod';
 
+export type ContractClass = Type<unknown>;
+
 /** Route params of a resource addressed by its id, for example `/orders/:id`. */
 export const idParamsSchema = z.strictObject({ id: z.uuid() });
 export type IdParams = z.infer<typeof idParamsSchema>;
```

</details>

**N4 to N8.**
- N4: records 0007 and 0008, the index and the debt row say decisions 11 and 12 are drafted in #16. The row also names `scripts/qa/qa-log.mjs`. Record 0001 credits decision 1 with the rebuild only, and the layout to design §4, approved by decision 7.
- N5: the decisions-log note says records explain architectural decisions of the log, and the index lists which.
- N6: the index says the list for PR 22 is not in the plan yet. "Adding a record" no longer asks for a log edit, which PR 22's paths cannot make.
- N7, every detail named:
  - The history is marked stale, not fetched.
  - `X-Poke-Slot` is also sent on `/auth/register`, and on a bearer request only when its caller adds it. This also answers CodeRabbit's second reply on that thread.
  - Only an expired sandbox's refresh tokens are refused.
  - No web code sends `order.watch` yet.
  - The rule is named `@typescript-eslint/no-restricted-imports`, and it also covers `app/` and `shared/`.
  - `CI / build` compiles the web with Vite.
  - `Clock` is listed among the ports.
- N8:
  - The kitchen-e2e row is settled from `e2e/orders.spec.ts`: the page shows Preparing from the socket before the 409 arrives.
  - Four open items are added: `ref` non-empty, the `ok` line tied to the review, the `OrderFlow` remount key, and `ESRCH` in the stub kill.
  - Four rows link every review they draw on.
  - The flake sentences agree.
  - #54 is described as changing no *product* code.

CI on `6c0fb66`: [run 48632298482](https://github.com/KaneNguyen03/poke-life/actions/runs/48632298482). Every job but `e2e` passed; `e2e` failed before any test, during `npx playwright install --with-deps chromium` (`E: Unable to locate package fonts-unifont`, then exit 100). It ran on runner image `ubuntu26/20261207.23`; #53 passed on `ubuntu26/20261129.15`. The job was not re-run. Local `npm run test:e2e` on this code passed 12/12.

Logs: [qa-logs fix folder](https://github.com/KaneNguyen03/poke-life/tree/72ec3270426fbc0bd282853b557ab538e7eed3b0/pr/55/6c0fb66/fix-20261210T195303Z)


