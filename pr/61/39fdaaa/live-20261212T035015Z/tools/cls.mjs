import { createRequire } from 'node:module';

const require = createRequire(`${process.env.REPO}/package.json`);
const { chromium } = require('playwright');

const base = process.env.WEB;
const widths = [390, 1440];
const delays = [0, 1000];
const runs = 3;

const browser = await chromium.launch();
const rows = [];
for (const width of widths) {
  for (const delay of delays) {
    const values = [];
    for (let run = 0; run < runs; run += 1) {
      const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 } });
      const page = await context.newPage();
      await page.addInitScript(() => {
        window.__cls = 0;
        window.__shifts = [];
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.hadRecentInput) continue;
            window.__cls += entry.value;
            window.__shifts.push({
              value: entry.value,
              nodes: entry.sources.map((s) => s.node?.nodeName + '.' + (s.node?.className?.toString?.().slice(0, 40) ?? '')),
            });
          }
        }).observe({ type: 'layout-shift', buffered: true });
      });
      if (delay > 0) {
        await page.route('**/api/v1/products', async (route) => {
          await new Promise((resolve) => setTimeout(resolve, delay));
          await route.continue();
        });
      }
      await page.goto(base + '/');
      await page.getByTestId('product-card').first().waitFor();
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await page.waitForTimeout(1500);
      const result = await page.evaluate(() => ({ cls: window.__cls, shifts: window.__shifts }));
      values.push(Number(result.cls.toFixed(4)));
      if (run === 0 && result.shifts.length) console.error(width, delay, JSON.stringify(result.shifts).slice(0, 600));
      await context.close();
    }
    rows.push({ width, productsDelayMs: delay, cls: values });
  }
}
await browser.close();
console.log(JSON.stringify(rows));
