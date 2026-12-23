import { readFileSync, writeFileSync } from 'node:fs';
import { chromium, CAP, OUT, isSuggest, catalog, newContext, startDemo, toBuilder, openPanel, setTarget, setLocale, hideLauncher } from './lib.mjs';

const mode = process.argv[2];
const cat = await catalog();
const real = JSON.parse(readFileSync('<scratch>/work/real-answers.json', 'utf8'));
const nameOf = (i, loc) => (loc === 'vi' ? i.nameVi : i.nameEn);
const longWord = (s) => Math.max(...s.split(/\s+/).map((w) => w.length));
function longAnswer(loc) {
  const byLen = [...cat].sort((a, b) => nameOf(b, loc).length - nameOf(a, loc).length);
  const byWord = [...cat].sort((a, b) => longWord(nameOf(b, loc)) - longWord(nameOf(a, loc)));
  const c1 = byLen.slice(0, 4);
  const c2 = byLen.slice(4, 8);
  const c3 = byWord.filter((i) => !c1.includes(i) && !c2.includes(i)).slice(0, 4);
  const card = (name, list) => ({ name, reason: 'x', items: list.map((i, k) => ({ ingredientId: i.id, portions: k < 2 ? 2 : 1 })), kcal: 700, priceVnd: 182000 });
  return { source: 'fallback', suggestions: [card('Salmon bowl', c1), card('Shrimp & Tofu bowl', c2), card('Tuna bowl', c3)], names: [c1, c2, c3].map((l) => l.map((i) => nameOf(i, loc))) };
}
const browser = await chromium.launch();
const ctx = await newContext(browser, mode === 'head' ? '198.51.100.201' : '198.51.100.202');
const page = await ctx.newPage();
await startDemo(page); await toBuilder(page);
const panel = await openPanel(page);
await setTarget(page, 700);
let serve;
await page.route(isSuggest, (route) => route.fulfill({ json: serve }));
const ask = async () => { await page.evaluate(() => document.querySelector('[data-action="ask"]').click()); await panel.getByTestId('suggestion').first().waitFor(); await page.waitForTimeout(300); };
const res = { mode, names: {}, cells: [], rows: {} };

