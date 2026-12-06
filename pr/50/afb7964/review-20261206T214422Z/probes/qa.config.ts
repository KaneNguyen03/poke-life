import { defineConfig } from '@playwright/test';
import base from '../clone/playwright.config';

const clone = '/tmp/tmp.2fctDPteU0/clone';
const servers = Array.isArray(base.webServer) ? base.webServer : [];

export default defineConfig({
  ...base,
  testDir: '/tmp/tmp.2fctDPteU0/qa',
  testMatch: '*.qa.ts',
  outputDir: '/tmp/tmp.2fctDPteU0/qa-out/artifacts',
  reporter: [['list']],
  timeout: 180_000,
  webServer: servers.map((server) => ({ ...server, cwd: clone })),
});
