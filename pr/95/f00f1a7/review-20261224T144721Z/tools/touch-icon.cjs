const fs = require('fs');
const path = require('path');
const [clone, art] = process.argv.slice(2);
const { chromium } = require(path.join(clone, 'node_modules/playwright'));
const url = (f, t) => `data:${t};base64,${fs.readFileSync(f).toString('base64')}`;
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const icon = url(path.join(clone, 'apps/web/public/apple-touch-icon.png'), 'image/png');
  const fav = url(path.join(clone, 'docs/design/logo/favicon.svg'), 'image/svg+xml');
  const result = {};
  result.icon = await page.evaluate(async (icon) => {
    const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
    const img = await load(icon);
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, img.width, img.height).data;
    const hex = (i) => '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
    const colours = new Map(); let minA = 255; let box = [1e9, 1e9, -1, -1];
    for (let y = 0; y < img.height; y++) for (let X = 0; X < img.width; X++) {
      const i = (y * img.width + X) * 4; minA = Math.min(minA, d[i + 3]);
      const h = hex(i); colours.set(h, (colours.get(h) || 0) + 1);
      if (h !== '#fbf5ec') box = [Math.min(box[0], X), Math.min(box[1], y), Math.max(box[2], X), Math.max(box[3], y)];
    }
    const top = [...colours.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
    return { size: [img.width, img.height], minAlpha: minA, corners: [hex(0), hex((img.width - 1) * 4), hex(((img.height - 1) * img.width) * 4), hex(((img.height) * img.width - 1) * 4)], mostCommon: top, distinctColours: colours.size, inkBox: box, marginLeft: box[0], marginTop: box[1], marginRight: img.width - 1 - box[2], marginBottom: img.height - 1 - box[3] };
  }, icon);
  await page.setViewportSize({ width: 180, height: 180 });
  for (const side of [132]) {
    const off = (180 - side) / 2;
    await page.setContent(`<body style="margin:0;background:#fbf5ec"><img width="${side}" height="${side}" style="position:absolute;left:${off}px;top:${off}px" src="${fav}"></body>`);
    await page.waitForFunction(() => document.images[0].complete);
    const shot = await page.screenshot({ clip: { x: 0, y: 0, width: 180, height: 180 } });
    fs.writeFileSync(path.join(art, `render-favicon-svg-${side}px-centred-on-canvas-180.png`), shot);
    result[`apple-touch-icon.png vs favicon.svg at ${side}px centred on #fbf5ec 180x180 (my render)`] = await page.evaluate(async ({ a, b }) => {
      const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
      const data = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height).data; };
      const A = data(await load(a)), B = data(await load(b));
      let n = 0, max = 0; for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); if (d) n++; if (d > max) max = d; }
      return { differ: n, of: A.length / 4, maxDelta: max };
    }, { a: icon, b: `data:image/png;base64,${shot.toString('base64')}` });
  }
  console.log(JSON.stringify(result, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
