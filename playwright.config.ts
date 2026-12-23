import { execFileSync } from 'node:child_process';
import { isAbsolute, resolve } from 'node:path';
import { defineConfig, devices, type ReporterDescription } from '@playwright/test';

const checkoutValue = (name: string) =>
  execFileSync(process.execPath, [resolve(__dirname, 'scripts/dev-env.mjs'), '--get', name], {
    encoding: 'utf8',
  }).trim();

const apiPort = checkoutValue('PORT');
const webPort = checkoutValue('POKE_WEB_PORT');
const inCi = Boolean(process.env.CI);

function allureReporter(): ReporterDescription[] {
  const resultsDir = process.env.ALLURE_RESULTS_DIR;
  if (resultsDir === undefined) return [];
  if (!isAbsolute(resultsDir))
    throw new Error(
      `playwright.config.ts: ALLURE_RESULTS_DIR must be an absolute path, so no run writes results into the repository (got "${resultsDir}")`,
    );
  return [['allure-playwright', { resultsDir }]];
}

const allure = allureReporter();

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.spec.ts',
  outputDir: 'reports/e2e/artifacts',
  reporter: [['list'], ['junit', { outputFile: 'reports/e2e/junit.xml' }], ...allure],
  workers: 1,
  fullyParallel: false,
  retries: inCi ? 1 : 0,
  forbidOnly: inCi,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${webPort}`,
    actionTimeout: 15_000,
    navigationTimeout: 15_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: allure.length > 0 ? 'on' : 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npm run start -w @poke-life/api',
      url: `http://localhost:${apiPort}/api/v1/readyz`,
      env: { TRUSTED_PROXY_IPS: '127.0.0.1,::1', ANTHROPIC_API_KEY: '' },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npm run preview -w @poke-life/web -- --port ${webPort}`,
      url: `http://localhost:${webPort}`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
