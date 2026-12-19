import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: '.',
  testMatch: 'forms.spec.ts',
  reporter: [['list'], ['allure-playwright', { resultsDir: '<scratch>/allure-pw-forms' }]],
});
