import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defaultClientConditions, defaultServerConditions, defineConfig } from 'vite';

// In development Vite proxies /api to the API, so the browser sees one origin. Both ports are per
// checkout (scripts/dev-env.mjs sets PORT and POKE_WEB_PORT); 3000 and 5173 apply only outside it.
// The source condition makes workspace packages resolve to src/, so dev, build and tests need no
// prebuild. ssr covers Vitest's default node environment.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { conditions: ['@poke-life/source', ...defaultClientConditions] },
  ssr: { resolve: { conditions: ['@poke-life/source', ...defaultServerConditions] } },
  server: {
    port: Number(process.env.POKE_WEB_PORT ?? 5173),
    strictPort: true,
    proxy: { '/api': `http://localhost:${process.env.PORT ?? 3000}` },
  },
});
