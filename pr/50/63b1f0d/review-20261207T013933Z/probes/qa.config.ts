import { defineConfig } from '@playwright/test';
import base from '../clone/playwright.config';

const clone = '/tmp/tmp.Ua3wcltSDp/clone';
const servers = Array.isArray(base.webServer) ? base.webServer : [];

export default defineConfig({
  ...base,
  testDir: '/tmp/tmp.Ua3wcltSDp/qa',
  testMatch: '*.qa.ts',
  outputDir: '/tmp/tmp.Ua3wcltSDp/qa-out/artifacts',
  reporter: [['list']],
  timeout: 180_000,
  webServer: servers.map((server) => ({ ...server, cwd: clone })),
});
