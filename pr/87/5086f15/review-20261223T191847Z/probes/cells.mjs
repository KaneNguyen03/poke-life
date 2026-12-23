// 40 cells: 320/340/360/375/390 px x 100/150/175/200 % text x en/vi, open (3 cards) and closed.
import { writeFileSync } from 'node:fs';
import { chromium, newShop, toBuilder } from './lib.mjs';
const label = process.argv[2] ?? 'head';
const C = '<scratch>/captures';
function brokenLayout(section) {
  const split = [];
  const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement?.closest('.sr-only')) continue;
    const text = node.textContent ?? '';
    for (const word of text.matchAll(/[^ \n]+/g)) {
      const range = document.createRange();
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      const lines = new Set([...range.getClientRects()].map((rect) => Math.round(rect.bottom)));
      if (lines.size > 1) split.push(word[0]);
    }
  }
  const outside = [...section.querySelectorAll('*')]
    .filter((element) => {
      const box = (element.parentElement?.closest('li') ?? section).getBoundingClientRect();
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && (rect.right > box.right + 0.5 || rect.left < box.left - 0.5);
    })
    .map((element) => `${element.tagName}.${element.className.toString().slice(0, 20)} ${element.textContent.slice(0, 30)}`);
  const page = document.documentElement;
  const st = section.querySelector('[role="status"]');
  return { split, outside, sideways: page.scrollWidth - page.clientWidth, panelHeight: Math.round(section.getBoundingClientRect().height * 10) / 10, statusBox: st ? `${st.getBoundingClientRect().width}x${st.getBoundingClientRect().height}` : null };
}
const browser = await chromium.launch();
const result = {};
const picks = {};
try {
  for (const lang of ['en', 'vi']) {
    const { context, page } = await newShop(browser, { viewport: { width: 390, height: 844 } });
    const catalog = await (await page.request.get('/api/v1/ingredients')).json();
    const key = lang === 'en' ? 'nameEn' : 'nameVi';
    const longest = [...catalog].sort((a, b) => b[key].length - a[key].length).slice(0, 8);
    const longWord = (i) => Math.max(...i[key].split(' ').map((w) => w.length));
    const words = [...catalog].filter((i) => !longest.includes(i)).sort((a, b) => longWord(b) - longWord(a)).slice(0, 4);
    const chosen = [...longest, ...words];
    picks[lang] = chosen.map((i) => i[key]);
    const card = (name, part) => ({ name, reason: 'Fresh today, for your target.', items: chosen.slice(part * 4, part * 4 + 4).map((i, n) => ({ ingredientId: i.id, portions: n < 2 ? 2 : 1 })), kcal: 700, priceVnd: 182_000 });
    const answer = { source: 'model', suggestions: [card(lang === 'en' ? 'Salmon & Shrimp bowl' : 'Bát Cá hồi & Tôm', 0), card(lang === 'en' ? 'Teriyaki chicken bowl' : 'Bát Gà teriyaki', 1), card(lang === 'en' ? 'Tuna bowl' : 'Bát Cá ngừ', 2)] };
    await page.route((u) => u.pathname === '/api/v1/ai/bowl-suggestions', (r) => r.fulfill({ json: answer }));
    const panel = await toBuilder(page);
    await page.getByRole('group', { name: /Language|Ngôn ngữ/ }).getByRole('button', { name: lang }).click();
    const toggle = panel.locator('[data-action="toggle-suggest"]');
    await toggle.click();
    await panel.locator('[data-action="ask"]').click();
    await panel.getByTestId('suggestion').nth(2).waitFor();
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 340, 360, 375, 390]) {
      for (const pct of [100, 150, 175, 200]) {
        await page.setViewportSize({ width, height: 844 });
        await page.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, pct);
        await page.waitForTimeout(150);
        const open = await panel.evaluate(brokenLayout);
        await toggle.click();
        await page.waitForTimeout(150);
        const closed = await panel.evaluate(brokenLayout);
        await toggle.click();
        await page.waitForTimeout(100);
        result[`${lang} ${width}px ${pct}%`] = { open, closed };
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
}
writeFileSync(`${C}/cells40-${label}.json`, JSON.stringify({ picks, result }, null, 1));
const bad = Object.entries(result).filter(([, r]) => ['open', 'closed'].some((m) => r[m].sideways || r[m].split.length || r[m].outside.length));
console.log('picks', JSON.stringify(picks));
console.log('cells', Object.keys(result).length, 'cells with a problem', bad.length);
for (const [k, r] of bad) console.log(k, JSON.stringify(r));
console.log('closed panel heights', JSON.stringify(Object.fromEntries(Object.entries(result).map(([k, r]) => [k, r.closed.panelHeight]))));
console.log('closed status boxes', [...new Set(Object.values(result).map((r) => r.closed.statusBox))]);
