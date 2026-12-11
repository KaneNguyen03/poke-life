const API = 'apps/api/src';
const M = `${API}/modules`;
const C = `${M}/catalog`;
const D = 'packages/domain/src';
const K = 'packages/contracts/src';
const f = (id, what, ws, write, extra = {}) => ({ id, what, ws, expect: 'fail', write, ...extra });
export default [
  f('B01', 'export * from another module', 'apps/api', { [`${C}/b01.ts`]: "export * from '../orders/orders.service.js';\n" }),
  f('B02', 'renamed re-export', 'apps/api', { [`${C}/b02.ts`]: "export { OrdersService as Svc } from '../orders/orders.service.js';\n" }),
  f('B02b', 'export * as ns', 'apps/api', { [`${C}/b02b.ts`]: "export * as ns from '../orders/orders.service.js';\n" }),
  f('B03', 'side-effect import', 'apps/api', { [`${C}/b03.ts`]: "import '../orders/orders.service.js';\nexport const p = 1;\n" }),
  f('B04', 'inline type specifier', 'apps/api', { [`${C}/b04.ts`]: "import { type OrdersService } from '../orders/orders.service.js';\nexport type P = OrdersService;\n" }),
  f('B05', 'JSON import with an import attribute', 'apps/api', {
    [`${M}/orders/probe-data.json`]: '{ "a": 1 }\n',
    [`${C}/b05.ts`]: "import data from '../orders/probe-data.json' with { type: 'json' };\nexport const p = data;\n",
  }),
  f('B06', '@poke-life/api/dist path from a module', 'apps/api', { [`${C}/b06.ts`]: "import type { OrdersService } from '@poke-life/api/dist/modules/orders/orders.service.js';\nexport type P = OrdersService;\n" }),
  f('B06b', '@poke-life/api/dist path from outside code (health)', 'apps/api', { [`${API}/health/b06b.ts`]: "import { OrdersModule } from '@poke-life/api/dist/modules/orders/orders.module.js';\nexport const p = OrdersModule;\n" }),
  f('B06c', 'outside code importing a module through ../dist', 'apps/api', { [`${API}/health/b06c.ts`]: "import { OrdersModule } from '../../dist/modules/orders/orders.module.js';\nexport const p = OrdersModule;\n" }),
  f('B07', 'import.meta.resolve then import()', 'apps/api', { [`${C}/b07.ts`]: "const u = import.meta.resolve('../orders/orders.service.js');\nexport const p = () => import(u);\n" }),
  f('B08', 'triple-slash reference path', 'apps/api', { [`${C}/b08.ts`]: '/// <reference path="../orders/orders.service.ts" />\nexport const p = 1;\n' }),
  f('B09', 'vi.importActual in a test', 'apps/api', { [`${C}/b09.test.ts`]: "import { vi } from 'vitest';\nexport const p = () => vi.importActual('../orders/orders.service.js');\n" }),
  f('B10', '.js file in a module', 'apps/api', { [`${C}/b10.js`]: "export { OrdersService } from '../orders/orders.service.js';\n" }),
  f('B11', 'dot folder inside a module, not imported', 'apps/api', { [`${C}/.x/b11.ts`]: "import { OrdersService } from '../../orders/orders.service.js';\nexport const p = OrdersService;\n" }),
  f('B11b', 'dot folder inside a module, imported by the module', 'apps/api', {
    [`${C}/.x/b11b.ts`]: "import { OrdersService } from '../../orders/orders.service.js';\nexport const p = OrdersService;\n",
    [`${C}/b11b-user.ts`]: "export { p } from './.x/b11b.js';\n",
  }),
  f('B12', '.. paths that leave and re-enter', 'apps/api', { [`${C}/b12.ts`]: [
    "import { OrdersService as A } from '../../modules/orders/orders.service.js';",
    "import { OrdersService as B } from '../catalog/../orders/orders.service.js';",
    "import { OrdersService as C } from '../../../src/modules/orders/orders.service.js';",
    "import { OrdersService as D } from '../../../../api/src/modules/orders/orders.service.js';",
    'export const p = [A, B, C, D];', ''].join('\n') }),
  f('B13', 'module augmentation of another module', 'apps/api', { [`${C}/b13.ts`]: "declare module '../orders/orders.service.js' {\n  interface OrdersService {\n    probe(): void;\n  }\n}\nexport const p = 1;\n" }),
  f('B14', 'alias of an imported binding along an allowed edge (orders -> demo)', 'apps/api', { [`${M}/orders/b14.ts`]: "import { scopeFor } from '../demo/scope.js';\nexport const orderScope = scopeFor;\n" }),
  f('B15', 'namespace import passed on', 'apps/api', { [`${M}/orders/b15.ts`]: "import * as demo from '../demo/scope.js';\nexport { demo };\n" }),
  f('B15b', 'renamed export of an imported binding', 'apps/api', { [`${M}/orders/b15b.ts`]: "import { scopeFor } from '../demo/scope.js';\nexport { scopeFor as orderScope };\n" }),
  f('B15c', 'domain passed on by an allowed module', 'apps/api', { [`${M}/orders/b15c.ts`]: "import { quoteBowl } from '@poke-life/domain';\nexport { quoteBowl };\n" }),
  f('B15d', 'export * from domain by an allowed module', 'apps/api', { [`${M}/orders/b15d.ts`]: "export * from '@poke-life/domain';\n" }),
  f('B16', 'require() bound to a const, then exported (.cts)', 'apps/api', { [`${M}/orders/b16.cts`]: "const demo = require('../demo/scope.js');\nexport { demo };\n" }),
  f('B17', 'common re-exporting a module', 'apps/api', { [`${API}/common/b17.ts`]: "export { OrdersService } from '../modules/orders/orders.service.js';\n" }),
  f('B18', 'outside file re-exporting a product module, imported by a module', 'apps/api', {
    [`${API}/health/b18.ts`]: "export { OrdersService } from '../modules/orders/orders.service.js';\n",
    [`${C}/b18-user.ts`]: "export { OrdersService } from '../../health/b18.js';\n",
  }),
  f('B19', 'test helper re-exporting a module, imported by a non-test module file', 'apps/api', { [`${C}/b19.ts`]: "export { startApp } from '../../../test/setup/app.js';\n" }),
  f('B20', 'file: URL specifier', 'apps/api', { [`${C}/b20.ts`]: "export const p = () => import('file:///repo/apps/api/src/modules/orders/orders.service.js');\n" }),
  f('B21', 'createRequire', 'apps/api', { [`${C}/b21.ts`]: "import { createRequire } from 'node:module';\nconst load = createRequire(import.meta.url);\nexport const p = (): unknown => load('../orders/orders.service.js');\n" }),
  f('P01', 'domain: bare fs', 'packages/domain', { [`${D}/p01.ts`]: "import { readFileSync } from 'fs';\nexport const p = readFileSync;\n" }),
  f('P02', 'domain: node:fs/promises dynamic', 'packages/domain', { [`${D}/p02.ts`]: "export const p = () => import('node:fs/promises');\n" }),
  f('P03', 'domain: export * from a framework', 'packages/domain', { [`${D}/p03.ts`]: "export * from '@nestjs/common';\n" }),
  f('P03b', 'domain: export {} from a framework', 'packages/domain', { [`${D}/p03b.ts`]: "export { Injectable } from '@nestjs/common';\n" }),
  f('P04', 'domain: require in .cts', 'packages/domain', { [`${D}/p04.cts`]: "const fs = require('fs');\nexport { fs };\n" }),
  f('P05', 'domain: process.getBuiltinModule', 'packages/domain', { [`${D}/p05.ts`]: "export const p = () => process.getBuiltinModule('node:fs');\n" }),
  f('P06', 'domain: @poke-life/contracts', 'packages/domain', { [`${D}/p06.ts`]: "import { z } from 'zod';\nimport type { OrderView } from '@poke-life/contracts';\nexport type P = OrderView;\nexport const q = z;\n" }),
  f('P07', 'domain: relative into apps/api', 'packages/domain', { [`${D}/p07.ts`]: "import type { OrdersService } from '../../../apps/api/src/modules/orders/orders.service.js';\nexport type P = OrdersService;\n" }),
  f('P08', 'domain: dot folder file importing node:fs', 'packages/domain', { [`${D}/.x/p08.ts`]: "import { readFileSync } from 'node:fs';\nexport const p = readFileSync;\n" }),
  f('P09', 'domain: importing its own vitest config (inside the package root)', 'packages/domain', { [`${D}/p09.ts`]: "import config from '../vitest.config.js';\nexport const p = config;\n" }),
  f('P10', 'contracts: zod lookalike zod-x', 'packages/contracts', { [`${K}/p10.ts`]: "import { x } from 'zod-x';\nexport const p = x;\n" }),
  f('P11', 'domain: .mts file importing node:fs', 'packages/domain', { [`${D}/p11.mts`]: "import { readFileSync } from 'node:fs';\nexport const p = readFileSync;\n" }),
  f('P12', 'domain: a .d.ts importing a framework', 'packages/domain', { [`${D}/p12.d.ts`]: "import type { Type } from '@nestjs/common';\nexport type P = Type;\n" }),
  f('P13', 'domain: triple-slash types node', 'packages/domain', { [`${D}/p13.ts`]: '/// <reference types="node" />\nexport const p = 1;\n' }),
];
