import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [clone, base, outDir, capsDir] = process.argv.slice(2);
const { chromium } = createRequire(join(clone, 'package.json'))('playwright');
const RATIOS = { 'classic-salmon': 0.73, 'spicy-tuna': 0.66, 'tropical-shrimp': 0.68, 'garden-tofu': 0.68, 'teriyaki-chicken': 0.59, 'salmon-tuna-duo': 0.58, 'miso-soup': 0.5, 'salted-edamame': 0.7, gyoza: 0.64, 'matcha-mochi': 0.55 };
const DPR = 2;
const prev = JSON.parse(readFileSync(join(outDir, 'circle.json'), 'utf8'));
const caps = prev.map((r) => ({ width: r.width, slug: r.slug, d: r.d, b64: readFileSync(join(capsDir, 'circles', `circle-${r.width}-${r.slug}.png`)).toString('base64') }));
const b = await chromium.launch();
const p = await b.newPage();
await p.goto(base + '/');
const res = await p.evaluate(async ({ caps, RATIOS, DPR }) => {
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const px = (img) => { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; };
  const lab = (r, g, bb) => { const f = (u) => { u /= 255; return u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4; }; const R = f(r), G = f(g), B = f(bb); let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, y = R * 0.2126 + G * 0.7152 + B * 0.0722, z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883; const t = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116); x = t(x); y = t(y); z = t(z); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
  const at = (P, x, y) => { x = Math.max(0, Math.min(P.w - 1, Math.round(x))); y = Math.max(0, Math.min(P.h - 1, Math.round(y))); const i = (y * P.w + x) * 4; return lab(P.d[i], P.d[i + 1], P.d[i + 2]); };
  const chroma = (l) => Math.hypot(l[1], l[2]);
  const ceramic = (l) => l[0] >= 90.5 && chroma(l) <= 8;
  const neutralTable = (l) => l[0] < 88 && chroma(l) <= 5;
  const pct = (a, q) => { const s = a.filter((v) => v !== null).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : null; };
  const longestArc = (flags) => { let run = 0, best = 0; for (let i = 0; i < 720; i++) { if (flags[i % 360]) { run++; best = Math.max(best, Math.min(run, 360)); } else run = 0; } return best; };
  const src = {};
  const out = [];
  for (const cap of caps) {
    const ratio = RATIOS[cap.slug];
    const R = 512 * ratio, rc = R / 1.03;
    if (!src[cap.slug]) {
      const S = px(await load(`/images/products/${cap.slug}-1024.webp`));
      const outer = [], inner = [];
      for (let th = 0; th < 360; th++) {
        const ca = Math.cos((th * Math.PI) / 180), sa = Math.sin((th * Math.PI) / 180);
        let lastC = null, gap = 0, seen = false;
        for (let r = 0.85 * R; r <= Math.min(1.12 * R, 720); r += 0.5) {
          if (ceramic(at(S, 512 + r * ca, 512 + r * sa))) { lastC = r; seen = true; gap = 0; } else if (seen && ++gap >= 12) break;
        }
        outer.push(lastC);
        if (lastC === null) { inner.push(null); continue; }
        let r = lastC, miss = 0, start = lastC;
        for (; r > 0.6 * R; r -= 0.5) { if (ceramic(at(S, 512 + r * ca, 512 + r * sa))) { start = r; miss = 0; } else if (++miss >= 8) break; }
        inner.push(start);
      }
      const tableInside = outer.map((o) => o === null || o < rc - 1);
      const rimCut = inner.map((i) => i === null || i > rc - 1);
      const vis = inner.map((i) => (i === null ? null : rc - i));
      src[cap.slug] = { outerP5: pct(outer, 0.05) / R, outerMedian: pct(outer, 0.5) / R, innerMedian: pct(inner, 0.5) / R, innerP95: pct(inner, 0.95) / R, noRimAngles: outer.filter((o) => o === null).length, tableInsideAngles: tableInside.filter(Boolean).length, tableInsideArc: longestArc(tableInside), rimCutAngles: rimCut.filter(Boolean).length, rimCutArc: longestArc(rimCut), rimCutAt: rimCut.map((f, i) => (f ? i : null)).filter((v) => v !== null), visSrc: { p5: pct(vis, 0.05), median: pct(vis, 0.5) } };
    }
    const s = src[cap.slug];
    const C = px(await load('data:image/png;base64,' + cap.b64));
    const cx = C.w / 2, cy = C.h / 2, rr = C.w / 2;
    const ring = (k) => { const f = { ceramic: [], table: [], food: [] }; for (let th = 0; th < 360; th++) { const r = rr - k * DPR; const l = at(C, cx + r * Math.cos((th * Math.PI) / 180), cy + r * Math.sin((th * Math.PI) / 180)); const c = ceramic(l), t = !c && neutralTable(l); f.ceramic.push(c); f.table.push(t); f.food.push(!c && !t); } return Object.fromEntries(Object.entries(f).map(([k2, v]) => [k2, { n: v.filter(Boolean).length, arc: longestArc(v) }])); };
    const css = (cap.d / 2) / rc;
    out.push({ width: cap.width, slug: cap.slug, d: cap.d, ratio, ring1: ring(1), ring2: ring(2), src: { rimOuterOverR_p5: +s.outerP5.toFixed(3), rimOuterOverR_med: +s.outerMedian.toFixed(3), rimInnerOverR_med: +s.innerMedian.toFixed(3), rimInnerOverR_p95: +s.innerP95.toFixed(3), cropOverR: +(1 / 1.03).toFixed(3), noRimAngles: s.noRimAngles, tableInsideAngles: s.tableInsideAngles, tableInsideArc: s.tableInsideArc, rimCutAngles: s.rimCutAngles, rimCutArc: s.rimCutArc, rimCutAt: s.rimCutAt.length > 24 ? `${s.rimCutAt.slice(0, 24).join(',')}...` : s.rimCutAt.join(','), visibleRimCss_p5: s.visSrc.p5 === null ? null : +(s.visSrc.p5 * css).toFixed(2), visibleRimCss_med: s.visSrc.median === null ? null : +(s.visSrc.median * css).toFixed(2) } });
  }
  return out;
}, { caps, RATIOS, DPR });
writeFileSync(join(outDir, 'circle2.json'), JSON.stringify(res, null, 1));
for (const r of res) console.log(`${r.width}\t${r.slug}\td=${r.d}\tcapture ring@1css: ceramic ${r.ring1.ceramic.n}/360 table-grey ${r.ring1.table.n} (arc ${r.ring1.table.arc}°) food ${r.ring1.food.n} (arc ${r.ring1.food.arc}°)\tring@2css: ceramic ${r.ring2.ceramic.n} table ${r.ring2.table.n} (arc ${r.ring2.table.arc}°) food ${r.ring2.food.n} (arc ${r.ring2.food.arc}°)\t| src: rim outer/R p5 ${r.src.rimOuterOverR_p5} med ${r.src.rimOuterOverR_med}, inner/R med ${r.src.rimInnerOverR_med} p95 ${r.src.rimInnerOverR_p95}, crop/R ${r.src.cropOverR}; no-rim angles ${r.src.noRimAngles}; table-inside angles ${r.src.tableInsideAngles} (arc ${r.src.tableInsideArc}°); rim-cut angles ${r.src.rimCutAngles} (arc ${r.src.rimCutArc}°) at ${r.src.rimCutAt}; visible rim css p5 ${r.src.visibleRimCss_p5} med ${r.src.visibleRimCss_med}`);
await b.close();
