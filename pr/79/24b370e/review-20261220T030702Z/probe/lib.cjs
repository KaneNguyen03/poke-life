const { createRequire } = require('node:module');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const CLONE = '<scratch>/clone';
const req = createRequire(path.join(CLONE, 'package.json'));
const { chromium, expect } = req('@playwright/test');
const { io } = req('socket.io-client');

const CAPTURES = `<home>/qa/pr79-r2/captures/${process.env.CAP_DIR || 'misc'}`;
const LOGS = '<scratch>/logs/live';
fs.mkdirSync(CAPTURES, { recursive: true });
fs.mkdirSync(LOGS, { recursive: true });

const env = (name) =>
  execFileSync(process.execPath, [path.join(CLONE, 'scripts/dev-env.mjs'), '--get', name], {
    cwd: CLONE,
    encoding: 'utf8',
  }).trim();
const WEB_PORT = env('POKE_WEB_PORT');
const API_PORT = env('PORT');
const WEB = `http://localhost:${WEB_PORT}`;
const API = `http://localhost:${API_PORT}`;

const SOCKET_PATH = '/api/v1/socket.io/';
let ipCounter = Number(process.env.PROBE_IP_BASE ?? '1');
const nextIp = () => `2001:db8:${(ipCounter++).toString(16)}:79::1`;

const t0 = Date.now();
const lines = [];
function log(file, ...parts) {
  const line = `[+${String(Date.now() - t0).padStart(6)} ms] ${parts.join(' ')}`;
  lines.push(line);
  fs.appendFileSync(path.join(LOGS, file), `${line}\n`);
  console.log(line);
}

async function newContext(browser, options = {}) {
  return browser.newContext({
    baseURL: WEB,
    viewport: { width: 1280, height: 800 },
    extraHTTPHeaders: { 'cf-connecting-ip': nextIp() },
    ...options,
  });
}

function recordFrames(page, label) {
  const frames = [];
  page.on('websocket', (socket) => {
    if (new URL(socket.url()).pathname !== SOCKET_PATH) return;
    socket.on('framereceived', (frame) => frames.push({ at: Date.now(), label, payload: String(frame.payload) }));
  });
  return frames;
}

async function startDemo(page) {
  await page.goto('/');
  const answer = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/api/v1/demo/sandboxes',
  );
  await page.getByRole('button', { name: 'Try the demo' }).click();
  const started = await answer;
  if (started.status() !== 201) throw new Error(`demo ${started.status()}`);
  const body = await started.json();
  await expect(page.getByRole('button', { name: 'Try the demo' })).toBeHidden();
  return body;
}

async function openAdminView(context, page) {
  const token = new Promise((resolve) => {
    const take = (response) => {
      const request = response.request();
      if (
        request.method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/auth/refresh' &&
        request.headers()['x-poke-slot'] === 'admin' &&
        response.ok()
      ) {
        context.off('response', take);
        void response.json().then((b) => resolve(b.accessToken));
      }
    };
    context.on('response', take);
  });
  const opened = context.waitForEvent('page');
  await page.getByRole('button', { name: 'Open admin view' }).click();
  const adminPage = await opened;
  const accessToken = await token;
  await adminPage.waitForURL('**/admin');
  await expect(adminPage.getByTestId('current-user')).toContainText('Demo admin');
  return { adminPage, accessToken };
}

async function apiPost(page, accessToken, p, body) {
  return page.evaluate(
    async ({ p, accessToken, body }) => {
      const r = await fetch(p, {
        method: 'POST',
        headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      return { status: r.status, body: await r.json().catch(() => null) };
    },
    { p, accessToken, body },
  );
}

async function apiGet(page, accessToken, p) {
  return page.evaluate(
    async ({ p, accessToken }) => {
      const r = await fetch(p, { headers: { authorization: `Bearer ${accessToken}` } });
      return { status: r.status, body: await r.json().catch(() => null) };
    },
    { p, accessToken },
  );
}

function psql(sql) {
  return execFileSync(
    path.join(CLONE, 'scripts/docker.sh'),
    ['compose', '-f', 'infra/compose.dev.yml', 'exec', '-T', 'db', 'psql', '-U', 'poke', '-d', env('POKE_DB_NAME'), '-At', '-c', sql],
    { cwd: CLONE, encoding: 'utf8' },
  ).trim();
}

function compose(...args) {
  return execFileSync(path.join(CLONE, 'scripts/docker.sh'), ['compose', '-f', 'infra/compose.dev.yml', ...args], {
    cwd: CLONE,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function nodeSocket(accessToken) {
  return io(`${API}/rt`, {
    path: SOCKET_PATH,
    transports: ['websocket'],
    forceNew: true,
    auth: { token: accessToken },
    extraHeaders: { origin: WEB },
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = {
  chromium, expect, io, CAPTURES, LOGS, WEB, API, WEB_PORT, API_PORT, SOCKET_PATH, CLONE,
  log, newContext, recordFrames, startDemo, openAdminView, apiPost, apiGet, psql, compose, nodeSocket, sleep, nextIp, env,
};
