import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['probe/**/*.probe.ts'],
    testTimeout: 0,
    reporters: ['dot'],
  },
});
