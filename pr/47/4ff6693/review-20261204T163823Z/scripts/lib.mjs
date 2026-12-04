import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

export const CLONE = '<scratch>/clone';
const require = createRequire(`${CLONE}/package.json`);
export const { chromium, expect } = require('@playwright/test');

const get = (name) =>
  execFileSync(process.execPath, ['scripts/dev-env.mjs', '--get', name], { cwd: CLONE, encoding: 'utf8' }).trim();
export const WEB = `http://localhost:${get('POKE_WEB_PORT')}`;
export const API = `http://localhost:${get('PORT')}/api/v1`;
const DB = get('POKE_DB_NAME');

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

export async function api(path, { token, method = 'GET', body, headers = {} } = {}) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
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
    const isDemo = url.pathname === '/api/v1/demo/sandboxes';
    const isRefresh = url.pathname === '/api/v1/auth/refresh';
    const isLogin = url.pathname === '/api/v1/auth/login';
    if (!isDemo && !isRefresh && !isLogin) return;
    try {
      const body = await response.json();
      const slot = isDemo ? 'customer' : (request.headers()['x-poke-slot'] ?? 'customer');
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
    `select o.id, o.status, p.method, p.status, o.total_vnd, o.total_kcal, o.idempotency_key from orders o join payments p on p.order_id = o.id where ${where} order by o.created_at, o.number`,
  );
  return out === ''
    ? []
    : out.split('\n').map((line) => {
        const [id, status, method, payment, totalVnd, totalKcal, key] = line.split('|');
        return { id, status, method, payment, totalVnd: Number(totalVnd), totalKcal: Number(totalKcal), key };
      });
}

export async function userIdOf(token) {
  const me = await api('/me', { token });
  return me.body.id;
}
