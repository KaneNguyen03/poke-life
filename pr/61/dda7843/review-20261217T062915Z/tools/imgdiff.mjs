import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from './lib.mjs';

const OLD = '~/qa-reviews/poke-life-pr61-d0ce95f/captures';
const NEW = '~/qa-reviews/poke-life-pr61-dda7843/captures';
const OUT = '~/qa-reviews/poke-life-pr61-dda7843/compare';
const names = ['build-1440-light-en', 'cart-1440-dark-vi', 'menu-390-light-vi', 'menu-1440-dark-en'];
const browser = await chromium.launch();
const page = await browser.newPage();
const results = {};
for (const name of names) {
  const uri = (f) => `data:image/png;base64,${readFileSync(f).toString('base64')}`;
  await page.setContent(`<!doctype html><img id=a src="${uri(`${OLD}/${name}.png`)}"><img id=b src="${uri(`${NEW}/${name}.png`)}">`);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth));
  results[name] = await page.evaluate(() => {
    const [a, b] = [document.getElementById('a'), document.getElementById('b')];
    const w = Math.min(a.naturalWidth, b.naturalWidth), h = Math.min(a.naturalHeight, b.naturalHeight);
    const data = (img) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, w, h).data; };
    const [da, db] = [data(a), data(b)];
    const rows = new Array(h).fill(0);
    let minX = w, maxX = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 30) { rows[y]++; minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
    }
    const bands = [];
    for (let y = 0; y < h; y++) if (rows[y]) { const last = bands.at(-1); if (last && y - last[1] <= 8) last[1] = y; else bands.push([y, y]); }
    return { old: [a.naturalWidth, a.naturalHeight], new: [b.naturalWidth, b.naturalHeight], changedPx: rows.reduce((s, r) => s + r, 0), x: [minX, maxX], bands: bands.slice(0, 12) };
  });
}
writeFileSync(`${OUT}/imgdiff.json`, JSON.stringify(results, null, 1));
for (const [k, v] of Object.entries(results)) console.log(k, JSON.stringify(v));
await browser.close();
