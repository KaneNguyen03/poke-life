import { writeFileSync } from 'node:fs';
import { chromium, OUT, newContext, trackSuggest, startDemo, toBuilder, openPanel, setTarget, setLocale, settle } from './lib.mjs';

const browser = await chromium.launch();
const ctx = await newContext(browser, '198.51.100.160');
const page = await ctx.newPage();
const sent = trackSuggest(page);
const rows = [];
const step = async (name, fn) => { const n = sent.length; await fn(); await page.waitForTimeout(1200); rows.push([name, sent.length - n]); console.log(name, sent.length - n); };
await startDemo(page);
await step('builder loads signed in, then a reload', async () => { await toBuilder(page); await page.reload(); await page.locator('[data-testid="ai-suggest"]').waitFor(); });
await step('panel opens, closes, opens', async () => { await openPanel(page); const t = page.locator('[data-action="toggle-suggest"]'); await t.click(); await t.click(); });
await step('slider: 12 arrows, Home, End, Page Up, mouse drag', async () => {
  const s = page.locator('[data-testid="ai-suggest"] input[type="range"]'); await s.focus();
  for (let i = 0; i < 12; i += 1) await page.keyboard.press('ArrowRight');
  for (const k of ['Home', 'End', 'PageUp']) await page.keyboard.press(k);
  const b = await s.boundingBox(); await page.mouse.move(b.x + 5, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 }); await page.mouse.up();
});
await step('each chip on, then off', async () => { for (const d of ['vegetarian', 'vegan', 'no-seafood', 'vegetarian', 'vegan', 'no-seafood']) await page.locator(`[data-diet="${d}"]`).click(); });
await setTarget(page, 700);
await step('"Show suggestions" pressed once', async () => { await page.locator('[data-action="ask"]').click(); await settle(page); });
await step('language EN, VI, EN with cards shown', async () => { await setLocale(page, 'vi'); await setLocale(page, 'en'); });
await step('theme light, dark, light', async () => { await page.emulateMedia({ colorScheme: 'dark' }); await page.emulateMedia({ colorScheme: 'light' }); });
await step('a chip pressed and released with cards shown (cards go, come back)', async () => { await page.locator('[data-diet="vegan"]').click(); await page.locator('[data-diet="vegan"]').click(); });
await step('"Use this bowl" on the second card', async () => { await page.locator('[data-testid="suggestion"]').nth(1).locator('[data-action="use"]').click(); });
await step('double click on "Show suggestions"', async () => { await page.locator('[data-action="ask"]').dblclick(); await settle(page); });
await step('sign out, then a new demo and the builder', async () => { await page.getByRole('button', { name: 'Sign out' }).click(); await page.waitForTimeout(500); const { startDemo: s } = await import('./lib.mjs'); await s(page); await toBuilder(page); });
writeFileSync(`${OUT}/probe-requests.json`, `${JSON.stringify(rows, null, 2)}\n`);
await browser.close();
