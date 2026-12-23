import { readFileSync, writeFileSync } from 'node:fs';
import { chromium, CAP, OUT, isSuggest, newContext, startDemo, toBuilder, openPanel, setTarget, setLocale } from './lib.mjs';

const real = JSON.parse(readFileSync('<scratch>/work/real-answers.json', 'utf8'));
const browser = await chromium.launch();
const ctx = await newContext(browser, '198.51.100.170', { viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
await startDemo(page); await toBuilder(page);
const panel = await openPanel(page);
await setTarget(page, 700);
let serve = real.en;
await page.route(isSuggest, (route) => route.fulfill({ json: serve }));
await page.evaluate(() => document.querySelector('[data-action="ask"]').click());
await panel.getByTestId('suggestion').first().waitFor();
const rings = [];
for (const scheme of ['light', 'dark']) {
  await page.emulateMedia({ colorScheme: scheme });
  await page.locator('[data-action="toggle-suggest"]').focus();
  await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
  for (let i = 0; i < 10; i += 1) {
    const f = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el?.closest('[data-testid="ai-suggest"]')) return null;
      const cs = getComputedStyle(el);
      return { el: (el.dataset.action ?? el.dataset.diet ?? el.type ?? '').toString(), outline: `${cs.outlineWidth} ${cs.outlineStyle} ${cs.outlineColor}`, offset: cs.outlineOffset, focusVisible: el.matches(':focus-visible') };
    });
    if (!f) break;
    rings.push({ scheme, ...f });
    await page.keyboard.press('Tab');
  }
}
writeFileSync(`${OUT}/probe-focus.json`, `${JSON.stringify(rings, null, 2)}\n`);
console.log(JSON.stringify([...new Set(rings.map((r) => `${r.scheme} ${r.outline} offset ${r.offset} fv=${r.focusVisible}`))]), rings.length);
await page.addStyleTag({ content: 'button[aria-haspopup="dialog"] { visibility: hidden !important; }' });
for (const scheme of ['light', 'dark']) for (const loc of ['en', 'vi']) {
  await page.emulateMedia({ colorScheme: scheme }); await setLocale(page, loc); serve = real[loc];
  await page.evaluate(() => document.querySelector('[data-action="ask"]').click());
  await panel.getByTestId('suggestion').first().waitFor(); await page.waitForTimeout(400);
  await panel.screenshot({ path: `${CAP}/cards-390-${scheme}-${loc}-launcher-hidden.png` });
}
await browser.close();
