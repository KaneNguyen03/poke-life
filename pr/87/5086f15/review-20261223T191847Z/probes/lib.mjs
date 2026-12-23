import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
const CLONE = '<scratch>/clone';
const require = createRequire(CLONE + '/package.json');
export const { chromium } = require('playwright');
const get = (name) =>
  execFileSync(process.execPath, [CLONE + '/scripts/dev-env.mjs', '--get', name], { encoding: 'utf8' }).trim();
export const WEB = `http://localhost:${get('POKE_WEB_PORT')}`;
export const SUGGEST = '/api/v1/ai/bowl-suggestions';
export const isSuggest = (url) => new URL(url).pathname === SUGGEST;
export const isIngredients = (url) => new URL(url).pathname === '/api/v1/ingredients';
let n = 0;
export const visitor = () => `2001:db8:4687:${(Date.now() % 65535).toString(16)}:${(n++).toString(16)}::7`;

export async function newShop(browser, options = {}) {
  const context = await browser.newContext({
    baseURL: WEB,
    extraHTTPHeaders: { 'cf-connecting-ip': visitor() },
    ...options,
  });
  const page = await context.newPage();
  await page.goto('/');
  const tryDemo = page.getByRole('button', { name: 'Try the demo' });
  const answer = page.waitForResponse(
    (r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/demo/sandboxes',
  );
  await tryDemo.click();
  const started = await answer;
  if (started.status() !== 201) throw new Error('demo ' + started.status());
  await tryDemo.waitFor({ state: 'hidden' });
  return { context, page };
}

export async function toBuilder(page) {
  await page.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
  await page.locator('[data-category] li[data-slug]').first().waitFor();
  return page.getByTestId('ai-suggest');
}

export async function record(panel) {
  await panel.getByRole('status').evaluate((region) => {
    const said = [];
    window.__said = said;
    new MutationObserver(() => said.push(region.textContent)).observe(region, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  });
  return () => panel.page().evaluate(() => window.__said);
}

export function counter(page) {
  const seen = { ingredients: 0, suggest: 0, log: [] };
  const t0 = Date.now();
  page.on('request', (r) => {
    if (isIngredients(r.url())) { seen.ingredients += 1; seen.log.push(`${Date.now() - t0} ms GET ingredients`); }
    if (isSuggest(r.url())) { seen.suggest += 1; seen.log.push(`${Date.now() - t0} ms POST suggestions`); }
  });
  return seen;
}
