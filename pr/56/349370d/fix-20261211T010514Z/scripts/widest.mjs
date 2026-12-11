import { createRequire } from 'node:module';
const require = createRequire(`${process.cwd()}/package.json`);
const { chromium } = require('@playwright/test');
const [origin, width = '320', pct = '200'] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: Number(width), height: 844 } });
await page.goto(`${origin}/`);
await page.getByTestId('product-card').first().waitFor();
await page.evaluate((x) => { document.documentElement.style.fontSize = `${x}%`; }, pct);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(200);
console.log(await page.evaluate((vw) => {
  const wide = [...document.querySelectorAll('main, main *')].filter((e) => e.getBoundingClientRect().right > vw + 0.5);
  const top = wide.filter((e) => !wide.includes(e.parentElement));
  return top.map((e) => {
    const s = getComputedStyle(e);
    return `${e.tagName.toLowerCase()} class="${e.className.toString().slice(0, 110)}" right ${e.getBoundingClientRect().right.toFixed(0)} min-width ${s.minWidth} white-space ${s.whiteSpace} child-widths ${[...e.children].map((c) => c.getBoundingClientRect().width.toFixed(0)).join(',')}`;
  }).join('\n');
}, Number(width)));
await browser.close();
