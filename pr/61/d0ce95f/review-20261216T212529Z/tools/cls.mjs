import { chromium, save } from './lib.mjs';

const BASE = process.env.BASE;
const TAG = process.env.TAG;
const browser = await chromium.launch();
const rows = [];
for (const width of [390, 1440]) {
  for (const delay of [0, 1000]) {
    const totals = [];
    const windows = [];
    let sources = null;
    for (let run = 0; run < 3; run++) {
      const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 } });
      const page = await context.newPage();
      await page.addInitScript(() => {
        window.__shifts = [];
        new PerformanceObserver((list) => {
          for (const e of list.getEntries())
            if (!e.hadRecentInput)
              window.__shifts.push({ t: e.startTime, v: e.value, s: e.sources.map((x) => `${x.node?.nodeName}.${String(x.node?.className ?? '').slice(0, 30)}`) });
        }).observe({ type: 'layout-shift', buffered: true });
      });
      if (delay)
        await page.route('**/api/v1/products', async (route) => {
          await new Promise((r) => setTimeout(r, delay));
          await route.continue();
        });
      await page.goto(`${BASE}/`);
      await page.getByTestId('product-card').first().waitFor({ timeout: 30000 });
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await page.waitForTimeout(2500);
      const shifts = await page.evaluate(() => window.__shifts);
      const total = shifts.reduce((a, s) => a + s.v, 0);
      let best = 0, cur = 0, start = -1, last = -1;
      for (const s of shifts) {
        if (start < 0 || s.t - last > 1000 || s.t - start > 5000) { cur = 0; start = s.t; }
        cur += s.v; last = s.t; best = Math.max(best, cur);
      }
      totals.push(Number(total.toFixed(4)));
      windows.push(Number(best.toFixed(4)));
      if (run === 0) sources = shifts.map((s) => `${Math.round(s.t)}ms ${s.v.toFixed(4)} ${s.s.join(' ')}`);
      await context.close();
    }
    rows.push({ width, productsDelayMs: delay, total: totals, cls: windows, firstRunShifts: sources });
  }
}
await browser.close();
save(`31-cls-${TAG}`, rows);
for (const r of rows) console.log(TAG, r.width, r.productsDelayMs, 'total', JSON.stringify(r.total), 'cls', JSON.stringify(r.cls));
