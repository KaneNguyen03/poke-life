import { writeFileSync } from 'node:fs';
import { chromium, SUGGEST, newContext, startDemo, toBuilder, openPanel, setTarget, setLocale } from './lib.mjs';

const browser = await chromium.launch();
const ctx = await newContext(browser, '198.51.100.130');
const page = await ctx.newPage();
await startDemo(page); await toBuilder(page); await openPanel(page); await setTarget(page, 700);
const real = {};
for (const loc of ['en', 'vi']) {
  await setLocale(page, loc);
  const a = page.waitForResponse((r) => new URL(r.url()).pathname === SUGGEST);
  await page.locator('[data-action="ask"]').click();
  real[loc] = await (await a).json();
}
writeFileSync('<scratch>/work/real-answers.json', JSON.stringify(real));
console.log(Object.fromEntries(Object.entries(real).map(([k, v]) => [k, v.suggestions.map((s) => s.name)])));
await browser.close();
