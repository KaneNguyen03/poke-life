import { createRequire } from 'node:module';

const [clone, ref] = process.argv.slice(2);
const { chromium } = createRequire(`${clone}/package.json`)('@playwright/test');
const browser = await chromium.launch();
for (const [page, sels] of [
  ['menu.html', ['.section-title', '.byo h2', '.hero-title', '.lede', '.nav-link', '.cart', '.wordmark']],
  ['builder.html', ['.sum-price', '.summary h2', '.step h2', '.page-title']],
  ['order.html', ['.order-title', '.panel h2']],
]) {
  for (const width of [390, 1440]) {
    const p = await browser.newPage({ viewport: { width, height: 900 } });
    await p.goto(`file://${ref}/${page}`);
    const got = await p.evaluate((list) => list.map((s) => {
      const e = document.querySelector(s);
      if (!e) return `${s}: none`;
      const c = getComputedStyle(e);
      return `${s} ${c.fontSize} w${c.fontWeight}`;
    }), sels);
    console.log(`${page} @${width}: ${got.join(' | ')}`);
    await p.close();
  }
}
await browser.close();
