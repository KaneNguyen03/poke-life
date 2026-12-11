const M = 'apps/api/src/modules';
const fail = (id, what, write) => ({ id, what, ws: 'apps/api', expect: 'fail', write });
const pass = (id, what, write) => ({ id, what, ws: 'apps/api', expect: 'pass', write });
export default [
  fail('H01', 'an infrastructure module re-exporting a product module', { [`${M}/prisma/h01.ts`]: "export { OrdersService } from '../orders/orders.service.js';\n" }),
  fail('H02', 'an infrastructure module re-exporting @poke-life/domain', { [`${M}/logger/h02.ts`]: "export * from '@poke-life/domain';\n" }),
  fail('H03', 'chain: prisma re-exports demo, catalog re-exports prisma (catalog may not reach demo)', {
    [`${M}/prisma/h03.ts`]: "export * from '../demo/scope.js';\n",
    [`${M}/catalog/h03-user.ts`]: "export * from '../prisma/h03.js';\n",
  }),
  fail('H04', 'chain through a passed-on binding: prisma imports orders and exports it; catalog renames it on', {
    [`${M}/prisma/h04.ts`]: "import { OrdersService } from '../orders/orders.service.js';\nexport { OrdersService };\n",
    [`${M}/catalog/h04-user.ts`]: "export { OrdersService as Orders } from '../prisma/h04.js';\n",
  }),
  fail('H05', 'chain through config: config re-exports domain types; payments re-exports config', {
    [`${M}/config/h05.ts`]: "export type { BowlQuote } from '@poke-life/domain';\n",
    [`${M}/payments/h05-user.ts`]: "export type * from '../config/h05.js';\n",
  }),
  fail('H06', 'an infrastructure module re-exporting an infrastructure module it may not import (http -> prisma)', { [`${M}/http/h06.ts`]: "export * from '../prisma/prisma.service.js';\n" }),
  fail('H07', 'a product module re-exporting another product module it may import (export *)', { [`${M}/orders/h07.ts`]: "export * from '../catalog/catalog.service.js';\n" }),
  fail('H08', 'a product module passing on a binding of another product module under a new name', { [`${M}/orders/h08.ts`]: "import { CatalogService } from '../catalog/catalog.service.js';\nexport { CatalogService as Catalog };\n" }),
  fail('H09', 'a type-only re-export of another product module', { [`${M}/payments/h09.ts`]: "export type { OrdersService } from '../orders/orders.service.js';\n" }),
  fail('H10', 'catalog re-exporting @poke-life/domain', { [`${M}/catalog/h10.ts`]: "export { quoteBowl } from '@poke-life/domain';\n" }),
  fail('H11', 'common re-exporting an infrastructure module', { ['apps/api/src/common/h11.ts']: "export { PrismaService } from '../modules/prisma/prisma.service.js';\n" }),
  pass('V01', 'a product module: export * from an infrastructure module', { [`${M}/catalog/v01.ts`]: "export * from '../http/routes.js';\n" }),
  pass('V02', 'a product module: renamed and type-only re-exports of infrastructure', { [`${M}/catalog/v02.ts`]: "export { PrismaService as Db } from '../prisma/prisma.service.js';\nexport type { AppConfig } from '../config/app-config.js';\n" }),
  pass('V03', 'a product module passing on an infrastructure binding it imported', { [`${M}/catalog/v03.ts`]: "import { PrismaService } from '../prisma/prisma.service.js';\nexport { PrismaService };\nexport default PrismaService;\n" }),
  pass('V04', 'outside code (health) re-exporting an infrastructure module', { ['apps/api/src/health/v04.ts']: "export { PrismaService } from '../modules/prisma/prisma.service.js';\n" }),
];
