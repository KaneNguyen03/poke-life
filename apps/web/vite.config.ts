import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defaultClientConditions, defaultServerConditions, defineConfig } from 'vite';

// In development the API runs on :3000 and Vite proxies /api to it, so the browser sees one origin.
// The source condition makes workspace packages resolve to src/, so dev, build and tests need no
// prebuild. ssr covers Vitest's default node environment.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { conditions: ['@poke-life/source', ...defaultClientConditions] },
  ssr: { resolve: { conditions: ['@poke-life/source', ...defaultServerConditions] } },
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': 'http://localhost:3000' },
  },
});
