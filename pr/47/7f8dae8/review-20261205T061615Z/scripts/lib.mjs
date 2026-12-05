import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

export const CLONE = '<scratch>/clone';
const require = createRequire(`${CLONE}/package.json`);
export const { chromium, expect } = require('@playwright/test');

const get = (name) =>
  execFileSync(process.execPath, ['scripts/dev-env.mjs', '--get', name], { cwd: CLONE, encoding: 'utf8' }).trim();
export const WEB = `http://localhost:${get('POKE_WEB_PORT')}`;
export const API = `http://localhost:${get('PORT')}/api/v1`;
const DB = get('POKE_DB_NAME');
export const DEV_PASSWORD = /^DEV_ACCOUNT_PASSWORD=(.*)$/m.exec(readFileSync(`${CLONE}/.env.example`, 'utf8'))[1].trim();

export function psql(sql) {
  return execFileSync(
    'scripts/docker.sh',
    ['compose', '-f', 'infra/compose.dev.yml', 'exec', '-T', 'db', 'psql', '-U', 'poke', '-d', DB, '-At', '-F', '|', '-v', 'ON_ERROR_STOP=1', '-c', sql],
    { cwd: CLONE, encoding: 'utf8' },
  ).trim();
}

const redact = (text) =>
  String(text)
    .replace(/localhost:\d+/g, 'localhost:<port>')
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '<jwt>');
let failures = 0;
export function log(step, ...parts) {
  console.log(redact(`[${step}] ${parts.map((p) => (typeof p === 'string' ? p : JSON.stringify(p))).join(' ')}`));
}
export function check(step, label, actual, expected) {
  const norm = (v) => JSON.stringify(v)?.replace(/ /g, ' ');
  const ok = norm(actual) === norm(expected);
  if (!ok) failures += 1;
  log(step, ok ? 'PASS' : 'FAIL', label, 'got', actual, ok ? '' : `expected ${JSON.stringify(expected)}`);
  return ok;
}
export const failed = () => failures;

export async function api(path, { token, method = 'GET', body } = {}) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text.slice(0, 200);
  }
  return { status: response.status, body: json };
}

export function tokens(context) {
  const held = { customer: null, admin: null };
  context.on('response', async (response) => {
    const url = new URL(response.url());
    const request = response.request();
    if (request.method() !== 'POST' || !response.ok()) return;
    const p = url.pathname;
    if (!['/api/v1/demo/sandboxes', '/api/v1/auth/refresh', '/api/v1/auth/login'].includes(p)) return;
    try {
      const body = await response.json();
      const slot = p === '/api/v1/demo/sandboxes' ? 'customer' : (request.headers()['x-poke-slot'] ?? 'customer');
      if (body && typeof body.accessToken === 'string') held[slot] = body.accessToken;
    } catch {
      return;
    }
  });
  return held;
}

export function shop(page) {
  const header = page.getByRole('banner');
  return {
    async startDemo() {
      const answer = page.waitForResponse(
        (r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/demo/sandboxes',
      );
      await page.getByRole('button', { name: 'Try the demo' }).first().click();
      const status = (await answer).status();
      if (status === 201) await expect(page.getByRole('button', { name: 'Try the demo' })).toBeHidden();
      return status;
    },
    async buildBowl(slugs) {
      await header.getByRole('link', { name: 'Build a bowl' }).click();
      for (const slug of slugs)
        await page.locator(`li[data-slug="${slug}"]`).locator('[data-action="add"]').click();
      return page.getByTestId('bowl-summary');
    },
    async addToCart() {
      await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
      await page.waitForURL('**/cart');
    },
    async toCheckout() {
      if (new URL(page.url()).pathname !== '/cart')
        await header.getByRole('link', { name: /^Cart/ }).click();
      await page.getByRole('link', { name: 'Checkout', exact: true }).click();
      await page.waitForURL('**/checkout');
    },
    async choose(method) {
      await page.getByLabel(method === 'card' ? 'Card (simulated)' : 'Cash on delivery').check();
    },
    async signIn(email, password) {
      await page.getByLabel('Email').fill(email);
      await page.getByLabel('Password').fill(password);
      await page.getByRole('button', { name: 'Sign in', exact: true }).last().click();
    },
    async signOut() {
      await header.getByRole('button', { name: 'Sign out' }).click();
    },
    placeButton: () => page.locator('[data-action="place-order"]'),
    cartCount: () => page.getByTestId('cart-count').textContent(),
    storedCart: () => page.evaluate(() => localStorage.getItem('poke-cart')),
  };
}

export const ORDER_PAGE = /\/(?:pay|order-placed)\/([0-9a-f-]{36})$/;
export const idOf = (page) => ORDER_PAGE.exec(new URL(page.url()).pathname)?.[1];
export const SAUCE_BOWL = ['rice', 'salmon', 'edamame', 'shoyu'];

export function orderRows(where) {
  const out = psql(
    `select o.id, o.status, p.method, p.status, o.total_vnd, o.total_kcal, o.idempotency_key, coalesce(o.note, ''), o.contact_name from orders o join payments p on p.order_id = o.id where ${where} order by o.created_at, o.number`,
  );
  return out === ''
    ? []
    : out.split('\n').map((line) => {
        const [id, status, method, payment, totalVnd, totalKcal, key, note, contactName] = line.split('|');
        return { id, status, method, payment, totalVnd: Number(totalVnd), totalKcal: Number(totalKcal), key, note, contactName };
      });
}

export async function userIdOf(token) {
  const me = await api('/me', { token });
  return me.body.id;
}

export function orderPosts(page) {
  const posts = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/v1/orders') {
      const body = JSON.parse(r.postData() ?? '{}');
      posts.push({ key: r.headers()['idempotency-key'], note: body.note ?? null, lines: body.lines?.length, contactName: body.contactName });
    }
  });
  page.on('response', (r) => {
    if (r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/orders') {
      const match = posts.findLast((p) => p.key === r.request().headers()['idempotency-key'] && p.status === undefined);
      if (match) match.status = r.status();
    }
  });
  return posts;
}

export const shortKeys = (keys) => {
  const seen = [];
  return keys.map((k) => {
    if (!seen.includes(k)) seen.push(k);
    return `k${seen.indexOf(k) + 1}`;
  });
};

export async function customerId(held) {
  for (let i = 0; i < 50 && held.customer === null; i += 1) await new Promise((r) => setTimeout(r, 100));
  return userIdOf(held.customer);
}
