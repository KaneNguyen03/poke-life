import { writeFileSync } from 'node:fs';
import { chromium, openContext, WEB } from './lib.mjs';
const browser = await chromium.launch();
const context = await openContext(browser, '198.51.100.53');
const page = await context.newPage();
await page.goto(`${WEB}/`);
await page.locator('[data-slug="classic-salmon"] [data-action="add-to-cart"]').click();
await page.goto(`${WEB}/checkout`);
await page.waitForLoadState('networkidle');
await page.getByRole('button', { name: 'Try the demo' }).waitFor();
await page.evaluate(() => document.activeElement?.blur());
const seen = [];
for (let i = 0; i < 11; i += 1) {
  await page.keyboard.press('Tab');
  seen.push(await page.evaluate(() => { const el = document.activeElement; const st = getComputedStyle(el); return { el: `${el.tagName}:${(el.textContent || el.name || '').trim().slice(0, 20)}`, ring: `${st.outlineStyle} ${st.outlineWidth} ${st.outlineColor} offset ${st.outlineOffset}`, focusVisible: el.matches(':focus-visible') }; }));
}
writeFileSync('<scratch>/out/17-focus-checkout-signed-out.json', JSON.stringify(seen, null, 1));
console.log(seen.length, [...new Set(seen.map((s) => s.ring))], seen.filter((s) => !s.focusVisible).length);
await browser.close();
