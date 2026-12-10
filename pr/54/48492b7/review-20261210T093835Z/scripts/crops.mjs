import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';

const [clone, originals, out] = process.argv.slice(2);
const { chromium } = createRequire(`${clone}/package.json`)('@playwright/test');
const md = readFileSync(`${clone}/docs/v2-design.md`, 'utf8');
const rows = [...md.matchAll(/^\| `([a-z-]+)` \| [^|]+\| ([0-9.]+) \|$/gm)].map((m) => [m[1], Number(m[2])]);
console.log(`ratios read from 7.4.7: ${rows.map(([p, b]) => `${p} ${b}`).join(', ')}`);

const crop = (src, b, size) =>
  `<div style="width:${size}px;height:${size}px;border-radius:50%;overflow:hidden;display:inline-block"><img src="file://${src}" style="width:100%;height:100%;object-fit:cover;transform:scale(calc(1.03 / ${b}))"></div>`;
let html = '<body style="margin:8px;background:#fbf5ec;font:13px sans-serif">';
for (const [p, b] of rows) {
  const src = `${originals}/${p}.png`;
  html += `<div style="display:inline-block;margin:6px;text-align:center">${crop(src, b, 300)}<br>${p} ${b}`;
  html += `<br>${crop(src, b - 0.02, 90)} ${crop(src, b + 0.02, 90)}<br>${(b - 0.02).toFixed(2)} / ${(b + 0.02).toFixed(2)}</div>`;
}
writeFileSync(`${out}/crops.html`, html);

const measure = async (dataUrl) => {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const N = img.width;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, N, N).data;
  const out = [];
  for (const [dx, dy, name] of [[1, 0, 'right'], [-1, 0, 'left'], [0, 1, 'down'], [0, -1, 'up']]) {
    const prof = [];
    for (let r = 0; r < N / 2; r++) {
      const px = Math.round(N / 2 + dx * r), py = Math.round(N / 2 + dy * r);
      let s = 0;
      for (let w = -3; w <= 3; w++) {
        const qx = px + (dy ? w : 0), qy = py + (dx ? w : 0);
        const i = (qy * N + qx) * 4;
        s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      }
      prof.push(s / 7);
    }
    out.push([name, prof]);
  }
  return { N, profiles: out };
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.goto(`file://${out}/crops.html`);
await page.waitForTimeout(600);
await page.screenshot({ path: `${out}/crops.png`, fullPage: true });
await browser.close();
