import { readFileSync } from 'node:fs';
import { chromium } from './lib.mjs';
const C = '<scratch>/captures';
const [A, B, name] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage();
const r = await page.evaluate(async ([a, b]) => {
  const load = async (s) => { const img = new Image(); img.src = 'data:image/png;base64,' + s; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return { w: img.width, d: x.getImageData(0, 0, img.width, img.height).data }; };
  const [p, q] = [await load(a), await load(b)];
  const px = [];
  for (let i = 0; i < p.d.length; i += 4) if (p.d[i] !== q.d[i] || p.d[i+1] !== q.d[i+1] || p.d[i+2] !== q.d[i+2]) px.push([(i / 4) % p.w, Math.floor(i / 4 / p.w), Math.max(Math.abs(p.d[i]-q.d[i]), Math.abs(p.d[i+1]-q.d[i+1]), Math.abs(p.d[i+2]-q.d[i+2]))]);
  return px;
}, [readFileSync(`${C}/${A}/${name}`).toString('base64'), readFileSync(`${C}/${B}/${name}`).toString('base64')]);
await browser.close();
const xs = r.map((p) => p[0]), ys = r.map((p) => p[1]);
console.log(name, A, 'vs', B, r.length, 'px; box x', Math.min(...xs), '-', Math.max(...xs), 'y', Math.min(...ys), '-', Math.max(...ys), '; max channel delta', Math.max(...r.map((p) => p[2])));
