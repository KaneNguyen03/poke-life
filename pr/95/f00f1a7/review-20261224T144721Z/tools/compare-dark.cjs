const fs = require('fs');
const path = require('path');
const [clone, out] = process.argv.slice(2);
const { chromium } = require(path.join(clone, 'node_modules/playwright'));
const renders = '<the two renders>';
const BG = '#262019';
const dataUrl = (file, type) => `data:${type};base64,${fs.readFileSync(file).toString('base64')}`;

async function shoot(page, svgFile, sizes, bg) {
  const src = dataUrl(svgFile, 'image/svg+xml');
  await page.setContent(
    `<body style="margin:0;background:${bg}">${sizes
      .map((s) => `<div style="padding:8px;display:inline-block;background:${bg}"><img id="s${s}" width="${s}" height="${s}" src="${src}" style="display:block"></div>`)
      .join('')}</body>`,
  );
  await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
  const shots = {};
  for (const s of sizes) shots[s] = await page.locator(`#s${s}`).screenshot();
  return shots;
}

async function compare(page, refPng, crop, bgHex) {
  return page.evaluate(
    async ({ ref, crop, bgHex }) => {
      const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
      const data = (img) => {
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height);
      };
      const R = data(await load(ref)); const C = data(await load(crop));
      const bg = [1, 3, 5].map((i) => parseInt(bgHex.slice(i, i + 2), 16));
      const isBg = (d, w, x, y) => { const o = (y * w + x) * 4; return Math.abs(d.data[o] - bg[0]) + Math.abs(d.data[o + 1] - bg[1]) + Math.abs(d.data[o + 2] - bg[2]) < 6; };
      const bbox = (d, x0, y0, x1, y1) => { let a = [1e9, 1e9, -1, -1]; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (!isBg(d, d.width, x, y)) { a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)]; } return a; };
      const cb = bbox(C, 0, 0, C.width, C.height);
      let best = null;
      for (let oy = -cb[1]; oy + C.height <= R.height; oy++) {
        for (let ox = -cb[0]; ox + C.width <= R.width; ox++) {
          if (ox < 0 || oy < 0) continue;
          let diff = 0;
          for (let y = 0; y < C.height && (best === null || diff <= best.diff); y += 1)
            for (let x = 0; x < C.width; x++) {
              const a = (y * C.width + x) * 4, b = ((y + oy) * R.width + x + ox) * 4;
              if (C.data[a] !== R.data[b] || C.data[a + 1] !== R.data[b + 1] || C.data[a + 2] !== R.data[b + 2]) diff++;
            }
          if (best === null || diff < best.diff) best = { ox, oy, diff };
        }
      }
      let over16 = 0, over48 = 0, maxd = 0;
      for (let y = 0; y < C.height; y++) for (let x = 0; x < C.width; x++) {
        const a = (y * C.width + x) * 4, b = ((y + best.oy) * R.width + x + best.ox) * 4;
        const d = Math.max(Math.abs(C.data[a] - R.data[b]), Math.abs(C.data[a + 1] - R.data[b + 1]), Math.abs(C.data[a + 2] - R.data[b + 2]));
        if (d > 16) over16++; if (d > 48) over48++; if (d > maxd) maxd = d;
      }
      return { at: [best.ox, best.oy], square: [C.width, C.height], pixels: C.width * C.height, differ: best.diff, over16, over48, maxDelta: maxd };
    },
    { ref: refPng, crop: `data:image/png;base64,${crop.toString('base64')}`, bgHex },
  );
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const result = {};
  const committed = await shoot(page, path.join(clone, 'docs/design/logo/mark-dark.svg'), [32, 36, 288], BG);
  const sample = await shoot(page, '<the samples Kane was shown>/sample-2/mark-dark.svg', [36, 288], BG);
  for (const s of [32, 36, 288]) fs.writeFileSync(path.join(out, `render-committed-mark-dark-${s}px-on-dark-surface.png`), committed[s]);
  for (const s of [36, 288]) fs.writeFileSync(path.join(out, `render-sample2-mark-dark-${s}px-on-dark-surface.png`), sample[s]);
  const B = dataUrl(path.join(renders, 'mark-dark-no-outline.png'), 'image/png');
  const A = dataUrl(path.join(renders, 'mark-dark-as-shown.png'), 'image/png');
  for (const s of [36, 288, 32]) {
    result[`committed mark-dark.svg ${s}px vs render B`] = await compare(page, B, committed[s], BG);
    result[`committed mark-dark.svg ${s}px vs render A (control)`] = await compare(page, A, committed[s], BG);
  }
  for (const s of [36, 288]) result[`sample-2 mark-dark.svg (with outline) ${s}px vs render A (control)`] = await compare(page, A, sample[s], BG);
  console.log(JSON.stringify(result, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
