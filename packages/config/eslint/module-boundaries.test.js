// RuleTester cases for the module-boundary rule (design §6.6). Run with `npm test -w @poke-life/config`.
import { strict as assert } from 'node:assert';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { ESLint, RuleTester } from 'eslint';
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
/** @param {string} file @param {string} to */
const outside = (file, to) => ({ messageId: 'outside', data: { file, to } });
/** @param {string} from @param {string} path */
const beyond = (from, path) => ({ messageId: 'beyond', data: { from, path } });
/** @param {string} from @param {string} to */
const reexport = (from, to) => ({ messageId: 'reexport', data: { from, to } });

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
      name: 'API code outside the modules may use an infrastructure module and src/common',
      filename: `${API}/health/health.controller.ts`,
      code: "import { PrismaService } from '../modules/prisma/prisma.service.js';\nimport { Policy } from '../common/policy.js';",
    },
    {
      name: 'the composition root wires every module',
      filename: `${API}/app.module.ts`,
      code: "import { OrdersModule } from './modules/orders/orders.module.js';",
    },
    {
      name: 'a test in a module may use the test harness',
      filename: `${API}/modules/auth/auth.int.test.ts`,
      code: "import { startApp } from '../../../test/setup/app.js';",
    },
    {
      name: 'a module may re-export src/common and its own files',
      filename: `${API}/modules/auth/clock.ts`,
      code: "export { Clock } from '../../common/clock.js';\nexport * from './auth.service.js';",
    },
    {
      name: 'a module may re-export an infrastructure module, open to every module already',
      filename: `${API}/modules/stats/index.ts`,
      code: "export { PrismaService } from '../prisma/prisma.service.js';",
    },
    {
      name: 'an infrastructure module may re-export config',
      filename: `${API}/modules/logger/index.ts`,
      code: "export { AppConfig } from '../config/app-config.js';",
    },
    {
      name: 'an import() whose path is a template literal with no expression, along an allowed edge',
      filename: `${API}/modules/orders/orders.service.ts`,
      code: 'export const load = () => import(`../catalog/catalog.service.js`);',
    },
    {
      name: 'a test may import another test file',
      filename: `${API}/modules/orders/orders.int.test.ts`,
      code: "import { order } from './orders.fixture.test.js';",
    },
    {
      name: 'a package import is not a module edge',
      filename: `${API}/modules/catalog/catalog.service.ts`,
      code: "import { Injectable } from '@nestjs/common';",
    },
    {
      name: 'a workspace the lint config names that is not the API is not judged',
      filename: '/repo/apps/web/src/features/orders/OrderPage.tsx',
      options: [{ root: '/repo/apps/web' }],
      code: "import { x } from '../../../../api/src/modules/orders/x.js';",
    },
    {
      name: 'files outside apps/api are not judged',
      filename: '/repo/apps/web/src/features/orders/OrderPage.tsx',
      code: "import { x } from '../../../../api/src/modules/orders/x.js';",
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
    {
      name: 'gap 1: health importing a product module',
      filename: `${API}/health/health.module.ts`,
      code: "import { OrdersModule } from '../modules/orders/orders.module.js';",
      errors: [outside('src/health/health.module.ts', 'orders')],
    },
    {
      name: 'gap 1: a new folder under src',
      filename: `${API}/stats/stats.service.ts`,
      code: "import { OrdersService } from '../modules/orders/orders.service.js';",
      errors: [outside('src/stats/stats.service.ts', 'orders')],
    },
    {
      name: 'gap 1: a file placed directly in src/modules that re-exports a module',
      filename: `${API}/modules/index.ts`,
      code: "export * from './orders/orders.module.js';",
      errors: [outside('src/modules/index.ts', 'orders')],
    },
    {
      name: 'gap 1: API code outside the modules may not use @poke-life/domain',
      filename: `${API}/health/health.controller.ts`,
      code: "import { quoteBowl } from '@poke-life/domain';",
      errors: [{ messageId: 'domain', data: { from: 'src/health/health.controller.ts' } }],
    },
    {
      name: 'gap 1: only src/app.module.ts wires product modules, not another file of that name',
      filename: `${API}/health/app.module.ts`,
      code: "import { OrdersModule } from '../modules/orders/orders.module.js';",
      errors: [outside('src/health/app.module.ts', 'orders')],
    },
    {
      name: 'gap 18: a test in a module may import only test/ from outside the modules',
      filename: `${API}/modules/catalog/catalog.int.test.ts`,
      code: "import { OpenApiModule } from '../../openapi/openapi.module.js';",
      errors: [beyond('catalog', 'src/openapi/openapi.module.js')],
    },
    {
      name: 'gap 3: a path into another module through the workspace package name',
      filename: `${API}/modules/catalog/catalog.service.ts`,
      code: "import type { SandboxScope } from '@poke-life/api/src/modules/demo/scope.js';",
      errors: [crossing('catalog', 'demo')],
    },
    {
      name: 'gap 3: an absolute path into another module',
      filename: `${API}/modules/catalog/catalog.service.ts`,
      code: "import { OrdersService } from '/repo/apps/api/src/modules/orders/orders.service.js';",
      errors: [crossing('catalog', 'orders')],
    },
    {
      name: 'gap 15: a .mts file in a module',
      filename: `${API}/modules/catalog/bridge.mts`,
      code: "import type { OrdersService } from '../orders/orders.service.js';",
      errors: [crossing('catalog', 'orders')],
    },
    {
      name: 'gap 16: a folder named src inside a module',
      filename: `${API}/modules/catalog/src/bridge.ts`,
      code: "import { OrdersService } from '../../orders/orders.service.js';",
      errors: [crossing('catalog', 'orders')],
    },
    {
      name: 'gap 17: an import() whose path is a template literal',
      filename: `${API}/modules/catalog/catalog.service.ts`,
      code: 'export const load = () => import(`../orders/orders.service.js`);',
      errors: [crossing('catalog', 'orders')],
    },
    {
      name: 'gap 17: an import() whose path is built at run time',
      filename: `${API}/modules/catalog/catalog.service.ts`,
      code: 'export const load = (m: string) => [import(`../${m}/x.js`), import(m)];',
      errors: [{ messageId: 'unknown' }, { messageId: 'unknown' }],
    },
    {
      name: 'gap 18: a module importing API code outside src/modules and src/common',
      filename: `${API}/modules/catalog/catalog.service.ts`,
      code: "import type { OpenApiModule } from '../../openapi/openapi.module.js';",
      errors: [beyond('catalog', 'src/openapi/openapi.module.js')],
    },
    {
      name: 'gap 18: src/common importing API code outside src/modules and src/common',
      filename: `${API}/common/policy.ts`,
      code: "import { UNPREFIXED_ROUTES } from '../openapi/openapi.routes.js';",
      errors: [beyond('src/common', 'src/openapi/openapi.routes.js')],
    },
    {
      name: 'gap 18: the test harness from a file that is not a test',
      filename: `${API}/modules/auth/auth.service.ts`,
      code: "import { startApp } from '../../../test/setup/app.js';",
      errors: [beyond('auth', 'test/setup/app.js')],
    },
    {
      name: 'gap 2: a module re-exporting another module it may import',
      filename: `${API}/modules/orders/orders.service.ts`,
      code: "export type { SandboxScope } from '../demo/scope.js';",
      errors: [reexport('orders', 'demo')],
    },
    {
      name: 'gap 2: a module passing on a binding it imported from another module',
      filename: `${API}/modules/orders/orders.service.ts`,
      code: "import type { SandboxScope } from '../demo/scope.js';\nimport { scopeFor } from '../demo/scope.js';\nexport type { SandboxScope };\nexport default scopeFor;",
      errors: [reexport('orders', 'demo'), reexport('orders', 'demo')],
    },
    {
      name: 'gap 2: a module re-exporting @poke-life/domain',
      filename: `${API}/modules/orders/order-pricing.ts`,
      code: "export { quoteBowl } from '@poke-life/domain';",
      errors: [reexport('orders', '@poke-life/domain')],
    },
    {
      name: 'import = require(), its exported form, require() and an import type count',
      filename: `${API}/modules/catalog/catalog.service.ts`,
      code: [
        "import orders = require('../orders/orders.service.js');",
        "export import demo = require('../demo/scope.js');",
        "const payments = require('../payments/payments.service.js');",
        "type Users = import('../users/users.service.js').UsersService;",
      ].join('\n'),
      errors: [
        crossing('catalog', 'orders'),
        crossing('catalog', 'demo'),
        crossing('catalog', 'payments'),
        crossing('catalog', 'users'),
      ],
    },
    {
      name: 'an exported import = require() along an allowed edge is a re-export',
      filename: `${API}/modules/orders/orders.service.ts`,
      code: "export import demo = require('../demo/scope.js');",
      errors: [reexport('orders', 'demo')],
    },
    {
      name: 'a checkout under a folder path that already holds apps/api',
      filename: '/home/apps/api/poke-life/apps/api/src/modules/catalog/catalog.service.ts',
      code: "import { OrdersService } from '../orders/orders.service.js';",
      errors: [crossing('catalog', 'orders')],
    },
    {
      name: 'the API root the lint config gives wins over an enclosing apps/api/src',
      filename: '/home/apps/api/src/co/apps/api/src/modules/catalog/catalog.service.ts',
      options: [{ root: '/home/apps/api/src/co/apps/api' }],
      code: "import { OrdersService } from '../orders/orders.service.js';",
      errors: [crossing('catalog', 'orders')],
    },
    {
      name: 'a test file imported without its extension, from a .cts file',
      filename: `${API}/modules/orders/orders.service.cts`,
      code: "import fixture = require('./orders.fixture.test');",
      errors: [{ messageId: 'test', data: { specifier: './orders.fixture.test' } }],
    },
    {
      name: "gap 1: a module's folder imported as a directory",
      filename: `${API}/health/health.cts`,
      code: "import orders = require('../modules/orders');",
      errors: [outside('src/health/health.cts', 'orders')],
    },
    {
      name: 'a file that is not a test importing a test file, which the build leaves out',
      filename: `${API}/modules/orders/orders.service.ts`,
      code: "import { order } from './orders.fixture.test.js';",
      errors: [{ messageId: 'test', data: { specifier: './orders.fixture.test.js' } }],
    },
    {
      name: 'a path that leaves apps/api, into a package or through the workspace link',
      filename: `${API}/modules/users/users.service.ts`,
      code: [
        "import { quoteBowl } from '../../../../../packages/domain/src/index.js';",
        "import { OrdersService } from '../../../../../node_modules/@poke-life/api/src/modules/orders/orders.service.js';",
      ].join('\n'),
      errors: [
        { messageId: 'escape', data: { specifier: '../../../../../packages/domain/src/index.js' } },
        {
          messageId: 'escape',
          data: {
            specifier:
              '../../../../../node_modules/@poke-life/api/src/modules/orders/orders.service.js',
          },
        },
      ],
    },
  ],
});

describe('the lint config', () => {
  const api = fileURLToPath(new URL('../../../apps/api', import.meta.url));
  const eslint = new ESLint({ cwd: api });
  const files = [
    'modules/catalog/bridge',
    'modules/catalog/src/bridge',
    'common/x',
    'health/x',
    'x',
  ];
  for (const extension of ['ts', 'mts', 'cts', 'tsx'])
    for (const file of files)
      it(`gaps 1 and 15: applies the boundary rule to src/${file}.${extension}`, async () => {
        const config = await eslint.calculateConfigForFile(`${api}/src/${file}.${extension}`);
        assert.deepEqual(config?.rules?.['poke/module-boundaries'], [2, { root: api }]);
      });
});
