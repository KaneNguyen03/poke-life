import { launch, newContext, outDir, stepLogger, setView, startDemo } from './lib.mjs';

const MODE = process.env.MODE ?? 'head';
const DELAY_IP = process.env.DELAY === '1' ? 'd' : '';
const L = outDir(`cls-${MODE}`);
const step = stepLogger(L);
const browser = await launch();
const ctx = await newContext(browser, process.env.IP ?? `2001:db8:66:2${MODE === 'main' ? 0 : 1}:${process.env.BUILD === 'prod' ? 1 : 0}${DELAY_IP}${process.env.ORDERS ?? ''}::1`);
await ctx.addInitScript(() => {
  window.__shifts = [];
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (e.hadRecentInput) continue;
      const where = (e.sources ?? []).map((s) => {
        const n = s.node;
        if (!n || !n.closest) return 'unknown';
        if (n.closest('header')) return 'header';
        if (n.closest('footer')) return 'footer';
        if (n.closest('main')) return `main:${n.tagName?.toLowerCase()}${n.getAttribute?.('data-testid') ? `[${n.getAttribute('data-testid')}]` : ''}`;
        return n.tagName?.toLowerCase() ?? 'node';
      });
      window.__shifts.push({ t: Math.round(e.startTime), value: e.value, where });
    }
  }).observe({ type: 'layout-shift', buffered: true });
});
const DELAY = process.env.DELAY === '1';
const page = await ctx.newPage();
await page.goto('/');
await setView(page, { width: 390, scheme: 'light', lang: 'en' });
await startDemo(page);
await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
await page.goto('/checkout');
await page.getByTestId('checkout-form').waitFor();
await page.getByRole('button', { name: 'Place order', exact: true }).click();
await page.waitForURL('**/order-placed/*');
const id = page.url().split('/').pop();
const EXTRA = Number(process.env.ORDERS ?? '1') - 1;
for (let i = 0; i < EXTRA; i += 1) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
  await page.goto('/checkout');
  await page.getByTestId('checkout-form').waitFor();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL('**/order-placed/*');
}
await page.close();

if (DELAY) {
  await ctx.route('**/api/v1/auth/refresh', async (route) => {
    await new Promise((r) => setTimeout(r, 300));
    await route.fallback();
  });
  await ctx.route(/\/api\/v1\/orders(\/|\?|$)/, async (route) => {
    if (route.request().method() === 'GET') await new Promise((r) => setTimeout(r, 500));
    await route.fallback();
  });
}
const results = [];
for (const [path, label] of EXTRA > 0 ? [['/orders', `orders-${EXTRA + 1}`]] : [['/orders', 'orders'], [`/orders/${id}`, 'order']])
  for (const width of [390, 1440]) {
    const runs = [];
    for (let i = 0; i < 3; i += 1) {
      const p = await ctx.newPage();
      await p.setViewportSize({ width, height: width >= 1024 ? 900 : 844 });
      await p.goto(path, { waitUntil: 'networkidle' });
      await p.waitForTimeout(2000);
      const shifts = await p.evaluate(() => window.__shifts);
      const by = {};
      for (const s of shifts) {
        const key = [...new Set(s.where)].join('+') || 'none';
        by[key] = Math.round(((by[key] ?? 0) + s.value) * 10000) / 10000;
      }
      runs.push({ total: Math.round(shifts.reduce((a, s) => a + s.value, 0) * 10000) / 10000, by });
      await p.close();
    }
    const sorted = [...runs].sort((a, b) => a.total - b.total);
    results.push({ label, width, median: sorted[1].total, runs });
  }
step(`cls-${process.env.BUILD ?? 'dev'}${DELAY ? '-delayed' : ''}${EXTRA > 0 ? `-orders${EXTRA + 1}` : ''}`, { mode: MODE, build: process.env.BUILD ?? 'dev', delayed: DELAY, results });
await browser.close();
