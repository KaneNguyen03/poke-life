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
  const C = (l) => Math.hypot(l[1], l[2]);
  const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const pct = (a, q) => { const s = a.filter((v) => v !== null && isFinite(v)).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : null; };
  const arc = (flags) => { let run = 0, best = 0; for (let i = 0; i < 720; i++) { if (flags[i % 360]) { run++; best = Math.max(best, Math.min(run, 360)); } else run = 0; } return best; };
  const out = [];
  const srcMemo = {};
  for (const cap of caps) {
    const ratio = RATIOS[cap.slug];
    const R = 512 * ratio, rc = R / 1.03;
    if (!srcMemo[cap.slug]) {
      const S = px(await load(`/images/products/${cap.slug}-1024.webp`));
      const rOut = [], rIn = [];
      for (let th = 0; th < 360; th++) {
        const ca = Math.cos((th * Math.PI) / 180), sa = Math.sin((th * Math.PI) / 180);
        const step = 0.5, r0 = 0.75 * R, r1 = Math.min(1.15 * R, 700);
        const raw = [];
        for (let r = r0; r <= r1; r += step) raw.push(at(S, 512 + r * ca, 512 + r * sa));
        const sm = raw.map((_, i) => { const w = raw.slice(Math.max(0, i - 3), i + 4); return [med(w.map((v) => v[0])), med(w.map((v) => v[1])), med(w.map((v) => v[2]))]; });
        const rOf = (i) => r0 + i * step;
        let best = null, bestDrop = 0;
        for (let i = 6; i < sm.length - 6; i++) {
          const r = rOf(i);
          if (r < 0.88 * R || r > 1.1 * R) continue;
          const inside = sm.slice(i - 6, i - 1), outside = sm.slice(i + 2, i + 6);
          const inL = med(inside.map((v) => v[0])), outL = med(outside.map((v) => v[0]));
          const inC = med(inside.map(C)), outC = med(outside.map(C));
          if (inL >= 86 && inC <= 9 && outC <= 6 && inL - outL > bestDrop) { bestDrop = inL - outL; best = r; }
        }
        rOut.push(best !== null && bestDrop >= 4 ? best : null);
        if (best === null || bestDrop < 4) { rIn.push(null); continue; }
        let inner = null;
        for (let i = Math.round((best - r0) / step) - 2; i >= 3; i--) {
          const w = sm.slice(i - 3, i + 1);
          const foodish = w.every((v) => C(v) > 10 || v[0] < 68);
          if (foodish) { inner = rOf(i + 1); break; }
        }
        rIn.push(inner ?? 0.75 * R);
      }
      const tableIn = rOut.map((o) => o !== null && o < rc - 1);
      const rimCut = rIn.map((i) => i !== null && i >= rc - 0.5);
      const css = (D) => (D / 2) / rc;
      srcMemo[cap.slug] = { rOut, rIn, tableIn, rimCut, noEdge: rOut.filter((o) => o === null).length };
    }
    const s = srcMemo[cap.slug];
    const css = (cap.d / 2) / rc;
    const vis = s.rIn.map((i) => (i === null ? null : (rc - i) * css));
    const margin = s.rOut.map((o) => (o === null ? null : (o - rc) * css));
    const Cimg = px(await load('data:image/png;base64,' + cap.b64));
    const cx = Cimg.w / 2, cy = Cimg.h / 2, rr = Cimg.w / 2;
    const ring = (k) => {
      const cls = { ceramic: [], shadowTable: [], litNeutral: [], food: [] };
      for (let th = 0; th < 360; th++) {
        const r = rr - k * DPR;
        const l = at(Cimg, cx + r * Math.cos((th * Math.PI) / 180), cy + r * Math.sin((th * Math.PI) / 180));
        const c = C(l);
        const kind = l[0] >= 88 && c <= 8 ? 'ceramic' : l[0] < 70 && c <= 4 ? 'shadowTable' : c <= 5 && l[0] < 88 ? 'litNeutral' : 'food';
        for (const k2 of Object.keys(cls)) cls[k2].push(k2 === kind);
      }
      return Object.fromEntries(Object.entries(cls).map(([k2, v]) => [k2, `${v.filter(Boolean).length}/${arc(v)}°`]));
    };
    out.push({ width: cap.width, slug: cap.slug, d: cap.d, ring1: ring(1), ring2: ring(2), src: { edgeFound: 360 - s.noEdge, rimOuterOverR: { p5: +(pct(s.rOut, 0.05) / R).toFixed(3), med: +(pct(s.rOut, 0.5) / R).toFixed(3) }, rimInnerOverR: { med: +(pct(s.rIn, 0.5) / R).toFixed(3), p95: +(pct(s.rIn, 0.95) / R).toFixed(3) }, crop: +(1 / 1.03).toFixed(3), tableInsideAngles: s.tableIn.filter(Boolean).length, tableInsideArc: arc(s.tableIn), tableInsideAt: s.tableIn.map((f, i) => (f ? i : null)).filter((v) => v !== null).join(','), rimCutAngles: s.rimCut.filter(Boolean).length, rimCutArc: arc(s.rimCut), rimCutAt: s.rimCut.map((f, i) => (f ? i : null)).filter((v) => v !== null).join(','), marginToTableCss: { min: pct(margin, 0), p5: pct(margin, 0.05) }, visibleRimCss: { p5: pct(vis, 0.05), med: pct(vis, 0.5) } } });
  }
  return out;
}, { caps, RATIOS, DPR });
writeFileSync(join(outDir, 'circle3.json'), JSON.stringify(res, null, 1));
const f = (v) => (v === null ? 'n/a' : v.toFixed(2));
for (const r of res) console.log(`${r.width}\t${r.slug}\td=${r.d}\tsrc: edge found ${r.src.edgeFound}/360; rim outer/R p5 ${r.src.rimOuterOverR.p5} med ${r.src.rimOuterOverR.med}; food edge/R med ${r.src.rimInnerOverR.med} p95 ${r.src.rimInnerOverR.p95}; crop/R ${r.src.crop}; table inside: ${r.src.tableInsideAngles} angles (arc ${r.src.tableInsideArc}°) [${r.src.tableInsideAt.slice(0, 80)}]; rim cut: ${r.src.rimCutAngles} angles (arc ${r.src.rimCutArc}°) [${r.src.rimCutAt.slice(0, 80)}]; margin rim-edge to circle css min ${f(r.src.marginToTableCss.min)} p5 ${f(r.src.marginToTableCss.p5)}; visible rim css p5 ${f(r.src.visibleRimCss.p5)} med ${f(r.src.visibleRimCss.med)}\tcapture ring 1px ${JSON.stringify(r.ring1)} 2px ${JSON.stringify(r.ring2)}`);
await b.close();
