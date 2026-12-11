import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [clone, base, outDir, capsDir] = process.argv.slice(2);
const { chromium } = createRequire(join(clone, 'package.json'))('playwright');
const RATIOS = { 'classic-salmon': 0.73, 'spicy-tuna': 0.66, 'tropical-shrimp': 0.68, 'garden-tofu': 0.68, 'teriyaki-chicken': 0.59, 'salmon-tuna-duo': 0.58, 'miso-soup': 0.5, 'salted-edamame': 0.7, gyoza: 0.64, 'matcha-mochi': 0.55 };
const res = JSON.parse(readFileSync(join(outDir, 'circle3.json'), 'utf8')).filter((r) => r.width === 390);
const centre = (list) => {
  const set = new Set(list.split(',').filter(Boolean).map(Number));
  let best = null, bestLen = 0;
  for (const a of set) { if (set.has((a + 359) % 360)) continue; let len = 0; while (set.has((a + len) % 360)) len++; if (len > bestLen) { bestLen = len; best = (a + Math.floor(len / 2)) % 360; } }
  return { angle: best, len: bestLen };
};
const tiles = [];
for (const r of res) {
  const t = centre(r.src.tableInsideAt), c = centre(r.src.rimCutAt);
  tiles.push({ slug: r.slug, kind: 'table', ...t });
  tiles.push({ slug: r.slug, kind: 'rim', ...c });
}
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1500, height: 1200 } });
await p.goto(base + '/');
await p.evaluate(async ({ tiles, RATIOS }) => {
  document.body.innerHTML = '';
  document.body.style.cssText = 'margin:0;background:#222;display:grid;grid-template-columns:repeat(5,290px);gap:6px;padding:6px;font:12px sans-serif;color:#fff';
  for (const t of tiles) {
    const ratio = RATIOS[t.slug];
    const R = 512 * ratio, rc = R / 1.03;
    const img = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = `/images/products/${t.slug}-1024.webp`; });
    const cell = document.createElement('div');
    const cv = document.createElement('canvas');
    cv.width = 280; cv.height = 280;
    const g = cv.getContext('2d');
    const a = ((t.angle ?? 45) * Math.PI) / 180;
    const px = 512 + rc * Math.cos(a), py = 512 + rc * Math.sin(a);
    const half = 70;
    g.imageSmoothingEnabled = false;
    g.drawImage(img, px - half, py - half, half * 2, half * 2, 0, 0, 280, 280);
    const s = 280 / (half * 2);
    const ox = (x) => (x - (px - half)) * s, oy = (y) => (y - (py - half)) * s;
    g.lineWidth = 1;
    g.strokeStyle = '#ff00ff'; g.beginPath(); g.arc(ox(512), oy(512), rc * s, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#00e5ff'; g.setLineDash([4, 4]); g.beginPath(); g.arc(ox(512), oy(512), R * s, 0, Math.PI * 2); g.stroke();
    cell.append(cv);
    const cap = document.createElement('div');
    cap.textContent = `${t.slug} ${t.kind} @${t.angle ?? '-'}° arc ${t.len}°`;
    cell.append(cap);
    document.body.append(cell);
  }
}, { tiles, RATIOS });
await p.waitForTimeout(300);
await p.screenshot({ path: join(capsDir, 'circle-edge-tiles.png'), fullPage: true });
writeFileSync(join(outDir, 'circle-tiles.json'), JSON.stringify(tiles));
console.log(tiles.map((t) => `${t.slug} ${t.kind} @${t.angle} arc ${t.len}`).join('\n'));
await b.close();
