// Compare every PNG of captures/look-head with the same name in captures/look-main: differing pixels.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from './lib.mjs';
const C = '<scratch>/captures';
const [A, B] = [process.argv[2] ?? 'look-head', process.argv[3] ?? 'look-main'];
const names = readdirSync(`${C}/${A}`).filter((n) => n.endsWith('.png')).sort();
const browser = await chromium.launch();
const page = await browser.newPage();
const rows = [];
for (const name of names) {
  const a = readFileSync(`${C}/${A}/${name}`).toString('base64');
  const b = readFileSync(`${C}/${B}/${name}`).toString('base64');
  rows.push({
    name,
    ...(await page.evaluate(async ([a, b]) => {
      const load = async (s) => {
        const img = new Image();
        img.src = 'data:image/png;base64,' + s;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const x = c.getContext('2d');
        x.drawImage(img, 0, 0);
        return { w: img.width, h: img.height, d: x.getImageData(0, 0, img.width, img.height).data };
      };
      const [p, q] = [await load(a), await load(b)];
      if (p.w !== q.w || p.h !== q.h) return { head: `${p.w}x${p.h}`, main: `${q.w}x${q.h}`, differing: 'size differs' };
      let diff = 0;
      for (let i = 0; i < p.d.length; i += 4)
        if (p.d[i] !== q.d[i] || p.d[i + 1] !== q.d[i + 1] || p.d[i + 2] !== q.d[i + 2] || p.d[i + 3] !== q.d[i + 3]) diff += 1;
      return { size: `${p.w}x${p.h}`, pixels: p.w * p.h, differing: diff };
    }, [a, b])),
  });
}
await browser.close();
writeFileSync(`${C}/pixels-${A}-vs-${B}.json`, JSON.stringify(rows, null, 1));
for (const r of rows) console.log(r.name.padEnd(34), r.size ?? `${r.head} vs ${r.main}`, 'differing', r.differing);
