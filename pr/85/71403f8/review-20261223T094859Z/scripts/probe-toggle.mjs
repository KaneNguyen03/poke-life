import { chromium, newContext, startDemo, toBuilder, openPanel } from './lib.mjs';
const browser = await chromium.launch();
const context = await newContext(browser, '198.51.100.91');
const page = await context.newPage();
await startDemo(page); await toBuilder(page); await openPanel(page);
for (const locale of ['en', 'vi']) {
  await page.locator(`header button[lang="${locale}"]`).click();
  await page.setViewportSize({ width: 320, height: 844 });
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await page.waitForTimeout(300);
  const m = await page.evaluate(() => {
    const panel = document.querySelector('[data-testid="ai-suggest"] > div').getBoundingClientRect();
    const t = document.querySelector('[data-action="toggle-suggest"]').getBoundingClientRect();
    return { panelLeft: panel.left, panelRight: panel.right, toggleLeft: t.left, toggleRight: t.right, toggleW: t.width, toggleH: t.height, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  console.log(locale, JSON.stringify(m));
  await page.locator('[data-testid="ai-suggest"] > div').screenshot({ path: `<home-path> });
}
await browser.close();
