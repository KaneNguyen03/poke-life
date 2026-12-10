import { createRequire } from 'node:module';
const require = createRequire(`${process.cwd()}/package.json`);
const { chromium } = require('@playwright/test');
const hidden = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap';
const variants = {
  'A inline-grid, pseudo sr-only': ['display:inline-grid;place-items:center', hidden],
  'B inline-block, pseudo font-size 0': ['display:inline-block;text-align:center', 'font-size:0'],
  'C inline-block, pseudo sr-only': ['display:inline-block;text-align:center', hidden],
  'D inline-grid, pseudo font-size 0': ['display:inline-grid;place-items:center', 'font-size:0'],
  'E inline-flex, pseudo font-size 0': ['display:inline-flex;align-items:center', 'font-size:0'],
};
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, [span, pseudo]] of Object.entries(variants)) {
  await page.setContent(`<style>
    a { display:inline-flex; align-items:center; gap:6px }
    .c { ${span}; min-width:26px; height:26px; border-radius:99px; background:#c4471f; color:#fff; line-height:26px }
    .c::before { content:' ('; ${pseudo} }
    .c::after { content:')'; ${pseudo} }
  </style><header><a href="/cart" aria-live="polite" aria-atomic="true">Cart<span class="c" data-testid="cart-count">2</span></a></header>`);
  const snapshot = await page.locator('header').ariaSnapshot();
  const box = await page.locator('.c').boundingBox();
  console.log(`${name}: ${snapshot.replace(/\s+/g, ' ')} | bubble ${box.width}x${box.height}`);
}
await browser.close();
