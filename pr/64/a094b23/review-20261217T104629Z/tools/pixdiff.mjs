import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';

// usage: pixdiff.mjs <clone> <pairs.json> <out.json>
// pairs: [{name, a, b}] compares PNG a with PNG b pixel by pixel in a headless browser canvas
const [clone, pairsFile, outFile] = process.argv.slice(2);
const require = createRequire(clone + '/package.json');
const { chromium } = require('@playwright/test');
const pairs = JSON.parse(readFileSync(pairsFile, 'utf8'));
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');
const results = [];
for (const { name, a, b, strip } of pairs) {
  const da = 'data:image/png;base64,' + readFileSync(a).toString('base64');
  const db = 'data:image/png;base64,' + readFileSync(b).toString('base64');
  const r = await page.evaluate(async ({ da, db, strip }) => {
    const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
    const [ia, ib] = await Promise.all([load(da), load(db)]);
    const px = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height).data; };
    const out = { sizeA: [ia.width, ia.height], sizeB: [ib.width, ib.height] };
    const A = px(ia), B = px(ib);
    if (strip) {
      const mean = (D, w, [x0, y0, x1, y1]) => { let s = [0, 0, 0], n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const k = (y * w + x) * 4; s[0] += D[k]; s[1] += D[k + 1]; s[2] += D[k + 2]; n++; } return s.map((v) => +(v / n).toFixed(1)); };
      out.stripA = mean(A, ia.width, strip.rect); out.stripB = mean(B, ib.width, strip.rect);
      out.canvasA = mean(A, ia.width, strip.canvas); out.canvasB = mean(B, ib.width, strip.canvas);
    }
    if (ia.width !== ib.width || ia.height !== ib.height) { out.same = false; out.reason = 'size differs'; return out; }
    let n = 0, max = 0, box = [Infinity, Infinity, -1, -1];
    for (let k = 0; k < A.length; k += 4) {
      const d = Math.max(Math.abs(A[k] - B[k]), Math.abs(A[k + 1] - B[k + 1]), Math.abs(A[k + 2] - B[k + 2]), Math.abs(A[k + 3] - B[k + 3]));
      if (d > 0) { n++; if (d > max) max = d; const p = k / 4, x = p % ia.width, y = Math.floor(p / ia.width); box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)]; }
    }
    out.diffPixels = n; out.maxDelta = max; out.diffBox = n ? box : null; out.same = n === 0;
    return out;
  }, { da, db, strip });
  results.push({ name, ...r });
  console.log(name, JSON.stringify(r));
}
await browser.close();
writeFileSync(outFile, JSON.stringify(results, null, 1));
