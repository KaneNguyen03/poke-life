import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

// usage: measure.mjs <clone> <base> <label> <outDir>
// signed out, en, 320 px: the sign-in link's and the cart link's boxes, their text ranges (what
// textBox() measures), the visible text's rects only, the cover div's box if any, and a crop
const [clone, base, label, outDir] = process.argv.slice(2);
const require = createRequire(clone + '/package.json');
const { chromium } = require('@playwright/test');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 320, height: 800 } });
await page.goto(base + '/');
await page.getByRole('banner').locator('a[href="/login"]').waitFor();
await page.evaluate(() => document.fonts.ready.then(() => undefined));
await page.waitForTimeout(300);
const r = await page.evaluate(() => {
  const round = (b) => [b.left, b.top, b.right, b.bottom].map((v) => Math.round(v));
  const range = (el) => { const x = document.createRange(); x.selectNodeContents(el); return x.getBoundingClientRect(); };
  const info = (el) => {
    const b = el.getBoundingClientRect();
    const hits = [];
    for (const a of [0.1, 0.5, 0.9]) { const h = document.elementFromPoint(b.left + b.width * a, b.top + b.height / 2); hits.push(h ? (el.contains(h) ? 'self' : h.tagName.toLowerCase()) : 'none'); }
    return { box: round(b), textRange: round(range(el)), hitAcrossMid: hits, srOnly: [...el.querySelectorAll('.sr-only')].map((s) => ({ text: s.textContent, box: round(s.getBoundingClientRect()), textRange: round(range(s)) })) };
  };
  const cover = document.querySelector('header div[aria-hidden="true"].pointer-events-none');
  return {
    signIn: info(document.querySelector('header a[href="/login"]')),
    cart: info(document.querySelector('header a[href="/cart"]')),
    cover: cover ? { box: round(cover.getBoundingClientRect()), background: getComputedStyle(cover).backgroundColor, pointerEvents: getComputedStyle(cover).pointerEvents } : null,
  };
});
await page.screenshot({ path: `${outDir}/header-${label}.png`, clip: { x: 0, y: 0, width: 320, height: 200 } });
await browser.close();
writeFileSync(`${outDir}/measure-${label}.json`, JSON.stringify(r, null, 1));
console.log(label, JSON.stringify(r));
