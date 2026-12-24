import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire('<scratch>/clone/package.json');
const { chromium } = require('playwright');
const S = '<scratch>/out', OUT = '<report folder>';
const ground = '#262019';
const uri = (f) => 'data:image/svg+xml;base64,' + readFileSync(`${S}/${f}`).toString('base64');
const shown = uri('mark-dark-as-shown.svg'), bare = uri('mark-dark-no-outline.svg');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 });
const tile = (src, label) => `<figure style="margin:0;display:inline-flex;flex-direction:column;align-items:flex-start;gap:6px;padding:16px;background:${ground}">
  <div style="display:flex;align-items:flex-end;gap:24px">
    <img src="${src}" width="32" height="32"><img src="${src}" width="36" height="36"><img src="${src}" width="288" height="288" style="image-rendering:auto">
  </div>
  <figcaption style="font:12px/1.3 sans-serif;color:#c9b8a8">${label}: 32 px, 36 px, and 288 px (eight times 36), on dark surface ${ground}, device pixel ratio 1</figcaption></figure>`;
for (const [src, name, label] of [[shown, 'mark-dark-as-shown.png', 'sample-2/mark-dark.svg as Kane was shown it'], [bare, 'mark-dark-no-outline.png', 'the same file with the food-outline stroke removed']]) {
  await page.setContent(`<body style="margin:0;background:${ground}">${tile(src, label)}</body>`);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await page.locator('figure').screenshot({ path: `${OUT}/${name}` });
}
const stats = await page.evaluate(async ({ shown, bare, ground }) => {
  const draw = async (src, px) => {
    const img = new Image(); img.src = src; await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = px;
    const x = c.getContext('2d'); x.fillStyle = ground; x.fillRect(0, 0, px, px); x.drawImage(img, 0, 0, px, px);
    return x.getImageData(0, 0, px, px).data;
  };
  const out = {};
  for (const px of [32, 36, 288]) {
    const a = await draw(shown, px), b = await draw(bare, px);
    let n = 0, n16 = 0, n48 = 0, max = 0;
    for (let i = 0; i < a.length; i += 4) {
      const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
      if (d > 0) n++; if (d > 16) n16++; if (d > 48) n48++; if (d > max) max = d;
    }
    out[px] = { pixels: px * px, differ: n, differBy16: n16, differBy48: n48, maxChannelDelta: max };
  }
  return out;
}, { shown, bare, ground });
console.log(JSON.stringify(stats, null, 1));
await browser.close();
