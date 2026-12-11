import { createRequire } from 'node:module';
const require = createRequire(`${process.cwd()}/package.json`);
const { chromium } = require('@playwright/test');
const [origin, width = '390', pct = '200'] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: Number(width), height: 844 } });
await page.goto(`${origin}/`);
await page.getByTestId('product-card').first().waitFor();
for (const lang of ['en', 'vi']) {
  await page.getByRole('banner').locator(`button[lang="${lang}"]`).click();
  await page.evaluate((x) => { document.documentElement.style.fontSize = `${x}%`; }, pct);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  const wide = await page.evaluate((vw) => [...document.querySelectorAll('body *')]
    .filter((e) => e.getBoundingClientRect().right > vw + 0.5 && e.children.length === 0)
    .map((e) => `${e.tagName.toLowerCase()}${e.closest('header') ? ' (header)' : ''} "${(e.textContent || '').trim().slice(0, 30)}" right ${e.getBoundingClientRect().right.toFixed(0)}`)
    .slice(0, 8), Number(width));
  console.log(`${lang} at ${width}px, ${pct}%: scrollWidth ${await page.evaluate(() => document.documentElement.scrollWidth)}\n  ${wide.join('\n  ') || 'nothing past the viewport'}`);
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
}
await browser.close();
