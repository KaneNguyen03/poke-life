import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defaultClientConditions, defineConfig } from 'vite';

// In development the API runs on :3000 and Vite proxies /api to it, so the browser sees one origin.
// The source condition makes workspace packages resolve to src/, so dev and build need no prebuild.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { conditions: ['@poke-life/source', ...defaultClientConditions] },
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': 'http://localhost:3000' },
  },
});
