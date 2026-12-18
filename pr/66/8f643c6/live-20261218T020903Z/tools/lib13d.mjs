import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

const require = createRequire('<worktree>/package.json');
export const { chromium } = require('@playwright/test');

export const WEB = `http://localhost:${process.env.POKE_WEB_PORT ?? "<port>"}`;
export const OUT = process.env.OUT ?? '<scratch>/out/captures';
mkdirSync(OUT, { recursive: true });

export async function openContext(browser, visitor) {
  return browser.newContext({
    viewport: { width: 390, height: 844 },
    colorScheme: 'light',
    extraHTTPHeaders: { 'cf-connecting-ip': visitor },
  });
}

export async function startDemo(page) {
  await page.goto(`${WEB}/`);
  const answer = page.waitForResponse(
    (r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/demo/sandboxes',
  );
  await page.getByRole('button', { name: 'Try the demo' }).click();
  const started = await answer;
  if (started.status() !== 201) throw new Error(`demo ${started.status()}`);
  await page.getByRole('button', { name: 'Try the demo' }).waitFor({ state: 'hidden' });
}

export const REFERENCE_BOWL = [
  ['brown-rice', 1],
  ['salmon', 2],
  ['edamame', 1],
  ['avocado', 1],
  ['cucumber', 3],
  ['spicy-mayo', 1],
  ['crispy-onion', 1],
];

export async function fillCart(page) {
  const header = page.getByRole('banner');
  await header.getByRole('link', { name: 'Build a bowl' }).click();
  for (const [slug, count] of REFERENCE_BOWL) {
    const row = page.locator(`li[data-slug="${slug}"]`);
    await row.locator('[data-action="add"]').click();
    for (let i = 1; i < count; i += 1) await row.locator('[data-action="increment"]').click();
  }
  await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await page.waitForURL('**/cart');
  await page.goto(`${WEB}/`);
  await page.locator('[data-slug="classic-salmon"] [data-action="add-to-cart"]').click();
  await page.locator('[data-slug="miso-soup"] [data-action="add-to-cart"]').click();
  await page.locator('[data-slug="miso-soup"] [data-action="add-to-cart"]').click();
}

export async function placeOrder(page, method) {
  await page.goto(`${WEB}/checkout`);
  await page.getByLabel(method).check();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL(/\/(order-placed|pay)\//);
  return page.url().split('/').at(-1);
}

export async function capture(page, name, { width, scheme = 'light', locale = 'en', path }) {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
  await page.emulateMedia({ colorScheme: scheme });
  if (path) await page.goto(`${WEB}${path}`);
  const lang = await page.evaluate(() => document.documentElement.lang);
  if (lang !== locale) {
    await page.locator(`header button[lang="${locale}"]`).click();
  }
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  const file = `${OUT}/${name}-${width}-${scheme}-${locale}.png`;
  await page.screenshot({ path: file, fullPage: true });
  return file;
}

export async function setLocale(page, locale) {
  await page.waitForLoadState('networkidle');
  for (let attempt = 0; attempt < 5; attempt += 1) {
    if ((await page.evaluate(() => document.documentElement.lang)) === locale) return;
    await page.locator(`header button[lang="${locale}"]`).click();
    try {
      await page.waitForFunction((want) => document.documentElement.lang === want, locale, { timeout: 3000 });
      return;
    } catch {}
  }
  throw new Error(`language ${locale} not set`);
}

export async function signedInSetup(page, visitor) {
  await startDemo(page);
  await fillCart(page);
  const cashId = await placeOrder(page, 'Cash on delivery');
  await page.waitForURL('**/order-placed/*');
  await fillCart(page);
  const cardId = await placeOrder(page, 'Card (simulated)');
  return { cashId, cardId };
}
