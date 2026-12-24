import { resolve } from 'node:path';
import { defineConfig } from '@playwright/test';
import base from '../../playwright.config';

const root = resolve(__dirname, '../..');
const out = process.env.PROBE_OUT ?? resolve(__dirname, 'out');
const dist = process.env.PROBE_DIST;
const servers = Array.isArray(base.webServer) ? base.webServer : [];

export default defineConfig({
  ...base,
  testDir: process.env.PROBE_TESTDIR ?? __dirname,
  testMatch: process.env.PROBE_MATCH ?? '*.probe.ts',
  outputDir: `${out}/artifacts`,
  reporter: [['list']],
  retries: 0,
  timeout: 900_000,
  webServer: servers.map((server, i) => ({
    ...server,
    cwd: root,
    command:
      i === 1 && dist !== undefined ? `${String(server.command)} --outDir ${dist}` : server.command,
  })),
});
