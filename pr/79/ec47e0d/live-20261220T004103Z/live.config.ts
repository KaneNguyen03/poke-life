import { resolve } from 'node:path';
import { defineConfig } from '@playwright/test';
import base from '../../playwright.config';

const root = resolve(__dirname, '../..');
const servers = Array.isArray(base.webServer) ? base.webServer : [];

export default defineConfig({
  ...base,
  testDir: __dirname,
  testMatch: 'live.spec.ts',
  outputDir: resolve(__dirname, 'live-artifacts'),
  reporter: [['list']],
  retries: 0,
  use: { ...base.use, video: 'off', colorScheme: 'light' },
  webServer: servers.slice(1).map((server) => ({ ...server, cwd: root })),
});
