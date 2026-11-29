import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'prisma/config';

// Prisma 7 reads the connection URL from here, not from the schema. Locally it comes from the root
// .env, which scripts/dev-env.mjs first rewrites for this checkout (so a stale or copied .env cannot
// point `npx prisma` at another checkout's database); in CI the job sets DATABASE_URL. Variables
// already set win.
const root = resolve(import.meta.dirname, '../..');
execFileSync(process.execPath, [resolve(root, 'scripts/dev-env.mjs'), '--sync'], {
  stdio: ['ignore', 'ignore', 'inherit'],
});
const envFile = resolve(root, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // `prisma generate` needs no database, so a missing URL only fails the commands that connect.
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
