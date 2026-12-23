import { readFileSync, writeFileSync } from 'node:fs';
import { chromium, CAP, OUT, isSuggest, ingredientsById, newContext, startDemo, toBuilder, openPanel, setTarget, setLocale, readCards } from './lib.mjs';

const real = JSON.parse(readFileSync('<scratch>/work/real-answers.json', 'utf8'));
const byId = await ingredientsById();
const browser = await chromium.launch();
const ctx = await newContext(browser, '198.51.100.140');
const page = await ctx.newPage();
await startDemo(page); await toBuilder(page);
const panel = await openPanel(page);
await setTarget(page, 700);
let serve = real.en;
await page.route(isSuggest, (route) => route.fulfill({ json: serve }));
const ask = async () => { await page.evaluate(() => document.querySelector('[data-action="ask"]').click()); await panel.getByTestId('suggestion').first().waitFor(); await page.waitForTimeout(300); };
const res = {};

// Cards vs response: drawings, names, ×n.
res.items = {};
for (const loc of ['en', 'vi']) {
  await setLocale(page, loc); serve = real[loc]; await ask();
  const cards = await readCards(page);
  res.items[loc] = cards.map((c, i) => {
    const want = real[loc].suggestions[i].items.map(({ ingredientId, portions }) => {
      const ing = byId.get(ingredientId);
      return `${ing.slug}|${loc === 'vi' ? ing.nameVi : ing.nameEn}${portions > 1 ? ` ×${portions}` : ''}`;
    });
    const got = c.items.map((x) => `${x.slug}|${x.text}`);
    return { card: c.name, match: JSON.stringify(want) === JSON.stringify(got), everyDrawingHasName: c.items.every((x) => x.drawing && x.text.length > 0), got };
  });
}

// The 40 cells with three real cards.
const probe = () => page.evaluate(() => {
  const root = document.querySelector('[data-testid="ai-suggest"]');
  const split = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.parentElement.checkVisibility()) continue;
    for (const w of n.textContent.matchAll(/\S+/g)) {
      const r = document.createRange(); r.setStart(n, w.index); r.setEnd(n, w.index + w[0].length);
      if (new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1) split.push(w[0]);
    }
  }
  const panelBox = root.querySelector(':scope > div').getBoundingClientRect();
  const outside = [...root.querySelectorAll('*')].filter((e) => {
    const r = e.getBoundingClientRect(); if (!r.width) return false;
    const box = (e.closest('[data-testid="suggestion"]') ?? (root.querySelector(':scope > div').contains(e) ? root.querySelector(':scope > div') : root)).getBoundingClientRect();
    return r.right > box.right + 0.5 || r.left < box.left - 0.5;
  }).map((e) => `${e.tagName}.${e.dataset.field ?? e.dataset.action ?? e.dataset.diet ?? ''}`);
  return { sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth, split: [...new Set(split)], outside: [...new Set(outside)], panelWidth: Math.round(panelBox.width) };
});
res.cells = [];
for (const loc of ['en', 'vi']) {
  await setLocale(page, loc); serve = real[loc]; await page.setViewportSize({ width: 1440, height: 1000 }); await page.evaluate(() => { document.documentElement.style.fontSize = ''; }); await ask();
  for (const w of [320, 340, 360, 375, 390]) for (const s of [100, 150, 175, 200]) {
    await page.setViewportSize({ width: w, height: 844 });
    await page.evaluate((x) => { document.documentElement.style.fontSize = `${x}%`; }, s);
    await page.waitForTimeout(150);
    const m = await probe();
    res.cells.push({ loc, w, s, ...m });
    if ((w === 320 || w === 390) && (s === 100 || s === 200)) await panel.screenshot({ path: `${CAP}/large-${w}-${s}-${loc}.png` });
  }
  await page.setViewportSize({ width: 320, height: 844 });
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await page.getByTestId('suggestion').first().locator('[data-field="kcal"]').screenshot({ path: `${CAP}/kcal-pill-320-200-${loc}.png` });
  res[`pill-320-200-${loc}`] = await page.getByTestId('suggestion').first().locator('[data-field="kcal"]').evaluate((p) => {
    const r = p.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(p);
    const before = getComputedStyle(p, '::before');
    return { w: Math.round(r.width), h: Math.round(r.height), textLines: new Set([...range.getClientRects()].map((x) => Math.round(x.top))).size, iconAboveText: range.getClientRects()[0].top > r.top + parseFloat(before.height) - 2, interactive: p.matches('a,button,[tabindex]') };
  });
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
}

