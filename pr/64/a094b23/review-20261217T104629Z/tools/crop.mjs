import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';

// usage: crop.mjs <clone> <in.png> <x> <y> <w> <h> <out.png> [profile]
// crops a PNG; with "profile", prints the mean RGB of each row of the crop instead of only saving it
const [clone, input, x, y, w, h, output, profile] = process.argv.slice(2);
const require = createRequire(clone + '/package.json');
const { chromium } = require('@playwright/test');
const browser = await chromium.launch();
const page = await browser.newPage();
const src = 'data:image/png;base64,' + readFileSync(input).toString('base64');
const res = await page.evaluate(async ({ src, x, y, w, h, profile }) => {
  const img = await new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = src; });
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(img, x, y, w, h, 0, 0, w, h);
  let rows = null;
  if (profile) {
    const d = g.getImageData(0, 0, w, h).data; rows = [];
    for (let r = 0; r < h; r++) { const s = [0, 0, 0]; for (let q = 0; q < w; q++) { const k = (r * w + q) * 4; s[0] += d[k]; s[1] += d[k + 1]; s[2] += d[k + 2]; } rows.push(s.map((v) => +(v / w).toFixed(1))); }
  }
  return { url: c.toDataURL('image/png'), rows };
}, { src, x: +x, y: +y, w: +w, h: +h, profile: Boolean(profile) });
writeFileSync(output, Buffer.from(res.url.split(',')[1], 'base64'));
if (res.rows) console.log(JSON.stringify(res.rows));
await browser.close();
