import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const env = (name) =>
  execFileSync('node', ['scripts/dev-env.mjs', '--get', name], { cwd: '<clone>' })
    .toString()
    .trim();

export const WEB = env('WEB_ORIGINS').split(',')[0];
export const API = `http://localhost:${env('PORT')}/api/v1`;
export const CAPTURES = '<home>/qa/pr71-r2/captures';
mkdirSync(CAPTURES, { recursive: true });

export const lines = [];
export const log = (...parts) => {
  const line = parts.map((p) => (typeof p === 'string' ? p : JSON.stringify(p))).join(' ');
  lines.push(line);
  console.log(line);
};
export const save = (file) => writeFileSync(file, `${lines.join('\n')}\n`);

export const browser = await chromium.launch();

export async function newPage(width = 1440, height = 900, locale = 'en') {
  const context = await browser.newContext({
    viewport: { width, height },
    reducedMotion: 'reduce',
    locale: locale === 'vi' ? 'vi-VN' : 'en-US',
  });
  const page = await context.newPage();
  return { context, page };
}

export function recordWrites(page, into) {
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (!url.pathname.startsWith('/api/v1/admin/') || request.method() === 'GET') return;
    const body = request.postData();
    into.push({ method: request.method(), path: url.pathname.replace('/api/v1', ''), body: body ? JSON.parse(body) : null });
  });
}

export async function adminSignIn(page) {
  await page.goto(`${WEB}/admin/login`);
  await page.locator('main input[type="email"]').fill('admin@dev.poke');
  await page.locator('main input[type="password"]').fill('poke-dev-password');
  await page.locator('main form button[type="submit"]').click();
  await page.waitForURL(/\/admin$/);
}

export async function openCatalog(page) {
  await page.goto(`${WEB}/admin/catalog`);
  await page.locator('tr[data-ingredient]').first().waitFor();
}

export const active = (page) =>
  page.evaluate(() => {
    const element = document.activeElement;
    if (!element || element === document.body) return 'body';
    const dialog = element.closest('dialog') ? 'in-dialog ' : '';
    const row = element.closest('[data-ingredient],[data-product]');
    const where = row ? ` @${row.getAttribute('data-ingredient') ?? row.getAttribute('data-product')}` : '';
    const name = element.getAttribute('name') ? ` name=${element.getAttribute('name')}` : '';
    return `${dialog}${element.tagName.toLowerCase()} "${(element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)}"${name}${where}`;
  });

export const dialog = (page) => page.locator('dialog[open]');

export async function apiToken(slot = 'admin', email = 'admin@dev.poke') {
  const response = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-requested-with': 'poke-web',
      origin: WEB,
      'x-poke-slot': slot,
    },
    body: JSON.stringify({ email, password: 'poke-dev-password' }),
  });
  return (await response.json()).accessToken;
}

export async function apiGet(path, token) {
  const response = await fetch(`${API}${path}`, { headers: { authorization: `Bearer ${token}` } });
  return response.json();
}

export async function adminCatalog(token) {
  return {
    ingredients: await apiGet('/admin/ingredients?limit=50', token),
    products: await apiGet('/admin/products?limit=50', token),
  };
}
