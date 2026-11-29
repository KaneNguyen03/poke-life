import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'prisma/config';

// Prisma 7 reads the connection URL from here, not from the schema. Locally it comes from the root
// .env (copied from .env.example); in CI the job sets DATABASE_URL. Variables already set win.
const envFile = resolve(import.meta.dirname, '../../.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // `prisma generate` needs no database, so a missing URL only fails the commands that connect.
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
