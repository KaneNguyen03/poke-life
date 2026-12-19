import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: '.',
  testMatch: 'helper.spec.ts',
  reporter: [['list'], ['allure-playwright', { resultsDir: '<scratch>/allure-pw-mts' }]],
});