const probe = () => page.evaluate(() => {
  const root = document.querySelector('[data-testid="ai-suggest"]');
  const box = root.querySelector(':scope > div');
  const split = [];
  const textOut = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.parentElement.checkVisibility()) continue;
    const owner = n.parentElement.closest('[data-testid="suggestion"]') ?? (box.contains(n.parentElement) ? box : root);
    const ob = owner.getBoundingClientRect();
    for (const w of n.textContent.matchAll(/\S+/g)) {
      const r = document.createRange(); r.setStart(n, w.index); r.setEnd(n, w.index + w[0].length);
      const rects = [...r.getClientRects()];
      if (new Set(rects.map((x) => Math.round(x.top))).size > 1) split.push(w[0]);
      if (rects.some((x) => x.right > ob.right + 0.5 || x.left < ob.left - 0.5)) textOut.push(w[0]);
    }
  }
  const outside = [...root.querySelectorAll('*')].filter((e) => {
    const r = e.getBoundingClientRect(); if (!r.width) return false;
    const o = (e.parentElement?.closest('[data-testid="suggestion"]') ?? (box.contains(e) ? box : root)).getBoundingClientRect();
    return r.right > o.right + 0.5 || r.left < o.left - 0.5;
  }).map((e) => `${e.tagName}${e.dataset.slug ? `.${e.dataset.slug}` : ''}`);
  return { sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth, split: [...new Set(split)], outside, textOut: [...new Set(textOut)] };
});
const rowShape = () => page.evaluate(() => [...document.querySelectorAll('[data-testid="suggestion"] li[data-slug]')].map((li) => {
  const d = li.querySelector('[aria-hidden="true"]').getBoundingClientRect();
  const text = [...li.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('');
  const nodes = [...li.childNodes].filter((n) => n.nodeType === 3);
  const range = document.createRange(); range.setStart(nodes[0], 0); const last = nodes.at(-1); range.setEnd(last, last.textContent.length);
  const rects = [...range.getClientRects()];
  const lines = [...new Set(rects.map((x) => Math.round(x.top)))];
  let xnWithName = null;
  if (/×\d/.test(text)) {
    const xn = nodes.find((n) => /×\d/.test(n.textContent)); const nm = nodes[0];
    const rx = document.createRange(); const at = xn.textContent.indexOf('×'); rx.setStart(xn, at); rx.setEnd(xn, at + 2);
    const words = [...nm.textContent.matchAll(/\S+/g)]; const lw = words.at(-1);
    const rn = document.createRange(); rn.setStart(nm, lw.index); rn.setEnd(nm, lw.index + lw[0].length);
    xnWithName = Math.round(rx.getClientRects()[0].top) === Math.round(rn.getClientRects()[0].top);
  }
  return { slug: li.dataset.slug, text, nameUnderDrawing: rects[0].top >= d.bottom - 1, textLines: lines.length, xnWithName, drawingHidden: li.querySelector('svg').closest('[aria-hidden="true"]') !== null, liWidth: Math.round(li.getBoundingClientRect().width) };
}));

for (const loc of ['en', 'vi']) {
  await page.setViewportSize({ width: 1440, height: 1000 }); await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  await setLocale(page, loc);
  const a = longAnswer(loc); res.names[loc] = a.names; serve = { source: a.source, suggestions: a.suggestions };
  await ask();
  for (const w of [320, 340, 360, 375, 390]) for (const s of [100, 150, 175, 200]) {
    await page.setViewportSize({ width: w, height: 844 });
    await page.evaluate((x) => { document.documentElement.style.fontSize = `${x}%`; }, s);
    await page.waitForTimeout(150);
    const m = await probe();
    res.cells.push({ loc, w, s, sideways: m.sideways, split: m.split.length, outside: m.outside.length, textOut: m.textOut.length, detail: m.outside.length || m.split.length || m.textOut.length ? m : undefined });
    if (w === 320 && s === 200) {
      res.rows[loc] = await rowShape();
      await hideLauncher(page);
      await page.getByTestId('suggestion').first().screenshot({ path: `${CAP}/row-320-200-${loc}-${mode}.png` });
      await page.getByTestId('suggestion').nth(2).screenshot({ path: `${CAP}/row-320-200-${loc}-${mode}-card3.png` });
    }
  }
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
}

// Captures for the pixel comparison: real answers, 100 % text, launcher hidden, building nothing.
await page.reload(); await page.locator('li[data-slug]').first().waitFor(); await openPanel(page); await setTarget(page, 700); await hideLauncher(page);
for (const w of [1440, 390]) for (const scheme of ['light', 'dark']) for (const loc of ['en', 'vi']) {
  await page.setViewportSize({ width: w, height: w === 390 ? 844 : 1000 });
  await page.emulateMedia({ colorScheme: scheme }); await setLocale(page, loc); serve = real[loc]; await ask(); await page.waitForTimeout(200);
  await panel.screenshot({ path: `${OUT}/cmp/${mode}-${w}-${scheme}-${loc}.png` });
}
writeFileSync(`${OUT}/probe-row-${mode}.json`, `${JSON.stringify(res, null, 2)}\n`);
const bad = res.cells.filter((c) => c.sideways || c.split || c.outside || c.textOut);
console.log(mode, 'cells', res.cells.length, 'with a problem', bad.length, JSON.stringify(bad.map(({ loc, w, s, sideways, split, outside, textOut }) => ({ loc, w, s, sideways, split, outside, textOut }))));
for (const loc of ['en', 'vi']) console.log(loc, 'rows at 320/200:', JSON.stringify(res.rows[loc].map((r) => `${r.text}|under=${r.nameUnderDrawing}|lines=${r.textLines}|xn=${r.xnWithName}`)));
await browser.close();
