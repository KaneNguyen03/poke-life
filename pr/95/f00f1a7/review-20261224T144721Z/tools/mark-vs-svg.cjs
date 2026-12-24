const fs = require('fs');
const path = require('path');
const [clone, art] = process.argv.slice(2);
const { chromium } = require(path.join(clone, 'node_modules/playwright'));
const url = (f, t) => `data:${t};base64,${fs.readFileSync(f).toString('base64')}`;
const cells = [
  ['light', '#ffffff', 'mark.svg', 'header-head-signed-out-1440-light.png'],
  ['dark', '#262019', 'mark-dark.svg', 'header-head-signed-out-1440-dark.png'],
];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const out = {};
  for (const [scheme, bg, svg, capture] of cells) {
    await page.setContent(`<body style="margin:0;background:${bg}"><img id="m" width="36" height="36" style="display:block;position:absolute;left:132px;top:18px" src="${url(path.join(clone, 'docs/design/logo', svg), 'image/svg+xml')}"></body>`);
    await page.waitForFunction(() => document.images[0].complete);
    const svgShot = await page.screenshot({ clip: { x: 132, y: 18, width: 36, height: 36 } });
    fs.writeFileSync(path.join(art, `render-${svg.replace('.svg', '')}-36px-as-img-on-${scheme}-surface.png`), svgShot);
    out[`LetterMark in the built header (${scheme}, 1440, crop 132,18 36x36) vs ${svg} at 36 px on ${scheme} surface`] = await page.evaluate(async ({ cap, svgShot }) => {
      const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
      const c1 = document.createElement('canvas'); c1.width = 36; c1.height = 36; const x1 = c1.getContext('2d'); x1.drawImage(await load(cap), -132, -18);
      const c2 = document.createElement('canvas'); c2.width = 36; c2.height = 36; const x2 = c2.getContext('2d'); x2.drawImage(await load(svgShot), 0, 0);
      const A = x1.getImageData(0, 0, 36, 36).data, B = x2.getImageData(0, 0, 36, 36).data;
      let n = 0, o16 = 0, o48 = 0, max = 0;
      for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); if (d) n++; if (d > 16) o16++; if (d > 48) o48++; if (d > max) max = d; }
      return { pixels: 1296, differ: n, over16: o16, over48: o48, maxDelta: max, crop: c1.toDataURL() };
    }, { cap: url(path.join(art, capture), 'image/png'), svgShot: `data:image/png;base64,${svgShot.toString('base64')}` });
    const key = Object.keys(out).at(-1);
    fs.writeFileSync(path.join(art, `lettermark-36px-in-built-header-${scheme}.png`), Buffer.from(out[key].crop.split(',')[1], 'base64'));
    delete out[key].crop;
  }
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
