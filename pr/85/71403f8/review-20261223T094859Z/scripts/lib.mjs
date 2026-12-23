import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const CLONE = '<scratch>/clone';
const require = createRequire(`${CLONE}/package.json`);
export const { chromium } = require('playwright');

const get = (name) =>
  execFileSync(process.execPath, [`${CLONE}/scripts/dev-env.mjs`, '--get', name], {
    encoding: 'utf8',
  }).trim();
export const API = `http://localhost:${get('PORT')}`;
export const WEB = `http://localhost:${get('POKE_WEB_PORT')}`;
export const SUGGEST = '/api/v1/ai/bowl-suggestions';

export async function ingredientsById() {
  const list = await (await fetch(`${API}/api/v1/ingredients`)).json();
  return new Map(list.map((i) => [i.id, i]));
}

export async function newContext(browser, ip, opts = {}) {
  return browser.newContext({
    extraHTTPHeaders: { 'cf-connecting-ip': ip },
    viewport: { width: 1440, height: 1000 },
    ...opts,
  });
}

export function trackSuggest(page) {
  const log = [];
  page.on('request', (r) => {
    if (new URL(r.url()).pathname === SUGGEST) log.push({ t: Date.now(), method: r.method(), body: r.postData() });
  });
  page.on('response', (r) => {
    if (new URL(r.url()).pathname !== SUGGEST) return;
    const entry = log.findLast((e) => e.status === undefined);
    if (entry) entry.status = r.status();
  });
  page.on('requestfailed', (r) => {
    if (new URL(r.url()).pathname !== SUGGEST) return;
    const entry = log.findLast((e) => e.status === undefined);
    if (entry) entry.status = `failed:${r.failure()?.errorText}`;
  });
  return log;
}

export async function startDemo(page) {
  await page.goto(`${WEB}/`);
  const answer = page.waitForResponse(
    (r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/demo/sandboxes',
  );
  await page.getByRole('button', { name: 'Try the demo' }).click();
  const res = await answer;
  if (res.status() !== 201) throw new Error(`demo ${res.status()}`);
  await page.getByRole('button', { name: 'Try the demo' }).waitFor({ state: 'hidden' });
  return (await res.json()).accessToken;
}

export async function toBuilder(page) {
  await page.getByRole('banner').getByRole('link', { name: /Build a bowl|Tự làm bát/ }).click();
  await page.locator(process.env.PROBE_MAIN ? 'li[data-slug]' : '[data-testid="ai-suggest"]').first().waitFor();
}

export async function openPanel(page) {
  const panel = page.getByTestId('ai-suggest');
  const toggle = panel.locator('[data-action="toggle-suggest"]');
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
  return panel;
}

export async function setTarget(page, kcal) {
  const slider = page.getByTestId('ai-suggest').locator('input[type="range"]');
  await slider.focus();
  for (let i = 0; i < 60; i += 1) {
    const v = Number(await slider.inputValue());
    if (v === kcal) return;
    await page.keyboard.press(v < kcal ? 'ArrowRight' : 'ArrowLeft');
  }
  throw new Error('slider did not reach target');
}

export async function readCards(panel) {
  return panel.getByTestId('suggestion').evaluateAll((cards) =>
    cards.map((c) => ({
      name: c.querySelector('h3')?.textContent,
      reason: c.querySelector('p.text-muted')?.textContent,
      kcal: c.querySelector('[data-field="kcal"]')?.textContent,
      price: c.querySelector('[data-field="price"]')?.textContent,
      badge: c.querySelector('[data-field="fallback"]')?.textContent ?? null,
    })),
  );
}

export async function readBuilder(page) {
  const summary = page.getByTestId('bowl-summary');
  const items = await page.locator('li[data-slug]').evaluateAll((lis) =>
    lis
      .filter((li) => li.querySelector('[data-field="portions"]'))
      .map((li) => ({ slug: li.dataset.slug, portions: Number(li.querySelector('[data-field="portions"]').textContent) })),
  );
  return {
    kcal: await summary.locator('[data-field="kcal"]').textContent().catch(() => null),
    price: await summary.locator('[data-field="price"]').textContent().catch(() => null),
    ok: await summary.getAttribute('data-ok'),
    items,
  };
}

export const digits = (s) => Number(String(s).replace(/\D/g, ''));
