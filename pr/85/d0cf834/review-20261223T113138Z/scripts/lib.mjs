import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const CLONE = '<scratch>/clone';
const require = createRequire(`${CLONE}/package.json`);
export const { chromium } = require('playwright');

const get = (name) =>
  execFileSync(process.execPath, [`${CLONE}/scripts/dev-env.mjs`, '--get', name], { encoding: 'utf8' }).trim();
export const API = `http://localhost:${get('PORT')}`;
export const WEB = `http://localhost:${get('POKE_WEB_PORT')}`;
export const SUGGEST = '/api/v1/ai/bowl-suggestions';
export const CAP = '<home-path>';
export const OUT = '<scratch>/out';
export const isSuggest = (u) => u.pathname === SUGGEST;

export async function ingredientsById() {
  const list = await (await fetch(`${API}/api/v1/ingredients`)).json();
  return new Map(list.map((i) => [i.id, i]));
}

export async function newContext(browser, ip, opts = {}) {
  return browser.newContext({ extraHTTPHeaders: { 'cf-connecting-ip': ip }, viewport: { width: 1440, height: 1000 }, ...opts });
}

export function trackSuggest(page) {
  const log = [];
  page.on('request', (r) => { if (isSuggest(new URL(r.url()))) log.push({ t: Date.now(), body: r.postData() }); });
  page.on('response', (r) => { if (!isSuggest(new URL(r.url()))) return; const e = log.findLast((x) => x.status === undefined); if (e) e.status = r.status(); });
  page.on('requestfailed', (r) => { if (!isSuggest(new URL(r.url()))) return; const e = log.findLast((x) => x.status === undefined); if (e) e.status = `failed:${r.failure()?.errorText}`; });
  return log;
}

export async function startDemo(page) {
  await page.goto(`${WEB}/`);
  const answer = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/demo/sandboxes');
  await page.getByRole('button', { name: /Try the demo|Dùng thử demo/ }).first().click();
  const res = await answer;
  if (res.status() !== 201) throw new Error(`demo ${res.status()}`);
  await page.getByRole('button', { name: /^(Try the demo|Dùng thử demo)$/ }).waitFor({ state: 'hidden' });
  return (await res.json()).accessToken;
}

export async function toBuilder(page) {
  await page.getByRole('banner').getByRole('link', { name: /Build a bowl|Tự làm bát/ }).click();
  await page.locator('[data-testid="ai-suggest"]').waitFor();
  await page.locator('li[data-slug]').first().waitFor();
}

export async function openPanel(page) {
  const toggle = page.locator('[data-testid="ai-suggest"] [data-action="toggle-suggest"]');
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
  return page.getByTestId('ai-suggest');
}

export async function setTarget(page, kcal) {
  const slider = page.locator('[data-testid="ai-suggest"] input[type="range"]');
  await slider.focus();
  for (let i = 0; i < 60; i += 1) {
    const v = Number(await slider.inputValue());
    if (v === kcal) return;
    await page.keyboard.press(v < kcal ? 'ArrowRight' : 'ArrowLeft');
  }
  throw new Error('slider did not reach target');
}

export async function setLocale(page, locale) {
  await page.locator(`header button[lang="${locale}"]`).click();
}

export const readCards = (page) => page.locator('[data-testid="suggestion"]').evaluateAll((cards) => cards.map((c) => ({
  name: c.querySelector('h3')?.textContent, nameLang: c.querySelector('h3')?.getAttribute('lang'),
  reason: c.querySelector('p.text-muted')?.textContent ?? null, reasonLang: c.querySelector('p.text-muted')?.getAttribute('lang') ?? null,
  items: [...c.querySelectorAll('li[data-slug]')].map((li) => ({ slug: li.dataset.slug, text: li.textContent.trim(), drawing: Boolean(li.querySelector('[aria-hidden="true"] svg')) })),
  kcal: c.querySelector('[data-field="kcal"]')?.textContent, price: c.querySelector('[data-field="price"]')?.textContent,
  badge: c.querySelector('[data-field="fallback"]')?.textContent ?? null,
})));

export const readBuilder = async (page) => {
  const s = page.getByTestId('bowl-summary');
  return {
    kcal: await s.locator('[data-field="kcal"]').textContent().catch(() => null),
    price: await s.locator('[data-field="price"]').textContent().catch(() => null),
    items: await page.locator('li[data-slug]:has([data-field="portions"])').evaluateAll((rows) => rows.map((r) => `${r.dataset.slug}x${r.querySelector('[data-field="portions"]').textContent}`).sort()),
  };
};

export const statusOf = (page) => page.locator('[data-testid="ai-suggest"] [role="status"]').evaluate((e) => ({ text: e.textContent, answer: e.dataset.answer }));
export const settle = (page) => page.waitForFunction(() => document.querySelector('[data-testid="ai-suggest"] [role="status"]')?.getAttribute('data-answer') !== 'loading', null, { timeout: 20_000 });
export async function recordSaid(page) {
  await page.evaluate(() => {
    window.__said = [];
    window.__obs?.disconnect();
    const region = document.querySelector('[data-testid="ai-suggest"] [role="status"]');
    window.__obs = new MutationObserver(() => window.__said.push(region.textContent));
    window.__obs.observe(region, { childList: true, characterData: true, subtree: true });
  });
  return () => page.evaluate(() => window.__said);
}
