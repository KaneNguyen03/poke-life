import { createRequire } from 'node:module';
const require = createRequire(`${process.env.REPO}/package.json`);
const { chromium } = require('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(process.env.WEB + '/build');
await page.locator('li[data-slug="rice"]').waitFor();
await page.evaluate(() => document.fonts.ready.then(() => undefined));
const result = await page.evaluate(() => {
  const intro = document.querySelector('main section p');
  const range = document.createRange();
  range.selectNodeContents(intro);
  const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
  const button = document.querySelector('[data-testid="bowl-summary"] button');
  return {
    introMaxWidth: getComputedStyle(intro).maxWidth,
    introWidthPx: Math.round(intro.getBoundingClientRect().width),
    introLines: lines,
    introText: intro.textContent,
    buttonIcon: [...button.classList].filter((c) => c.startsWith('icon-') && c !== 'icon-before'),
  };
});
console.log(JSON.stringify(result));
await browser.close();