// Targets at 390, contrast of new text and the slider, both schemes.
res.reach = {};
await page.setViewportSize({ width: 390, height: 844 });
await page.locator('li[data-slug="edamame"] [data-action="add"]').click();
for (const scheme of ['light', 'dark']) for (const loc of ['en', 'vi']) {
  await page.emulateMedia({ colorScheme: scheme }); await setLocale(page, loc); serve = real[loc]; await ask();
  res.reach[`${scheme}-${loc}`] = await page.evaluate(() => {
    const parse = (c) => { const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0]; return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
    const hex = (h) => { const v = h.trim().replace('#', ''); return { r: parseInt(v.slice(0, 2), 16), g: parseInt(v.slice(2, 4), 16), b: parseInt(v.slice(4, 6), 16), a: 1 }; };
    const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return Number(((x + 0.05) / (y + 0.05)).toFixed(2)); };
    const blend = (t, b) => ({ r: t.r * t.a + b.r * (1 - t.a), g: t.g * t.a + b.g * (1 - t.a), b: t.b * t.a + b.b * (1 - t.a), a: 1 });
    const bgOf = (el) => { const ls = []; for (let n = el; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c.a > 0) { ls.push(c); if (c.a >= 1) break; } } let bg = { r: 255, g: 255, b: 255, a: 1 }; for (const l of ls.reverse()) bg = blend(l, bg); return bg; };
    const root = document.querySelector('[data-testid="ai-suggest"]');
    const texts = [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let t = w.nextNode(); t; t = w.nextNode()) {
      const el = t.parentElement; if (!t.textContent.trim() || !el.checkVisibility()) continue;
      let op = 1; for (let n = el; n; n = n.parentElement) op *= Number(getComputedStyle(n).opacity);
      const c = parse(getComputedStyle(el).color); const bg = bgOf(el);
      texts.push({ text: t.textContent.trim().slice(0, 30), ratio: ratio(blend({ ...c, a: c.a * op }, bg), bg), disabled: el.closest('[aria-disabled="true"]') !== null });
    }
    const css = getComputedStyle(document.documentElement);
    const tok = (n) => hex(css.getPropertyValue(`--color-${n}`));
    const panelBg = bgOf(root.querySelector('input[type="range"]'));
    const controls = [...root.querySelectorAll('button, a, input')].filter((e) => e.checkVisibility()).map((e) => { const r = e.getBoundingClientRect(); return { n: (e.getAttribute('aria-label') ?? e.textContent ?? e.type).trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; });
    const ask = root.querySelector('[data-action="ask"]'); const acs = getComputedStyle(ask);
    return {
      minText: texts.filter((x) => !x.disabled).reduce((m, x) => (x.ratio < m.ratio ? x : m), { ratio: 99 }),
      newTexts: texts.filter((x) => /×|Sushi|Cơm|Ponzu|Sốt|In this|Show sugg|Xem gợi|bowl|Bát/.test(x.text)).slice(0, 8),
      slider: { track: ratio(tok('line-strong'), panelBg), fill: ratio(tok('brand'), panelBg), thumb: ratio(tok('brand'), panelBg), thumbRingVsThumb: ratio(tok('surface'), tok('brand')) },
      ask: { bg: acs.backgroundColor, border: acs.borderTopColor, color: acs.color, borderVsPanel: ratio(parse(acs.borderTopColor), bgOf(ask.parentElement)), textVsFill: ratio(parse(acs.color), bgOf(ask)) },
      solidButtons: [...document.querySelectorAll('main button, main a')].filter((e) => e.className.split(' ').includes('bg-brand') && e.checkVisibility()).map((e) => e.dataset.action ?? e.textContent.trim()),
      under44: controls.filter((c) => c.w < 44 || c.h < 44), controls: controls.length,
    };
  });
  await panel.screenshot({ path: `${CAP}/cards-building-390-${scheme}-${loc}.png` });
}
await page.emulateMedia({ colorScheme: 'light' });
writeFileSync(`${OUT}/probe-look.json`, `${JSON.stringify(res, null, 2)}\n`);
const bad = res.cells.filter((c) => c.sideways || c.split.length || c.outside.length);
console.log('items match', JSON.stringify(Object.fromEntries(Object.entries(res.items).map(([k, v]) => [k, v.map((x) => x.match && x.everyDrawingHasName)]))));
console.log('cells', res.cells.length, 'with a problem', bad.length, JSON.stringify(bad).slice(0, 600));
console.log('pill', JSON.stringify(res['pill-320-200-en']), JSON.stringify(res['pill-320-200-vi']));
for (const [k, v] of Object.entries(res.reach)) console.log(k, JSON.stringify({ minText: v.minText, slider: v.slider, ask: v.ask, solid: v.solidButtons, under44: v.under44.length, controls: v.controls }));
await browser.close();
