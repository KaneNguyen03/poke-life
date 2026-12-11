import { createRequire } from 'node:module';
import { join } from 'node:path';
const [clone, base, slug, ratio, ...angles] = process.argv.slice(2);
const { chromium } = createRequire(join(clone, 'package.json'))('playwright');
const b = await chromium.launch();
const p = await b.newPage();
await p.goto(base + '/');
const res = await p.evaluate(async ({ slug, ratio, angles }) => {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = `/images/products/${slug}-1024.webp`; });
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, 1024, 1024).data;
  const lab = (r, gg, bb) => { const f = (u) => { u /= 255; return u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4; }; const R = f(r), G = f(gg), B = f(bb); let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, y = R * 0.2126 + G * 0.7152 + B * 0.0722, z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883; const t = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116); x = t(x); y = t(y); z = t(z); return [116 * y - 16, 500 * (x - y), 200 * (y - z)].map((v) => Math.round(v)); };
  const at = (x, y) => { x = Math.round(x); y = Math.round(y); const i = (y * 1024 + x) * 4; return lab(d[i], d[i + 1], d[i + 2]); };
  const rows = [];
  rows.push('corners ' + [[10, 10], [1013, 10], [10, 1013], [1013, 1013], [40, 512], [512, 40]].map(([x, y]) => at(x, y).join(',')).join(' | '));
  const R = 512 * ratio;
  for (const th of angles) {
    const ca = Math.cos((th * Math.PI) / 180), sa = Math.sin((th * Math.PI) / 180);
    const line = [];
    for (let f = 0.80; f <= 1.12; f += 0.01) { const r = f * R; line.push(`${f.toFixed(2)}:${at(512 + r * ca, 512 + r * sa).join(',')}`); }
    rows.push(`theta ${th}: ` + line.join(' '));
  }
  return rows;
}, { slug, ratio: Number(ratio), angles: angles.map(Number) });
console.log(res.join('\n'));
await b.close();
