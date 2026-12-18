const L = require('./lib.cjs');
const out = process.argv[2];
const { log, results, save } = L.logger(out);

async function main() {
  const browser = await L.chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, extraHTTPHeaders: { 'cf-connecting-ip': '2001:db8:6806:1::1' } });
  const page = await context.newPage();
  await L.startDemo(page);
  const card = await L.placeOrder(page, 'card');
  const id = card.id;
  results.states = [];
  const pages = { order: `/orders/${id}`, placed: `/order-placed/${id}`, pay: `/pay/${id}` };
  for (const [name, path] of Object.entries(pages)) {
    for (const mode of ['loading', '404', '500']) {
      const handler = async (route) => {
        if (route.request().method() !== 'GET') return route.fallback();
        if (mode === 'loading') return new Promise(() => undefined);
        return route.fulfill({ status: Number(mode), contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: 'x', status: Number(mode), code: mode === '404' ? 'NOT_FOUND' : 'INTERNAL', detail: 'planted' }) });
      };
      await page.route(`**/api/v1/orders/${id}`, handler);
      await page.goto(`${L.WEB}${path}`);
      await page.waitForTimeout(mode === '500' ? 9000 : 1500);
      results.states.push({ page: name, mode, h1: await L.h1s(page), text: (await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 90) });
      await page.unroute(`**/api/v1/orders/${id}`, handler);
    }
    const hold = (route) => (route.request().headers()['x-poke-slot'] === 'customer' ? new Promise(() => undefined) : route.fallback());
    await page.route('**/api/v1/auth/refresh', hold);
    await page.goto(`${L.WEB}${path}`);
    await page.waitForTimeout(1500);
    results.states.push({ page: name, mode: 'session check', h1: await L.h1s(page), text: (await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 90) });
    await page.unroute('**/api/v1/auth/refresh', hold);
  }
  for (const [name, path] of Object.entries(pages)) {
    await page.goto(`${L.WEB}${path}`);
    await page.waitForTimeout(1500);
    results.states.push({ page: name, mode: 'loaded', h1: await L.h1s(page) });
  }
  for (const s of results.states) log(JSON.stringify(s));
  save();
  await browser.close();
}
main().then(() => { save(); log('done'); }, (e) => { save(); log('FAILED', String(e && e.stack || e)); process.exit(1); });
