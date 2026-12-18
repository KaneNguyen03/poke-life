import { writeFileSync } from 'node:fs';
import { chromium, WEB } from './lib13d.mjs';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, extraHTTPHeaders: { 'cf-connecting-ip': '198.51.100.172' } });
const page = await ctx.newPage();
await page.goto(`${WEB}/`);
await page.locator('[data-slug="classic-salmon"] [data-action="add-to-cart"]').click();
const out = {};
for (const scheme of ['light', 'dark']) {
  await page.emulateMedia({ colorScheme: scheme });
  await page.goto(`${WEB}/checkout`);
  const shownAt = Date.now();
  await page.getByRole('button', { name: 'Try the demo' }).waitFor();
  const brand = scheme === 'light' ? 'rgb(196, 71, 31)' : 'rgb(242, 128, 92)';
  out[`${scheme} /checkout`] = {
    msUntilPanel: Date.now() - shownAt,
    solid: await page.evaluate((b) => [...document.querySelectorAll('a, button')].filter((el) => el.getAttribute('aria-pressed') !== 'true' && getComputedStyle(el).backgroundColor === b).map((el) => el.textContent.trim()), brand),
    signIn: await page.locator('main button[type="submit"]').evaluate((el) => getComputedStyle(el).backgroundColor),
  };
}
writeFileSync('<scratch>/out/15b-signed-out-checkout-recheck.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
await browser.close();
