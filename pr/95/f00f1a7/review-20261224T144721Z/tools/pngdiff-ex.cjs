const fs = require('fs');
const path = require('path');
const clone = process.argv[2];
const pairs = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const { chromium } = require(path.join(clone, 'node_modules/playwright'));
const url = (f) => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`;
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const out = {};
  for (const [label, a, b, ex] of pairs) {
    out[label] = await page.evaluate(async ({ a, b, ex }) => {
      const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
      const data = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height); };
      const A = data(await load(a)), B = data(await load(b));
      if (A.width !== B.width || A.height !== B.height) return { size: [[A.width, A.height], [B.width, B.height]] };
      let n = 0, o16 = 0, o48 = 0, max = 0, box = [1e9, 1e9, -1, -1];
      for (let y = 0; y < A.height; y++) for (let x = 0; x < A.width; x++) {
        const i = (y * A.width + x) * 4; if (ex && x >= ex[0] && x <= ex[2] && y >= ex[1] && y <= ex[3]) continue;
        const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]), Math.abs(A.data[i + 3] - B.data[i + 3]));
        if (d) { n++; box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)]; }
        if (d > 16) o16++; if (d > 48) o48++; if (d > max) max = d;
      }
      return { size: [A.width, A.height], differ: n, over16: o16, over48: o48, maxDelta: max, diffBox: n ? box : null };
    }, { a: url(a), b: url(b), ex: ex || null });
  }
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
