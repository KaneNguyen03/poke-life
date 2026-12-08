import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { allureReporters } from '@poke-life/config/allure';
import { defaultClientConditions, defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

// In development and preview Vite proxies /api to the API, the realtime socket's WebSocket upgrade
// included (ws), so the browser sees one origin. `vite preview` uses server.proxy when preview.proxy
// is unset (https://vite.dev/config/preview-options#preview-proxy). Both ports are per
// checkout: scripts/dev-env.mjs checks them (a taken port stops here, naming the variable) and
// writes them to the root .env. 3000 and 5173 apply only to builds and tests.
// The source condition makes workspace packages resolve to src/, so dev, build and tests need no
// prebuild. ssr covers Vitest's default node environment.
export default defineConfig(({ command }) => {
  if (command === 'serve' && !process.env.VITEST) {
    const root = resolve(import.meta.dirname, '../..');
    try {
      execFileSync(
        process.execPath,
        [resolve(root, 'scripts/dev-env.mjs'), '--free', 'POKE_WEB_PORT'],
        {
          stdio: 'inherit',
        },
      );
    } catch {
      process.exit(1);
    }
    if (existsSync(resolve(root, '.env'))) process.loadEnvFile(resolve(root, '.env'));
  }
  return {
    plugins: [react(), tailwindcss()],
    test: { ...allureReporters() },
    resolve: { conditions: ['@poke-life/source', ...defaultClientConditions] },
    ssr: { resolve: { conditions: ['@poke-life/source', ...defaultServerConditions] } },
    server: {
      port: Number(process.env.POKE_WEB_PORT ?? 5173),
      strictPort: true,
      proxy: { '/api': { target: `http://localhost:${process.env.PORT ?? 3000}`, ws: true } },
    },
  };
});
