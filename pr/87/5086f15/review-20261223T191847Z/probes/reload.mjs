import { writeFileSync } from 'node:fs';
import { chromium, newShop, toBuilder, counter } from './lib.mjs';
const label = process.argv[2];
const browser = await chromium.launch();
const r = { label, reloads: [] };
try {
  const { page } = await newShop(browser);
  await toBuilder(page);
  for (let i = 0; i < 3; i += 1) {
    const seen = counter(page);
    await page.reload();
    await page.locator('[data-category] li[data-slug]').first().waitFor();
    await page.getByTestId('ai-suggest').locator('[data-action="toggle-suggest"]').waitFor();
    await page.waitForTimeout(2500);
    r.reloads.push({ gets: seen.ingredients, log: seen.log });
    page.removeAllListeners('request');
  }
} finally {
  await browser.close();
}
writeFileSync(`<scratch>/live/41-reload-${label}.json`, JSON.stringify(r, null, 1));
console.log(JSON.stringify(r));
