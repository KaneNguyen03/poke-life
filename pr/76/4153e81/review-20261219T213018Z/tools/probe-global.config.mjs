import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: '.',
  testMatch: 'plain.spec.ts',
  reporter: [['list'], ['allure-playwright', { resultsDir: '<scratch>/allure-pw-global', globalLabels: { feature: 'Admin users' } }]],
});
