import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const [clone, ref, out] = process.argv.slice(2);
const { chromium } = createRequire(`${clone}/package.json`)('@playwright/test');

const collect = () => {
  const rows = [];
  let i = 0;
  for (const el of document.querySelectorAll('body *')) {
    i++;
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').replace(/\s+/g, ' ').trim();
    if (!own) continue;
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const hidden = s.display === 'none' || s.visibility === 'hidden' || r.width === 0 || el.closest('.sr-only');
    const chain = [];
    for (let e = el; e && e !== document.body && chain.length < 3; e = e.parentElement) {
      const c = String(e.className || '').trim().split(/\s+/)[0];
      chain.unshift(`${e.tagName.toLowerCase()}${c ? '.' + c : ''}`);
    }
    rows.push({ i, sel: chain.join(' > '), text: own.slice(0, 32), size: s.fontSize, weight: s.fontWeight, family: s.fontFamily.split(',')[0].replace(/["']/g, ''), hidden: hidden ? 1 : 0 });
  }
  return rows;
};

const browser = await chromium.launch();
const all = {};
for (const page of ['menu.html', 'builder.html', 'order.html']) {
  all[page] = {};
  for (const width of [390, 1440]) {
    const p = await browser.newPage({ viewport: { width, height: 900 } });
    await p.goto(`file://${ref}/${page}`);
    all[page][width] = await p.evaluate(collect);
    await p.close();
  }
}
await browser.close();
writeFileSync(`${out}/textsizes.json`, JSON.stringify(all));
let n = 0, changed = 0;
const lines = [];
for (const [page, byW] of Object.entries(all)) {
  const at1440 = new Map(byW[1440].map((r) => [r.i, r]));
  for (const a of byW[390]) {
    const b = at1440.get(a.i);
    if (!b || (a.hidden && b.hidden)) continue;
    n++;
    const step = a.size !== b.size;
    if (step) changed++;
    lines.push(`${step ? 'STEP' : '    '}\t${page}\t${a.size}\t${b.size}\tw${a.weight}\t${a.family}\t${a.sel}\t"${a.text}"${a.hidden || b.hidden ? '\t(hidden at one width)' : ''}`);
  }
}
writeFileSync(`${out}/textsizes.tsv`, lines.join('\n') + '\n');
console.log(`text elements measured: ${n}; size steps between 390 and 1440: ${changed}`);
