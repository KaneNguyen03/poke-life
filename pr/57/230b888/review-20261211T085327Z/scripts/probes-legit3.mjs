const M = 'apps/api/src/modules';
export default [
  { id: 'L18', ws: 'apps/api', expect: 'pass', what: "a module's Nest module listing PrismaModule in exports",
    write: { [`${M}/stats/stats.module.ts`]: "import { Module } from '@nestjs/common';\nimport { PrismaModule } from '../prisma/prisma.module.js';\n\n@Module({ imports: [PrismaModule], exports: [PrismaModule] })\nexport class StatsModule {}\n" } },
];
