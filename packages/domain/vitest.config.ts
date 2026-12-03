import { allureReporters } from '@poke-life/config/allure';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Verbose, so the test report lists every row of the transition tables.
    reporters: ['verbose'],
    ...allureReporters(['verbose']),
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts'],
      reporter: ['text', 'text-summary'],
      // `npm test` (what CI's unit job runs) fails when line coverage drops below 95 %.
      thresholds: { lines: 95 },
    },
  },
});
