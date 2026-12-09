import { createRequire } from 'node:module';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const [clone, photoDir, outDir] = process.argv.slice(2);
const { chromium } = createRequire(`${clone}/package.json`)('@playwright/test');
const doc = { 'classic-salmon': 0.73, 'spicy-tuna': 0.66, 'tropical-shrimp': 0.68, 'garden-tofu': 0.68, 'teriyaki-chicken': 0.71, 'salmon-tuna-duo': 0.58, 'miso-soup': 0.5, 'salted-edamame': 0.7, gyoza: 0.64, 'matcha-mochi': 0.55 };
const files = readdirSync(photoDir).filter((f) => f.endsWith('.png')).sort();
const frac = Number(process.env.FRAC ?? 0.5);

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
  const L = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) L[i] = 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2];
  const at = (px, py) => {
    const ix = Math.min(N - 1, Math.max(0, Math.round(px)));
    const iy = Math.min(N - 1, Math.max(0, Math.round(py)));
    return L[iy * N + ix];
  };
  const fit = (cx, cy) => {
    const pts = [];
    for (let k = 0; k < 360; k++) {
      const a = (k * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
      const prof = [];
      for (let r = 0; r < N / 2; r++) {
        let s = 0;
        for (let w = -2; w <= 2; w++) s += at(cx + r * ca - w * sa, cy + r * sa + w * ca);
        prof.push(s / 5);
      }
      let best = 0, br = -1;
      const gs = [];
      for (let r = Math.round(N * 0.18); r < N / 2 - 4; r++) {
        const g = prof[r - 3] - prof[r + 3];
        gs.push([r, g]);
        if (g > best) best = g;
      }
      for (const [r, g] of gs) if (g >= best * (globalThis.FRAC ?? 0.5)) br = r;
      if (br > 0) pts.push([cx + br * ca, cy + br * sa, br]);
    }
    return pts;
  };
  const circle = (pts) => {
    let sx = 0, sy = 0;
    for (const p of pts) { sx += p[0]; sy += p[1]; }
    const mx = sx / pts.length, my = sy / pts.length;
    let Suu = 0, Svv = 0, Suv = 0, Suuu = 0, Svvv = 0, Suvv = 0, Svuu = 0;
    for (const [px, py] of pts) {
      const u = px - mx, v = py - my;
      Suu += u * u; Svv += v * v; Suv += u * v; Suuu += u * u * u; Svvv += v * v * v; Suvv += u * v * v; Svuu += v * u * u;
    }
    const A = [[Suu, Suv], [Suv, Svv]], B = [(Suuu + Suvv) / 2, (Svvv + Svuu) / 2];
    const det = A[0][0] * A[1][1] - A[0][1] * A[1][0];
    const uc = (B[0] * A[1][1] - B[1] * A[0][1]) / det, vc = (A[0][0] * B[1] - A[1][0] * B[0]) / det;
    const cx = uc + mx, cy = vc + my;
    const r = Math.sqrt(uc * uc + vc * vc + (Suu + Svv) / pts.length);
    return { cx, cy, r };
  };
  let cx = N / 2, cy = N / 2, res;
  let pts = fit(cx, cy);
  for (let it = 0; it < 4; it++) {
    res = circle(pts);
    const dev = pts.map((p) => Math.abs(Math.hypot(p[0] - res.cx, p[1] - res.cy) - res.r)).sort((a, b) => a - b);
    const tol = Math.max(4, dev[Math.floor(dev.length * 0.6)] * 2);
    pts = pts.filter((p) => Math.abs(Math.hypot(p[0] - res.cx, p[1] - res.cy) - res.r) <= tol);
  }
  res = circle(pts);
  return { ratio: (2 * res.r) / N, cx: res.cx / N, cy: res.cy / N, inliers: pts.length };
};

const browser = await chromium.launch();
const page = await browser.newPage();
const rows = [];
for (const f of files) {
  const url = `data:image/png;base64,${readFileSync(`${photoDir}/${f}`).toString('base64')}`;
  await page.evaluate((f) => { globalThis.FRAC = f; }, frac);
  const m = await page.evaluate(measure, url);
  rows.push({ photo: f.replace('.png', ''), doc: doc[f.replace('.png', '')], ...m });
}
let html = '<body style="margin:0;background:#fbf5ec;display:flex;flex-wrap:wrap;gap:8px;font:12px sans-serif">';
for (const r of rows) {
  const src = `file://${photoDir}/${r.photo}.png`;
  html += `<div style="width:300px"><div style="position:relative;width:300px;height:300px"><img src="${src}" style="width:300px;height:300px">`;
  html += `<div style="position:absolute;left:${r.cx * 300 - (r.ratio * 150)}px;top:${r.cy * 300 - (r.ratio * 150)}px;width:${r.ratio * 300}px;height:${r.ratio * 300}px;border:2px solid #00f;border-radius:50%;box-sizing:border-box"></div>`;
  html += `<div style="position:absolute;left:${150 - r.doc * 150}px;top:${150 - r.doc * 150}px;width:${r.doc * 300}px;height:${r.doc * 300}px;border:2px dashed #f00;border-radius:50%;box-sizing:border-box"></div></div>`;
  html += `<div>${r.photo} doc ${r.doc} measured ${r.ratio.toFixed(3)}</div>`;
  html += `<div style="width:120px;height:120px;border-radius:50%;overflow:hidden;display:inline-block"><img src="${src}" style="width:100%;height:100%;object-fit:cover;transform:scale(calc(1.03 / ${r.doc}))"></div> doc crop</div>`;
}
writeFileSync(`${outDir}/bowls.html`, html);
await page.setViewportSize({ width: 1580, height: 1000 });
await page.goto(`file://${outDir}/bowls.html`);
await page.waitForTimeout(500);
await page.screenshot({ path: `${outDir}/bowls.png`, fullPage: true });
await browser.close();
for (const r of rows) console.log(`${r.photo.padEnd(18)} doc ${r.doc.toFixed(2)}  measured ${r.ratio.toFixed(3)}  centre (${r.cx.toFixed(3)}, ${r.cy.toFixed(3)})  inliers ${r.inliers}  diff ${(r.ratio - r.doc).toFixed(3)}`);
