// GET /api/v1/ingredients counts for the builder: first load, language switch, leave and come back, focus, and an ordinary ask.
import { writeFileSync } from 'node:fs';
import { chromium, newShop, toBuilder, counter } from './lib.mjs';
const label = process.argv[2];
const browser = await chromium.launch();
const r = { label };
try {
  const { page } = await newShop(browser);
  const seen = counter(page);
  const panel = await toBuilder(page);
  await page.waitForTimeout(2500);
  r.firstLoad = seen.ingredients;
  await page.getByRole('group', { name: /Language|Ngôn ngữ/ }).getByRole('button', { name: 'vi' }).click();
  await page.waitForTimeout(1500);
  r.languageSwitch = seen.ingredients - r.firstLoad;
  await page.getByRole('group', { name: /Language|Ngôn ngữ/ }).getByRole('button', { name: 'en' }).click();
  await page.waitForTimeout(500);
  let before = seen.ingredients;
  await page.getByRole('banner').getByRole('link', { name: 'Menu', exact: true }).click({ timeout: 3000 }).catch(async () => page.goBack());
  await page.waitForTimeout(800);
  await page.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
  await page.locator('[data-category] li[data-slug]').first().waitFor();
  await page.waitForTimeout(2000);
  r.leaveAndReturn = seen.ingredients - before;
  before = seen.ingredients;
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  await page.waitForTimeout(1500);
  r.focus = seen.ingredients - before;
  before = seen.ingredients;
  await panel.locator('[data-action="toggle-suggest"]').click();
  await panel.locator('[data-action="ask"]').click();
  await page.waitForFunction(() => /Suggestions|No bowl/.test(document.querySelector('[data-testid="ai-suggest"] [role="status"]')?.textContent ?? ''));
  await page.waitForTimeout(2000);
  r.ordinaryAsk = seen.ingredients - before;
  r.suggestRequests = seen.suggest;
  r.log = seen.log;
} finally {
  await browser.close();
}
writeFileSync(`<scratch>/live/40-fresh-${label}.json`, JSON.stringify(r, null, 1));
console.log(JSON.stringify(r));
