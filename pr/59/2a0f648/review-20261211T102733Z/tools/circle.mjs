import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [clone, base, outDir, capsDir] = process.argv.slice(2);
const { chromium } = createRequire(join(clone, 'package.json'))('playwright');
const RATIOS = { 'classic-salmon': 0.73, 'spicy-tuna': 0.66, 'tropical-shrimp': 0.68, 'garden-tofu': 0.68, 'teriyaki-chicken': 0.59, 'salmon-tuna-duo': 0.58, 'miso-soup': 0.5, 'salted-edamame': 0.7, gyoza: 0.64, 'matcha-mochi': 0.55 };
mkdirSync(join(capsDir, 'circles'), { recursive: true });
const browser = await chromium.launch();
const DPR = 2;
const captures = [];
for (const width of [390, 1440]) {
  const ctx = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, deviceScaleFactor: DPR, colorScheme: 'light' });
  const page = await ctx.newPage();
  await page.goto(base + '/');
  await page.waitForSelector('[data-testid=product-card] img');
  const cards = await page.$$('[data-testid=product-card]');
  for (const card of cards) {
    const slug = await card.getAttribute('data-slug');
    const span = await card.$('span.rounded-full');
    await span.scrollIntoViewIfNeeded();
    await span.evaluate(async (s) => { const i = s.querySelector('img'); if (!i.complete) await new Promise((r) => { i.onload = i.onerror = r; }); await i.decode(); });
    await page.waitForTimeout(100);
    const box = await span.boundingBox();
    const png = await span.screenshot({ animations: 'disabled' });
    const file = `circle-${width}-${slug}.png`;
    writeFileSync(join(capsDir, 'circles', file), png);
    captures.push({ width, slug, d: box.width, file, b64: png.toString('base64'), currentSrc: await span.evaluate((s) => new URL(s.querySelector('img').currentSrc).pathname) });
  }
  await ctx.close();
}

