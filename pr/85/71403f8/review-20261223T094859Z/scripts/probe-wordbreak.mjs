import { readFileSync, writeFileSync } from 'node:fs';
import { chromium, SUGGEST, newContext, startDemo, toBuilder, openPanel, setTarget } from './lib.mjs';
const real = JSON.parse(readFileSync('<scratch>/work/real-answers.json', 'utf8'));
const browser = await chromium.launch();
const context = await newContext(browser, '198.51.100.92');
const page = await context.newPage();
await startDemo(page); await toBuilder(page);
const rows = [];
for (const locale of ['en', 'vi']) {
  await page.locator(`header button[lang="${locale}"]`).click();
  await page.unroute((u) => u.pathname === SUGGEST).catch(() => {});
  await page.route((u) => u.pathname === SUGGEST, (r) => r.fulfill({ json: real[locale] }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  await openPanel(page); await setTarget(page, 700);
  await page.evaluate(() => document.querySelector('[data-action="ask"]').click());
  await page.getByTestId('suggestion').first().waitFor();
  for (const width of [320, 390]) for (const scale of [100, 200]) {
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate((s) => { document.documentElement.style.fontSize = `${s}%`; }, scale);
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => {
      const broken = (el) => {
        const words = [];
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let t = walker.nextNode(); t; t = walker.nextNode()) {
          const re = /\S+/g; let m;
          while ((m = re.exec(t.textContent))) {
            const range = document.createRange(); range.setStart(t, m.index); range.setEnd(t, m.index + m[0].length);
            const tops = new Set([...range.getClientRects()].map((x) => Math.round(x.top)));
            if (tops.size > 1) words.push(m[0]);
          }
        }
        return words;
      };
      const out = { panel: [], builder: [] };
      for (const el of document.querySelectorAll('main button, main a, main h1, main h2, main h3, main p, main label, main legend, main span[data-field]')) {
        if (!el.checkVisibility() || el.closest('[data-chat]')) continue;
        const w = broken(el);
        if (!w.length) continue;
        const where = el.closest('[data-testid="ai-suggest"]') ? 'panel' : 'builder';
        out[where].push(...w);
      }
      return { panel: [...new Set(out.panel)], builder: [...new Set(out.builder)] };
    });
    rows.push({ locale, width, scale, ...r });
    console.log(locale, width, scale, 'panel', JSON.stringify(r.panel), 'builder', JSON.stringify(r.builder).slice(0, 300));
  }
}
writeFileSync('<scratch>/out/probe-wordbreak.json', JSON.stringify(rows, null, 2));
await browser.close();
