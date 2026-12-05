import { api, check, chromium, expect, failed, log, orderPosts, SAUCE_BOWL, shop, shortKeys, tokens, WEB } from './lib.mjs';

const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
const held = tokens(context);
const page = await context.newPage();
const s = shop(page);
const posts = orderPosts(page);
let saved;
const count = async () => {
  for (let i = 0; i < 50 && held.customer === null; i += 1) await new Promise((r) => setTimeout(r, 100));
  const list = await api('/orders', { token: held.customer });
  return Array.isArray(list.body) ? list.body.length : `http ${list.status}`;
};
const html502 = { status: 502, contentType: 'text/html', body: '<html><body>502 Bad Gateway</body></html>' };
const problem500 = { status: 500, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: 'Internal error', status: 500, code: 'INTERNAL', detail: 'Unexpected error.', traceId: 't' }) };

try {
  await page.goto('/');
  check('S0', 'demo start', await s.startDemo(), 201);
  await s.buildBowl(SAUCE_BOWL);
  await s.addToCart();
  saved = await s.storedCart();
  for (const [label, fulfil] of [['I3', html502], ['I3b', problem500]]) {
    const before = await count();
    const p0 = posts.length;
    await page.evaluate((cart) => localStorage.setItem('poke-cart', cart), saved);
    await page.goto('/checkout');
    await expect(page.getByTestId('checkout-total')).toBeVisible();
    await s.choose('cash');
    const seen = [];
    await page.route('**/api/v1/orders', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      seen.push((await route.fetch()).status());
      await route.fulfill(fulfil);
    }, { times: 1 });
    await s.placeButton().click();
    await expect(page.locator('form [role="alert"]')).toBeVisible();
    const notice = (await page.locator('form [role="alert"]').textContent()).trim();
    await s.placeButton().click();
    await page.waitForURL('**/order-placed/*');
    const after = await count();
    check(label, `${fulfil.status} after the commit, then Place order again`, { serverFirst: seen, notice, keys: shortKeys(posts.slice(p0).map((p) => p.key)), statuses: posts.slice(p0).map((p) => p.status), ordersAdded: after - before }, { serverFirst: [201], notice: 'Something went wrong. Try again.', keys: ['k1', 'k1'], statuses: [fulfil.status, 200], ordersAdded: 1 });
  }
} catch (error) {
  log('ERROR', String(error).split('\n').slice(0, 3).join(' | '));
  process.exitCode = 1;
} finally {
  await browser.close();
}
log('RESULT', failed() === 0 && !process.exitCode ? 'PASS' : `FAIL (${failed()} checks)`);
if (failed() > 0) process.exitCode = 1;
