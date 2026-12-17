import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

// usage: cells.mjs <clone> <base> <label> <outFile>
// For each header cell (en/vi x 320/360 px 100 %, 390 px 200 %, signed out and in), hit-test every
// header link and button on a dense grid (every 2 px, rows from 25 % to 75 % of its height, 3 px in
// from each side) and report each control that some point misses, with its box and the miss share.
const [clone, base, label, outFile] = process.argv.slice(2);
const require = createRequire(clone + '/package.json');
const { chromium } = require('@playwright/test');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const CELLS = [[320, '100%'], [360, '100%'], [390, '200%']];
const out = {};
async function cells(state) {
  for (const lang of ['en', 'vi']) {
    await page.getByRole('banner').getByRole('button', { name: lang, exact: true }).click();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    for (const [width, size] of CELLS) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate((s) => { document.documentElement.style.fontSize = s; }, size);
      await page.waitForTimeout(150);
      out[`${state} ${lang} ${width} px ${size}`] = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
        const res = [];
        for (const el of document.querySelectorAll('header a, header button')) {
          const b = el.getBoundingClientRect();
          if (b.width <= 1 || b.height <= 1 || !el.checkVisibility({ visibilityProperty: true })) continue;
          let n = 0, miss = 0, offscreen = 0, minX = Infinity, maxX = -Infinity;
          for (let y = b.top + b.height * 0.25; y <= b.top + b.height * 0.75; y += 2)
            for (let x = b.left + 3; x <= b.right - 3; x += 2) {
              if (x < 0 || x >= vw || y < 0 || y >= vh) { offscreen++; continue; }
              n++;
              const hit = document.elementFromPoint(x, y);
              if (!hit || !el.contains(hit)) { miss++; minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
            }
          if (miss || offscreen) res.push({ name: el.textContent.trim(), box: [b.left, b.top, b.right, b.bottom].map(Math.round), missShare: +(miss / Math.max(n, 1)).toFixed(2), missX: miss ? [Math.round(minX), Math.round(maxX)] : null, offscreenPoints: offscreen, position: getComputedStyle(el).position });
        }
        const nav = document.querySelector('header nav');
        const nb = nav ? nav.getBoundingClientRect() : null;
        return { controls: res, nav: nb ? [nb.left, nb.top, nb.right, nb.bottom].map(Math.round) : null };
      });
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  }
  await page.getByRole('banner').getByRole('button', { name: 'en', exact: true }).click();
}
await page.goto(base + '/');
await page.getByRole('banner').locator('a[href="/login"]').waitFor();
await cells('signed out');
await page.setViewportSize({ width: 1280, height: 720 });
await page.getByRole('button', { name: 'Try the demo' }).click();
await page.getByTestId('current-user').waitFor();
await cells('signed in');
await browser.close();
writeFileSync(outFile, JSON.stringify(out, null, 1));
for (const [k, v] of Object.entries(out)) console.log(label, k, JSON.stringify(v.controls), 'nav', JSON.stringify(v.nav));
