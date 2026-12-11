const M = 'apps/api/src/modules';
export default [
  { id: 'L15', ws: 'apps/api', expect: 'pass', what: 'a product module re-exporting an infrastructure module (every module may import prisma)',
    write: { [`${M}/stats/index.ts`]: "export { PrismaService } from '../prisma/prisma.service.js';\n" } },
  { id: 'L16', ws: 'apps/api', expect: 'pass', what: 'an infrastructure module re-exporting config (the one edge it has)',
    write: { [`${M}/logger/index.ts`]: "export { AppConfig } from '../config/app-config.js';\n" } },
  { id: 'L17', ws: 'apps/api', expect: 'pass', what: 'a module re-exporting a contracts type',
    write: { [`${M}/stats/types.ts`]: "export type { HealthResponse } from '@poke-life/contracts';\n" } },
];
