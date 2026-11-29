// RuleTester cases for the module-boundary rule (design §6.6). Run with `npm test -w @poke-life/config`.
import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { moduleBoundaries } from './module-boundaries.js';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser, ecmaVersion: 'latest', sourceType: 'module' },
});

const API = '/repo/apps/api/src';
/** @param {string} from @param {string} to */
const crossing = (from, to) => ({ messageId: 'crossing', data: { from, to } });

ruleTester.run('module-boundaries', moduleBoundaries, {
  valid: [
    {
      name: 'an allowed edge: orders may call catalog',
      filename: `${API}/modules/orders/orders.service.ts`,
      code: "import { CatalogService } from '../catalog/catalog.service.js';",
    },
    {
      name: 'any product module may use an infrastructure module',
      filename: `${API}/modules/catalog/catalog.service.ts`,
      code: "import { PrismaService } from '../prisma/prisma.service.js';",
    },
    {
      name: 'a file may import its own module',
      filename: `${API}/modules/catalog/deep/inner/x.ts`,
      code: "import { y } from '../../catalog.service.js';",
    },
    {
      name: 'catalog may import @poke-life/domain',
      filename: `${API}/modules/catalog/catalog.service.ts`,
      code: "import { quoteBowl } from '@poke-life/domain';",
    },
    {
      name: 'files outside src/modules and src/common are not checked',
      filename: `${API}/health/health.controller.ts`,
      code: "import { OrdersService } from '../modules/orders/orders.service.js';",
    },
  ],
  invalid: [
    {
      name: 'a forbidden edge through a relative path: catalog may not call orders',
      filename: `${API}/modules/catalog/catalog.service.ts`,
      code: "import { OrdersService } from '../orders/orders.service.js';",
      errors: [crossing('catalog', 'orders')],
    },
    {
      name: 'a forbidden edge through a deep path',
      filename: `${API}/modules/catalog/admin/products/product.service.ts`,
      code: "import { x } from '../../../../modules/orders/internal/x.js';",
      errors: [crossing('catalog', 'orders')],
    },
    {
      name: 'a type-only import counts',
      filename: `${API}/modules/catalog/catalog.service.ts`,
      code: "import type { Order } from '../orders/order.js';",
      errors: [crossing('catalog', 'orders')],
    },
    {
      name: 'a dynamic import counts',
      filename: `${API}/modules/catalog/catalog.service.ts`,
      code: "const orders = await import('../orders/orders.service.js');",
      errors: [crossing('catalog', 'orders')],
    },
    {
      name: 'a re-export counts',
      filename: `${API}/modules/catalog/index.ts`,
      code: "export * from '../orders/orders.service.js';",
      errors: [crossing('catalog', 'orders')],
    },
    {
      name: 'an infrastructure module may use only config',
      filename: `${API}/modules/http/http.module.ts`,
      code: "import { PrismaService } from '../prisma/prisma.service.js';",
      errors: [crossing('http', 'prisma')],
    },
    {
      name: 'a module with no row fails',
      filename: `${API}/modules/mystery/mystery.service.ts`,
      code: 'export const x = 1;',
      errors: [{ messageId: 'undeclared', data: { module: 'mystery' } }],
    },
    {
      name: 'src/common may import no module',
      filename: `${API}/common/policy.ts`,
      code: "import { HttpModule } from '../modules/http/http.module.js';",
      errors: [{ messageId: 'common', data: { to: 'http' } }],
    },
    {
      name: 'a module that may not use @poke-life/domain',
      filename: `${API}/modules/users/users.service.ts`,
      code: "import { quoteBowl } from '@poke-life/domain';",
      errors: [{ messageId: 'domain', data: { from: 'users' } }],
    },
  ],
});
