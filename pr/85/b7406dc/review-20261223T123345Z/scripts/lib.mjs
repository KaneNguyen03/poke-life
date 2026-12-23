import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const CLONE = '<scratch>/clone';
const require = createRequire(`${CLONE}/package.json`);
export const { chromium } = require('playwright');

const get = (name) => execFileSync(process.execPath, [`${CLONE}/scripts/dev-env.mjs`, '--get', name], { encoding: 'utf8' }).trim();
export const API = `http://localhost:${get('PORT')}`;
export const WEB = `http://localhost:${get('POKE_WEB_PORT')}`;
export const SUGGEST = '/api/v1/ai/bowl-suggestions';
export const CAP = '<home-path>';
export const OUT = '<scratch>/out';
export const isSuggest = (u) => u.pathname === SUGGEST;

export async function catalog() { return (await fetch(`${API}/api/v1/ingredients`)).json(); }
export async function newContext(browser, ip, opts = {}) {
  return browser.newContext({ extraHTTPHeaders: { 'cf-connecting-ip': ip }, viewport: { width: 1440, height: 1000 }, ...opts });
}
export function trackSuggest(page) {
  const log = [];
  page.on('request', (r) => { if (isSuggest(new URL(r.url()))) log.push({ t: Date.now() }); });
  page.on('response', (r) => { if (!isSuggest(new URL(r.url()))) return; const e = log.findLast((x) => x.status === undefined); if (e) e.status = r.status(); });
  return log;
}
export async function startDemo(page) {
  await page.goto(`${WEB}/`);
  const answer = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/demo/sandboxes');
  await page.getByRole('button', { name: /^(Try the demo|Dùng thử demo)$/ }).click();
  const res = await answer;
  if (res.status() !== 201) throw new Error(`demo ${res.status()}`);
  await page.getByRole('button', { name: /^(Try the demo|Dùng thử demo)$/ }).waitFor({ state: 'hidden' });
}
export async function toBuilder(page) {
  await page.getByRole('banner').getByRole('link', { name: /Build a bowl|Tự làm bát/ }).click();
  await page.locator('[data-testid="ai-suggest"]').waitFor();
  await page.locator('li[data-slug]').first().waitFor();
}
export async function openPanel(page) {
  const t = page.locator('[data-testid="ai-suggest"] [data-action="toggle-suggest"]');
  if ((await t.getAttribute('aria-expanded')) !== 'true') await t.click();
  return page.getByTestId('ai-suggest');
}
export async function setTarget(page, kcal) {
  const s = page.locator('[data-testid="ai-suggest"] input[type="range"]');
  await s.focus();
  for (let i = 0; i < 60; i += 1) { const v = Number(await s.inputValue()); if (v === kcal) return; await page.keyboard.press(v < kcal ? 'ArrowRight' : 'ArrowLeft'); }
  throw new Error('slider');
}
export const setLocale = (page, l) => page.locator(`header button[lang="${l}"]`).click();
export const statusOf = (page) => page.locator('[data-testid="ai-suggest"] [role="status"]').evaluate((e) => ({ text: e.textContent, answer: e.dataset.answer }));
export const settle = (page) => page.waitForFunction(() => document.querySelector('[data-testid="ai-suggest"] [role="status"]')?.getAttribute('data-answer') !== 'loading', null, { timeout: 20_000 });
export const hideLauncher = (page) => page.addStyleTag({ content: 'button[aria-haspopup="dialog"] { visibility: hidden !important; }' });

export async function diffPng(browser, a, b) {
  const page = await browser.newPage();
  const res = await page.evaluate(async ([x, y]) => {
    const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
    const [i1, i2] = await Promise.all([load(x), load(y)]);
    if (i1.width !== i2.width || i1.height !== i2.height) return { sizeA: `${i1.width}x${i1.height}`, sizeB: `${i2.width}x${i2.height}`, differing: null };
    const data = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
    const d1 = data(i1); const d2 = data(i2); let n = 0;
    for (let k = 0; k < d1.length; k += 4) if (d1[k] !== d2[k] || d1[k + 1] !== d2[k + 1] || d1[k + 2] !== d2[k + 2] || d1[k + 3] !== d2[k + 3]) n += 1;
    return { size: `${i1.width}x${i1.height}`, pixels: i1.width * i1.height, differing: n };
  }, [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`]);
  await page.close();
  return res;
}
