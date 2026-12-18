import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

export const CLONE = process.env.CLONE ?? '<worktree>';
const require = createRequire(join(CLONE, 'package.json'));
export const { chromium } = require('@playwright/test');

export const envValue = (name) =>
  execFileSync(process.execPath, [join(CLONE, 'scripts/dev-env.mjs'), '--get', name], { encoding: 'utf8' }).trim();
export const WEB = process.env.WEB_URL ?? `http://localhost:${envValue('POKE_WEB_PORT')}`;
export const API = `http://localhost:${envValue('PORT')}`;

export function outDir(name) {
  const dir = join(process.env.OUTROOT ?? '<scratch>/out', name);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function stepLogger(dir) {
  let n = 0;
  return (name, data) => {
    n += 1;
    const file = join(dir, `${String(n).padStart(2, '0')}-${name}.json`);
    writeFileSync(file, JSON.stringify(data, null, 2));
    appendFileSync(join(dir, 'progress.log'), `${new Date().toISOString()} ${file.split('/').pop()}\n`);
    console.log(`step ${name}:`, JSON.stringify(data).slice(0, 400));
  };
}

export async function launch() {
  return chromium.launch({ headless: true });
}

export async function newContext(browser, ip, opts = {}) {
  return browser.newContext({
    baseURL: WEB,
    viewport: { width: 390, height: 844 },
    extraHTTPHeaders: { 'cf-connecting-ip': ip },
    ...opts,
  });
}

export async function setLang(page, lang) {
  const button = page.locator(`header button[lang="${lang}"]`);
  if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click();
  await page.waitForFunction((l) => document.documentElement.lang === l, lang);
}

export async function setView(page, { width, scheme, lang }) {
  await page.setViewportSize({ width, height: width >= 1024 ? 900 : 844 });
  await page.emulateMedia({ colorScheme: scheme });
  if (lang) await setLang(page, lang);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
}

export async function startDemo(page) {
  const answer = page.waitForResponse(
    (r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/demo/sandboxes',
  );
  await page.getByRole('button', { name: 'Try the demo' }).first().click();
  const res = await answer;
  const body = await res.json();
  return { status: res.status(), accessToken: body.accessToken };
}

export async function openAdminView(page, context) {
  const token = new Promise((resolve) => {
    const take = (response) => {
      const req = response.request();
      if (
        req.method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/auth/refresh' &&
        req.headers()['x-poke-slot'] === 'admin' &&
        response.ok()
      ) {
        context.off('response', take);
        void response.json().then((b) => resolve(b.accessToken));
      }
    };
    context.on('response', take);
  });
  const [adminPage] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: 'Open admin view' }).click(),
  ]);
  const accessToken = await token;
  await adminPage.waitForURL('**/admin');
  return { adminPage, accessToken };
}

export async function apiCall(page, method, path, token, body, headers = {}) {
  return page.evaluate(
    async ({ method, path, token, body, headers }) => {
      const r = await fetch(path, {
        method,
        headers: {
          ...(token ? { authorization: `Bearer ${token}` } : {}),
          ...(body ? { 'content-type': 'application/json' } : {}),
          ...headers,
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      let json = null;
      try {
        json = await r.json();
      } catch {}
      return { status: r.status, body: json };
    },
    { method, path, token, body, headers },
  );
}

export async function capture(page, dir, name) {
  const file = join(dir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  return file;
}

export const VIEWS = [];
for (const lang of ['en', 'vi'])
  for (const scheme of ['light', 'dark'])
    for (const width of [390, 1440]) VIEWS.push({ width, scheme, lang });

export async function captureAll(page, dir, base, opts = {}) {
  const files = [];
  for (const view of VIEWS) {
    await setView(page, view);
    if (opts.before) await opts.before(page, view);
    files.push(await capture(page, dir, `${base}-${view.width}-${view.scheme}-${view.lang}`));
  }
  await setView(page, { width: 390, scheme: 'light', lang: 'en' });
  return files;
}