const ctx = await browser.newContext();
const page = await ctx.newPage();
await page.goto(base + '/');
const results = await page.evaluate(async ({ captures, RATIOS, DPR }) => {
  const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const pixels = (img) => { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = c.getContext('2d', { colorSpace: 'srgb' }); g.drawImage(img, 0, 0); return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; };
  const lab = (r, g, b) => { const f = (u) => { u /= 255; return u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4; }; const R = f(r), G = f(g), B = f(b); let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, y = R * 0.2126 + G * 0.7152 + B * 0.0722, z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883; const t = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116); x = t(x); y = t(y); z = t(z); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
  const at = (P, x, y) => { x = Math.max(0, Math.min(P.w - 1, Math.round(x))); y = Math.max(0, Math.min(P.h - 1, Math.round(y))); const i = (y * P.w + x) * 4; return lab(P.d[i], P.d[i + 1], P.d[i + 2]); };
  const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const median = (arr) => { const s = [...arr].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
  const mean3 = (arr) => [0, 1, 2].map((k) => median(arr.map((v) => v[k])));
  const pct = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
  const srcCache = {};
  const out = [];
  for (const cap of captures) {
    const ratio = RATIOS[cap.slug];
    if (!srcCache[cap.slug]) {
      const S = pixels(await load(`/images/products/${cap.slug}-1024.webp`));
      const corner = [];
      for (const [cx, cy] of [[0, 0], [S.w - 40, 0], [0, S.h - 40], [S.w - 40, S.h - 40]]) for (let y = cy; y < cy + 40; y += 2) for (let x = cx; x < cx + 40; x += 2) corner.push(at(S, x, y));
      const table = mean3(corner);
      const Tt = Math.max(6, pct(corner.map((c) => dE(c, table)), 0.97) * 1.2);
      const R = 512 * ratio, rc = 512 * ratio / 1.03, c0 = S.w / 2;
      const edges = [], rimS = [];
      for (let th = 0; th < 360; th++) {
        const ca = Math.cos((th * Math.PI) / 180), sa = Math.sin((th * Math.PI) / 180);
        let edge = null;
        for (let r = Math.floor(0.7 * R); r < Math.min(724, 1.35 * R); r++) {
          let ok = true;
          for (let k = 0; k < 6; k++) { if (dE(at(S, c0 + (r + k) * ca, c0 + (r + k) * sa), table) >= Tt) { ok = false; break; } }
          if (ok) { edge = r; break; }
        }
        edges.push(edge ?? Infinity);
        if (edge) for (let r = edge - 7; r <= edge - 3; r++) rimS.push(at(S, c0 + r * ca, c0 + r * sa));
      }
      const rim = mean3(rimS);
      const Tr = Math.max(8, pct(rimS.map((c) => dE(c, rim)), 0.8) * 1.3);
      const inner = edges.map((edge, th) => { if (!isFinite(edge)) return null; const ca = Math.cos((th * Math.PI) / 180), sa = Math.sin((th * Math.PI) / 180); for (let r = edge - 3; r > 0.5 * R; r--) { let food = true; for (let k = 0; k < 3; k++) if (dE(at(S, c0 + (r - k) * ca, c0 + (r - k) * sa), rim) < Tr) { food = false; break; } if (food) return r; } return null; });
      srcCache[cap.slug] = { table, Tt, rim, Tr, tableVsRim: dE(table, rim), rc, R, edgeOverCropMin: Math.min(...edges) / rc, edgeOverCropP5: pct(edges, 0.05) / rc, edgeOverCropMedian: median(edges) / rc, anglesTableInsideCrop: edges.filter((e) => e < rc).length, rimInnerOverCrop: { max: Math.max(...inner.filter(Boolean)) / rc, median: median(inner.filter(Boolean)) / rc }, anglesRimCut: inner.filter((r) => r !== null && r >= rc).length };
    }
    const src = srcCache[cap.slug];
    const C = pixels(await load('data:image/png;base64,' + cap.b64));
    const cx = C.w / 2, cy = C.h / 2, rr = C.w / 2;
    const rings = {};
    for (const k of [1, 2, 3]) {
      let table = 0, rimLike = 0, run = 0, maxRun = 0, first = -1;
      const flags = [];
      for (let th = 0; th < 360; th++) {
        const r = rr - k * DPR;
        const p = at(C, cx + r * Math.cos((th * Math.PI) / 180), cy + r * Math.sin((th * Math.PI) / 180));
        const isT = dE(p, src.table) < src.Tt && dE(p, src.table) < dE(p, src.rim);
        flags.push(isT);
        if (isT) table++;
        if (dE(p, src.rim) < src.Tr) rimLike++;
      }
      for (let i = 0; i < 720; i++) { if (flags[i % 360]) { run++; maxRun = Math.max(maxRun, Math.min(run, 360)); } else run = 0; }
      rings[`${k}px`] = { tableLike: table, rimLike, maxTableArcDeg: maxRun };
    }
    const cssPerSrc = (cap.d / 2) / src.rc;
    out.push({ width: cap.width, slug: cap.slug, d: cap.d, currentSrc: cap.currentSrc, rings, src: { tableVsRimDE: +src.tableVsRim.toFixed(1), Tt: +src.Tt.toFixed(1), Tr: +src.Tr.toFixed(1), edgeOverCropMin: +src.edgeOverCropMin.toFixed(3), edgeOverCropP5: +src.edgeOverCropP5.toFixed(3), anglesTableInsideCrop: src.anglesTableInsideCrop, rimInnerOverCropMax: +src.rimInnerOverCrop.max.toFixed(3), rimInnerOverCropMedian: +src.rimInnerOverCrop.median.toFixed(3), anglesRimCut: src.anglesRimCut, minRimVisibleCss: +((src.rc - src.rimInnerOverCrop.max * src.rc) * cssPerSrc).toFixed(2), medianRimVisibleCss: +((src.rc - src.rimInnerOverCrop.median * src.rc) * cssPerSrc).toFixed(2), marginToTableCss: +((src.edgeOverCropMin * src.rc - src.rc) * cssPerSrc).toFixed(2) } });
  }
  return out;
}, { captures: captures.map(({ b64, ...c }) => ({ ...c, b64 })), RATIOS, DPR });
writeFileSync(join(outDir, 'circle.json'), JSON.stringify(results, null, 1));
for (const r of results) console.log(`${r.width}\t${r.slug}\td=${r.d}\t${r.currentSrc.split('/').pop()}\tring1px table ${r.rings['1px'].tableLike}/360 (arc ${r.rings['1px'].maxTableArcDeg}°) rimLike ${r.rings['1px'].rimLike}/360\tring2px table ${r.rings['2px'].tableLike} rim ${r.rings['2px'].rimLike}\tring3px table ${r.rings['3px'].tableLike} rim ${r.rings['3px'].rimLike}\t| src: dE(table,rim) ${r.src.tableVsRimDE}, edge/crop min ${r.src.edgeOverCropMin} p5 ${r.src.edgeOverCropP5}, angles table-inside ${r.src.anglesTableInsideCrop}, rim-inner/crop max ${r.src.rimInnerOverCropMax} med ${r.src.rimInnerOverCropMedian}, angles rim cut ${r.src.anglesRimCut}, rim visible css min ${r.src.minRimVisibleCss} med ${r.src.medianRimVisibleCss}, margin to table css ${r.src.marginToTableCss}`);
await browser.close();
