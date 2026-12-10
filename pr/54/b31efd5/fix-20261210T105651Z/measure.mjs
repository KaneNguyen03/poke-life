import { chromium } from '$REPO/node_modules/playwright/index.mjs';

const dir = '$MOCKUP/direction-1';
const pages = ['menu.html', 'builder.html', 'order.html'];
const widths = [390, 1440];

const collect = () => {
  const out = [];
  const label = (el) => {
    const parts = [];
    let e = el;
    for (let i = 0; e && e !== document.body && i < 3; i++, e = e.parentElement) {
      const cls = [...e.classList].filter((c) => !/^(is-|on$|active)/.test(c)).slice(0, 2).join('.');
      parts.unshift(e.tagName.toLowerCase() + (cls ? '.' + cls : ''));
    }
    return parts.join(' > ');
  };
  for (const el of document.querySelectorAll('body *')) {
    if (['SCRIPT', 'STYLE', 'svg', 'SVG', 'use', 'symbol'].includes(el.tagName)) continue;
    const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ');
    if (!own) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const clip = cs.clip !== 'auto' || (r.width <= 1 && r.height <= 1);
    out.push({ key: label(el), text: own.slice(0, 24), size: cs.fontSize, family: cs.fontFamily.split(',')[0].replace(/"/g, ''), weight: cs.fontWeight, srOnly: clip });
  }
  return out;
};

const browser = await chromium.launch();
const rows = new Map();
for (const p of pages) {
  for (const w of widths) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(`file://${dir}/${p}`);
    for (const t of await page.evaluate(collect)) {
      const k = `${p} | ${t.key} | ${t.family} ${t.weight}`;
      const row = rows.get(k) ?? { page: p, key: t.key, font: `${t.family} ${t.weight}`, text: t.text, sr: t.srOnly, s390: new Set(), s1440: new Set() };
      row[w === 390 ? 's390' : 's1440'].add(t.size);
      rows.set(k, row);
    }
    if (p === 'menu.html' && w === 390) {
      for (const dpr of [1, 2]) {
        const c2 = await browser.newContext({ viewport: { width: 390, height: 900 }, deviceScaleFactor: dpr });
        const p2 = await c2.newPage();
        await p2.goto(`file://${dir}/${p}`);
        const b = await p2.evaluate(() => {
          const el = document.querySelector('.btn-quiet, .step-btn');
          const probe = document.createElement('div');
          probe.style.cssText = 'border: 1.5px solid red; width: 10px; height: 10px';
          document.body.append(probe);
          return { el: el ? `${el.className}: ${getComputedStyle(el).borderTopWidth}` : 'none', probe: getComputedStyle(probe).borderTopWidth };
        });
        console.log(`BORDER dpr=${dpr} ${JSON.stringify(b)}`);
        await c2.close();
      }
    }
    await ctx.close();
  }
}
await browser.close();
const sizes = [...rows.values()].map((r) => ({ ...r, s390: [...r.s390].join('/') || '-', s1440: [...r.s1440].join('/') || '-' }));
const changed = sizes.filter((r) => r.s390 !== r.s1440);
console.log(`SIZES ${sizes.length} text elements; ${changed.length} change size between 390 and 1440`);
for (const r of sizes) console.log(`${r.s390 === r.s1440 ? '  ' : '* '}${r.s390.padEnd(6)} ${r.s1440.padEnd(6)} ${r.page.padEnd(13)} ${r.font.padEnd(22)} ${r.sr ? '[sr] ' : ''}${r.key} "${r.text}"`);
