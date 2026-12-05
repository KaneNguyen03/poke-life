import { api, check, chromium, expect, failed, idOf, log, orderPosts, orderRows, SAUCE_BOWL, shop, shortKeys, tokens, userIdOf, WEB } from './lib.mjs';

const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
const held = tokens(context);
const page = await context.newPage();
const s = shop(page);
const posts = orderPosts(page);
let saved;
const count = async () => {
  const list = await api('/orders', { token: held.customer });
  return Array.isArray(list.body) ? list.body.length : `http ${list.status}`;
};
async function freshCheckout(method) {
  await page.evaluate((cart) => localStorage.setItem('poke-cart', cart), saved);
  await page.goto('/checkout');
  await expect(page.getByTestId('checkout-total')).toBeVisible();
  await s.choose(method);
}
const notice = async () => (await page.locator('form [role="alert"]').allTextContents()).map((t) => t.trim()).join(' | ');
const html502 = { status: 502, contentType: 'text/html', body: '<html><body>502 Bad Gateway</body></html>' };
const problem500 = { status: 500, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: 'Internal error', status: 500, code: 'INTERNAL', detail: 'Unexpected error.', traceId: 't' }) };
async function commitThen(fulfil) {
  const seen = [];
  await page.route('**/api/v1/orders', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    seen.push((await route.fetch()).status());
    await route.fulfill(fulfil);
  }, { times: 1 });
  return seen;
}

try {
  await page.goto('/');
  check('S0', 'demo start', await s.startDemo(), 201);
  const userId = await userIdOf(held.customer);
  await s.buildBowl(SAUCE_BOWL);
  await s.addToCart();
  saved = await s.storedCart();

  for (const [label, fulfil] of [['I3', html502], ['I3b', problem500]]) {
    const before = await count();
    const p0 = posts.length;
    await freshCheckout('cash');
    const seen = await commitThen(fulfil);
    await s.placeButton().click();
    await expect(page.locator('form [role="alert"]')).toBeVisible();
    const shown = await notice();
    await s.placeButton().click();
    await page.waitForURL('**/order-placed/*');
    const after = await count();
    check(label, `${fulfil.status} after the commit, then Place order again`, { serverFirst: seen, notice: shown, keys: shortKeys(posts.slice(p0).map((p) => p.key)), statuses: posts.slice(p0).map((p) => p.status), ordersBefore: before, ordersAfter: after }, { serverFirst: [201], notice: 'Something went wrong. Try again.', keys: ['k1', 'k1'], statuses: [fulfil.status, 200], ordersBefore: before, ordersAfter: before + 1 });
  }

  const before = await count();
  const p0 = posts.length;
  await freshCheckout('cash');
  const seen = await commitThen(problem500);
  await s.placeButton().click();
  await expect(page.locator('form [role="alert"]')).toBeVisible();
  await page.getByLabel(/Note for the restaurant/).fill('No onion QA');
  await s.placeButton().click();
  await page.waitForURL('**/order-placed/*');
  const shownId = idOf(page);
  const rows = orderRows(`o.user_id = '${userId}'`);
  const last = rows.at(-1);
  check('I3c', '500 after the commit, a changed note, Place order: 422 path, the first order shown, one order', { serverFirst: seen, keys: shortKeys(posts.slice(p0).map((p) => p.key)), notes: posts.slice(p0).map((p) => p.note), statuses: posts.slice(p0).map((p) => p.status), ordersAdded: (await count()) - before, shownIsCommitted: shownId === last.id, storedNote: last.note }, { serverFirst: [201], keys: ['k1', 'k1', 'k1'], notes: [null, 'No onion QA', null], statuses: [500, 422, 200], ordersAdded: 1, shownIsCommitted: true, storedNote: '' });

  const p1 = posts.length;
  await freshCheckout('cash');
  await page.getByLabel('Phone').fill('0912.345.678');
  await s.placeButton().click();
  await page.waitForURL('**/order-placed/*');
  const phone = (await import('./lib.mjs')).psql(`select phone from orders where id = '${idOf(page)}'`);
  check('N5', 'phone 0912.345.678 accepted and stored without dots', [posts.slice(p1).map((p) => p.status), phone], [[201], '0912345678']);
  await freshCheckout('cash');
  for (const value of ['0912-345-678', '84912345678', '0912/345/678']) {
    await page.getByLabel('Phone').fill(value);
    const sentBefore = posts.length;
    await s.placeButton().click();
    await page.waitForTimeout(400);
    const accepted = posts.length > sentBefore;
    log('N5', value, accepted ? 'sent' : `refused in the form: ${await page.getByLabel('Phone').getAttribute('aria-invalid')}`);
    if (accepted) {
      await page.waitForURL('**/order-placed/*');
      await freshCheckout('cash');
    }
  }
} catch (error) {
  log('ERROR', String(error).split('\n').slice(0, 3).join(' | '));
  process.exitCode = 1;
} finally {
  await browser.close();
}
log('RESULT', failed() === 0 && !process.exitCode ? 'PASS' : `FAIL (${failed()} checks)`);
if (failed() > 0) process.exitCode = 1;
