import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
const require = createRequire(`${process.cwd()}/package.json`);
const { chromium } = require('@playwright/test');
const [before, after] = process.argv.slice(2);
const names = readdirSync(after).filter((name) => /^(menu|builder|orders)-\d+-(light|dark)-(en|vi)\.png$/.test(name)).sort();
const browser = await chromium.launch();
const page = await browser.newPage();
for (const name of names) {
  const data = (dir) => `data:image/png;base64,${readFileSync(`${dir}/${name}`).toString('base64')}`;
  const result = await page.evaluate(async ([a, b]) => {
    const load = (url) => new Promise((resolve) => { const image = new Image(); image.onload = () => resolve(image); image.src = url; });
    const [x, y] = await Promise.all([load(a), load(b)]);
    if (x.width !== y.width || x.height !== y.height) return `size ${x.width}x${x.height} -> ${y.width}x${y.height}`;
    const read = (image) => { const c = new OffscreenCanvas(image.width, image.height); const g = c.getContext('2d'); g.drawImage(image, 0, 0); return g.getImageData(0, 0, image.width, image.height).data; };
    const [p, q] = [read(x), read(y)];
    let changed = 0; let top = Infinity; let bottom = -1;
    for (let i = 0; i < p.length; i += 4) {
      if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 40) {
        changed += 1; const row = Math.floor(i / 4 / x.width); top = Math.min(top, row); bottom = Math.max(bottom, row);
      }
    }
    return changed ? `${changed} px differ, rows ${top}-${bottom}` : 'identical';
  }, [data(before), data(after)]);
  console.log(`${name}: ${result}`);
}
await browser.close();
