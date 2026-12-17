import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

// usage: vi360.mjs <clone> <base> <label> <outDir>: signed in, vi, 360 px: the cart's and nav's boxes,
// the probe's 27 points (hit or miss), points 1 px inside the cart's right edge, and a crop of the cart
const [clone, base, label, outDir] = process.argv.slice(2);
const require = createRequire(clone + '/package.json');
const { chromium } = require('@playwright/test');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(base + '/');
await page.getByRole('button', { name: 'Try the demo' }).click();
await page.getByTestId('current-user').waitFor();
await page.getByRole('banner').getByRole('button', { name: 'vi', exact: true }).click();
await page.setViewportSize({ width: 360, height: 800 });
await page.evaluate(() => document.fonts.ready.then(() => undefined));
await page.waitForTimeout(300);
const r = await page.evaluate(() => {
  const cart = document.querySelector('header a[href="/cart"]');
  const nav = cart.closest('nav');
  const b = cart.getBoundingClientRect(), n = nav.getBoundingClientRect();
  const hits = (x, y) => { const h = document.elementFromPoint(x, y); return Boolean(h && cart.contains(h)); };
  const probe = [];
  for (const a of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]) for (const d of [0.3, 0.5, 0.7]) probe.push(hits(b.left + b.width * a, b.top + b.height * d));
  return {
    cart: [b.left, b.top, b.right, b.bottom].map((v) => +v.toFixed(1)),
    nav: [n.left, n.top, n.right, n.bottom].map((v) => +v.toFixed(1)),
    navOverflow: getComputedStyle(nav).overflow,
    probePointsHit: `${probe.filter(Boolean).length} of ${probe.length}`,
    rightEdgeMidHit: hits(b.right - 1, b.top + b.height / 2),
    leftEdgeMidHit: hits(b.left + 1, b.top + b.height / 2),
  };
});
const b = r.cart;
await page.screenshot({ path: `${outDir}/cart-vi360-${label}.png`, clip: { x: b[0] - 10, y: b[1] - 6, width: 360 - (b[0] - 10), height: b[3] - b[1] + 12 } });
await browser.close();
writeFileSync(`${outDir}/vi360-${label}.json`, JSON.stringify(r, null, 1));
console.log(label, JSON.stringify(r));
