import { readFileSync } from 'node:fs';
import { chromium, CAP, WEB, isSuggest, newContext, startDemo, toBuilder, openPanel, setTarget, setLocale } from './lib.mjs';

const real = JSON.parse(readFileSync('<scratch>/work/real-answers.json', 'utf8'));
const browser = await chromium.launch();
const ctx = await newContext(browser, '198.51.100.150');
const page = await ctx.newPage();
await startDemo(page); await toBuilder(page);
const panel = await openPanel(page);
await setTarget(page, 700);
let serve = real.en;
await page.route(isSuggest, (route) => route.fulfill({ json: serve }));
const ask = async () => { await page.evaluate(() => document.querySelector('[data-action="ask"]').click()); await panel.getByTestId('suggestion').first().waitFor(); await page.waitForTimeout(400); };
for (const w of [1440, 390]) for (const scheme of ['light', 'dark']) for (const loc of ['en', 'vi']) {
  await page.setViewportSize({ width: w, height: w === 390 ? 844 : 1000 });
  await page.emulateMedia({ colorScheme: scheme }); await setLocale(page, loc); serve = real[loc]; await ask();
  await panel.screenshot({ path: `${CAP}/cards-${w}-${scheme}-${loc}.png` });
}
await page.setViewportSize({ width: 1440, height: 1000 }); await page.emulateMedia({ colorScheme: 'light' }); await setLocale(page, 'en');
serve = { source: 'model', suggestions: real.en.suggestions.map((s, i) => ({ ...s, name: ['Ocean glow bowl', 'Green harbour bowl', 'Sunrise tuna bowl'][i], reason: ['Lean salmon and two scoops of rice keep you near 700 kcal.', 'Tofu and shrimp share the protein; brown rice keeps it steady.', 'Avocado brings the fat, tuna the protein, for an even 700.'][i] })) };
await ask();
await panel.screenshot({ path: `${CAP}/model-answer-1440-light-en.png` });
await page.setViewportSize({ width: 390, height: 844 }); await page.emulateMedia({ colorScheme: 'dark' }); await setLocale(page, 'vi');
serve = real.en; await setLocale(page, 'en'); await ask(); await setLocale(page, 'vi'); await page.waitForTimeout(300);
await panel.screenshot({ path: `${CAP}/other-language-390-dark-vi.png` });
await page.locator('[data-diet="vegan"]').click(); await page.waitForTimeout(300);
await panel.screenshot({ path: `${CAP}/changed-390-dark-vi.png` });
const out = await browser.newContext({ viewport: { width: 390, height: 844 } });
const op = await out.newPage(); await op.goto(`${WEB}/build`); await op.getByTestId('ai-suggest').waitFor();
await op.getByTestId('ai-suggest').screenshot({ path: `${CAP}/signed-out-390-light-en.png` });
await browser.close();
console.log('captures done');
