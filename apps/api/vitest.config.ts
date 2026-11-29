import swc from 'unplugin-swc';
import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

// SWC compiles the decorators and their metadata, which Nest's dependency injection reads.
// The source condition makes workspace packages resolve to src/, so tests need no build.
export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  ssr: { resolve: { conditions: ['@poke-life/source', ...defaultServerConditions] } },
  test: { include: ['src/**/*.test.ts'] },
});
