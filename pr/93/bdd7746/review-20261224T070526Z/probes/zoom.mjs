import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('<scratch>/clone/package.json');
const { chromium } = require('playwright');
const S = '<scratch>/out';
const uri = (f) => 'data:image/svg+xml;base64,' + readFileSync(`${S}/${f}`).toString('base64');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 450 }, deviceScaleFactor: 1 });
await page.setContent('<body style="margin:0;background:#262019"><canvas id=c width=880 height=420></canvas></body>');
const gaps = await page.evaluate(async ([a, b]) => {
  const c = document.getElementById('c').getContext('2d');
  c.imageSmoothingEnabled = false;
  const res = [];
  for (const [i, src] of [a, b].entries()) {
    const img = new Image(); img.src = src; await img.decode();
    const t = document.createElement('canvas'); t.width = t.height = 36;
    const x = t.getContext('2d'); x.fillStyle = '#262019'; x.fillRect(0, 0, 36, 36); x.drawImage(img, 0, 0, 36, 36);
    c.drawImage(t, 10 + i * 440, 10, 360, 360);
  }
  c.fillStyle = '#c9b8a8'; c.font = '13px sans-serif';
  c.fillText('as shown, 36 px, each pixel x10', 10, 400); c.fillText('outline removed, 36 px, each pixel x10', 450, 400);
  return res;
}, [uri('mark-dark-as-shown.svg'), uri('mark-dark-no-outline.svg')]);
await page.locator('#c').screenshot({ path: `${S}/zoom-36px-x10.png` });
await browser.close();
