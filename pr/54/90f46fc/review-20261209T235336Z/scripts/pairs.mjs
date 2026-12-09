import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const [clone, refDir, outFile] = process.argv.slice(2);
const { chromium } = createRequire(`${clone}/package.json`)('@playwright/test');

const collect = () => {
  const toHex = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { hex: '#' + p.slice(0, 3).map((n) => n.toString(16).padStart(2, '0')).join(''), a: p[3] ?? 1 };
  };
  const bgOf = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const c = toHex(getComputedStyle(e).backgroundColor);
      if (c && c.a > 0.5) return { hex: c.hex, by: e.className || e.tagName };
    }
    return { hex: toHex(getComputedStyle(document.documentElement).backgroundColor).hex, by: 'html' };
  };
  const opacityOf = (el) => {
    let o = 1;
    for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity);
    return o;
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('.sr-only,[aria-hidden="true"] text');
  };
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue;
    const s = getComputedStyle(el);
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const bg = bgOf(el.parentElement && toHex(s.backgroundColor)?.a > 0.5 ? el : el);
    if (own) {
      const fg = toHex(s.color);
      out.push({ kind: 'text', fg: fg.hex, bg: bg.hex, op: opacityOf(el), size: s.fontSize, weight: s.fontWeight, sel: `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`, text: el.textContent.trim().slice(0, 30), disabled: el.closest(':disabled') ? 1 : 0 });
    }
    const interactive = el.matches('button, a, input, select, textarea, label, [role="button"]');
    const bw = parseFloat(s.borderTopWidth);
    if (bw > 0 && s.borderTopStyle !== 'none') {
      const outside = bgOf(el.parentElement ?? el);
      const inside = toHex(s.backgroundColor);
      out.push({ kind: interactive ? 'control-border' : 'border', fg: toHex(s.borderTopColor).hex, bg: outside.hex, inner: inside && inside.a > 0.5 ? inside.hex : outside.hex, op: opacityOf(el), size: `${bw}px`, sel: `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`, text: el.textContent.trim().slice(0, 30), disabled: el.matches(':disabled') ? 1 : 0 });
    }
    if (interactive && toHex(s.backgroundColor)?.a > 0.5 && !(bw > 0)) {
      out.push({ kind: 'control-fill', fg: toHex(s.backgroundColor).hex, bg: bgOf(el.parentElement ?? el).hex, op: opacityOf(el), sel: `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`, text: el.textContent.trim().slice(0, 30), disabled: el.matches(':disabled') ? 1 : 0 });
    }
  }
  return out;
};

const browser = await chromium.launch();
const all = [];
for (const page of ['menu.html', 'menu.vi.html', 'builder.html', 'order.html'])
  for (const scheme of ['light', 'dark'])
    for (const width of [390, 1440]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme });
      const p = await ctx.newPage();
      await p.goto(`file://${refDir}/${page}`);
      await p.waitForTimeout(200);
      for (const r of await p.evaluate(collect)) all.push({ page, scheme, width, ...r });
      await ctx.close();
    }
await browser.close();
writeFileSync(outFile, JSON.stringify(all));
console.log(`rows ${all.length}`);
