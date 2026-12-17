import { writeFileSync } from 'node:fs';
import { chromium, openContext, startDemo, WEB } from './lib.mjs';
const browser = await chromium.launch();
const context = await openContext(browser, '198.51.100.63');
const page = await context.newPage();
await startDemo(page);
const rows = [];
for (const path of ['/cart', '/']) {
  const probe = await context.newPage();
  await probe.setViewportSize({ width: 390, height: 844 });
  await probe.addInitScript(() => {
    window.__shifts = [];
    new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.__shifts.push({ value: e.value, sources: e.sources.map((s) => s.node?.nodeName ?? '?') }); }).observe({ type: 'layout-shift', buffered: true });
  });
  await probe.goto(`${WEB}${path}`);
  await probe.waitForLoadState('networkidle');
  await probe.waitForTimeout(2000);
  rows.push({ path, signedIn: true, shifts: await probe.evaluate(() => window.__shifts) });
  await probe.close();
}
writeFileSync('<scratch>/out/19-cls-header-control.json', JSON.stringify(rows, null, 1));
console.log(JSON.stringify(rows.map((r) => [r.path, r.shifts.map((s) => [Math.round(s.value * 10000) / 10000, s.sources.join('+')])])));
await browser.close();
