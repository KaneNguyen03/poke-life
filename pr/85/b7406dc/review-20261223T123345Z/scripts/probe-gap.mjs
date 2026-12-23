import { writeFileSync } from 'node:fs';
import { chromium, CAP, OUT, isSuggest, catalog, newContext, startDemo, toBuilder, openPanel, setTarget, setLocale, hideLauncher } from './lib.mjs';
const cat = await catalog();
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
const ctx = await newContext(browser, '198.51.100.205');
const page = await ctx.newPage();
await startDemo(page); await toBuilder(page);
const panel = await openPanel(page); await setTarget(page, 700); await hideLauncher(page);
let serve; await page.route(isSuggest, (r) => r.fulfill({ json: serve }));
const out = {};
for (const loc of ['en', 'vi']) {
  await page.setViewportSize({ width: 1440, height: 1000 }); await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  await setLocale(page, loc); const a = longAnswer(loc); serve = { source: a.source, suggestions: a.suggestions };
  await page.evaluate(() => document.querySelector('[data-action="ask"]').click()); await panel.getByTestId('suggestion').first().waitFor();
  await page.setViewportSize({ width: 320, height: 844 }); await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; }); await page.waitForTimeout(300);
  await page.getByTestId('suggestion').nth(1).screenshot({ path: `${CAP}/row-320-200-${loc}-head-card2.png` });
  out[loc] = await page.evaluate(() => [...document.querySelectorAll('[data-testid="suggestion"]')].flatMap((card) => {
    const lis = [...card.querySelectorAll('li[data-slug]')];
    return lis.map((li, k) => {
      const d = li.querySelector('[aria-hidden="true"]').getBoundingClientRect();
      const r = document.createRange(); r.selectNodeContents(li); const rects = [...r.getClientRects()].filter((x) => x.width > 0 && x.top >= d.bottom - 1);
      const textTop = Math.min(...rects.map((x) => x.top)); const textBottom = Math.max(...rects.map((x) => x.bottom));
      const next = lis[k + 1]?.querySelector('[aria-hidden="true"]').getBoundingClientRect();
      return { text: li.textContent, toOwnDrawing: Math.round(textTop - d.bottom), toNextDrawing: next && next.top > textBottom ? Math.round(next.top - textBottom) : null };
    });
  }));
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
}
writeFileSync(`${OUT}/probe-gap.json`, JSON.stringify(out, null, 2));
for (const [loc, rows] of Object.entries(out)) console.log(loc, JSON.stringify(rows.map((x) => `${x.text}: own ${x.toOwnDrawing} / next ${x.toNextDrawing}`)));
await browser.close();
