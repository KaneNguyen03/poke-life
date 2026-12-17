import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const [clone, base, label, outDir] = process.argv.slice(2);
const require = createRequire(clone + '/package.json');
const { chromium } = require('@playwright/test');
const browser = await chromium.launch();
const out = {};
for (const [lang, width, size] of [['en', 320, '100%'], ['en', 360, '100%'], ['en', 390, '200%']]) {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  await page.goto(base + '/');
  await page.getByRole('banner').getByRole('button', { name: lang, exact: true }).click();
  await page.evaluate((s) => { document.documentElement.style.fontSize = s; }, size);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForTimeout(300);
  const key = `${lang} ${width} px ${size}`;
  out[key] = await page.evaluate(() => {
    const cart = document.querySelector('header a[href="/cart"]');
    const nav = cart.closest('nav');
    const r = cart.getBoundingClientRect();
    const n = nav.getBoundingClientRect();
    const points = [];
    for (const fx of [0.1, 0.5, 0.9]) for (const fy of [0.3, 0.5, 0.7]) {
      const x = r.left + r.width * fx, y = r.top + r.height * fy;
      const hit = document.elementFromPoint(x, y);
      points.push(Boolean(hit && (hit === cart || cart.contains(hit))));
    }
    const cs = getComputedStyle(nav);
    return {
      cartPosition: getComputedStyle(cart).position,
      cart: [r.left, r.top, r.right, r.bottom].map(Math.round),
      nav: [n.left, n.top, n.right, n.bottom].map(Math.round),
      navOverflow: `${cs.overflowX}/${cs.overflowY}`,
      cartHitAt9Points: points.filter(Boolean).length,
    };
  });
  await page.screenshot({ path: `${outDir}/header-${label}-${lang}-${width}.png`, clip: { x: 0, y: 0, width, height: 160 } });
  await page.close();
}
await browser.close();
writeFileSync(`${outDir}/cart-drawn-${label}.json`, JSON.stringify(out, null, 1));
console.log(label, JSON.stringify(out));
