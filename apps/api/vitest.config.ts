import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import swc from 'unplugin-swc';
import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

// Database tests read DATABASE_URL from the root .env locally; CI sets it. Variables already set win.
const envFile = resolve(import.meta.dirname, '../../.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

// SWC compiles the decorators and their metadata, which Nest's dependency injection reads.
// The source condition makes workspace packages resolve to src/, so tests need no build.
// Two projects: `unit` needs no database (`npm test`); `int` runs `*.int.test.ts` against a real
// Postgres, one schema per file (`npm run test:int`, the CI `api` job).
export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  ssr: { resolve: { conditions: ['@poke-life/source', ...defaultServerConditions] } },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.test.ts', 'prisma/**/*.test.ts'],
          exclude: ['**/*.int.test.ts'],
          env: {
            // Port 1 is closed, so no unit test can reach a database by accident.
            DATABASE_URL: 'postgresql://poke:poke@127.0.0.1:1/poke',
            JWT_SECRET: 'unit-test-secret-that-is-long-enough',
          },
        },
      },
      {
        extends: true,
        test: {
          name: 'int',
          include: ['src/**/*.int.test.ts', 'prisma/**/*.int.test.ts', 'test/**/*.int.test.ts'],
          testTimeout: 20_000,
          hookTimeout: 30_000,
        },
      },
    ],
  },
});
