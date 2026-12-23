// the closed panel after an answer: height, visible status text, screenshot
import { chromium, newShop, toBuilder } from './lib.mjs';
const label = process.argv[2];
const browser = await chromium.launch();
const out = { label };
try {
  for (const width of [1440, 390]) {
    const { context, page } = await newShop(browser, { viewport: { width, height: 900 } });
    await page.route((u) => u.pathname === '/api/v1/ai/bowl-suggestions', (r) => r.fulfill({ json: { source: 'model', suggestions: [{ name: 'Sunny tofu', reason: 'Light.', items: [], kcal: 612, priceVnd: 99_000 }] } }));
    const panel = await toBuilder(page);
    const box = () => panel.locator('> div').first().evaluate((d) => Math.round(d.getBoundingClientRect().height * 10) / 10);
    const fresh = await box();
    const toggle = panel.locator('[data-action="toggle-suggest"]');
    await toggle.click();
    await panel.locator('[data-action="ask"]').click();
    await panel.getByTestId('suggestion').first().waitFor();
    await toggle.click();
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.activeElement?.blur());
    out[width] = { closedFresh: fresh, closedAnswered: await box(), statusVisible: await panel.getByRole('status').evaluate((s) => { const r = s.getBoundingClientRect(); return r.width > 1 && r.height > 1 ? `${Math.round(r.width)}x${Math.round(r.height)} "${s.textContent}"` : 'no'; }) };
    await panel.screenshot({ path: `<scratch>/captures/closed-answered-${label}-${width}.png` });
    await context.close();
  }
} finally { await browser.close(); }
console.log(JSON.stringify(out));
