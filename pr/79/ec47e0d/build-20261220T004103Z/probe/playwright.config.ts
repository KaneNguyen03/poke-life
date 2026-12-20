import { resolve } from 'node:path';
import { defineConfig } from '@playwright/test';
import base from '../../playwright.config';

const root = resolve(__dirname, '../..');

export default defineConfig({
  ...base,
  testDir: __dirname,
  testMatch: 'probe.spec.ts',
  outputDir: resolve(__dirname, 'artifacts'),
  reporter: [['list']],
  retries: 0,
  use: { ...base.use, video: 'off' },
  webServer: (Array.isArray(base.webServer) ? base.webServer : []).map((server) => ({
    ...server,
    cwd: root,
  })),
});
