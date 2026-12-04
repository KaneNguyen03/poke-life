import { check, chromium, expect, failed, idOf, log, orderRows, psql, SAUCE_BOWL, shop, tokens, userIdOf, WEB } from './lib.mjs';

const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
const held = tokens(context);
const page = await context.newPage();
const s = shop(page);
const posts = [];
page.on('request', (r) => {
  if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/v1/orders') {
    const body = JSON.parse(r.postData() ?? '{}');
    posts.push({ key: r.headers()['idempotency-key'], expected: body.expectedTotalVnd, method: body.paymentMethod });
  }
});
const isOrderPost = (route) => route.request().method() === 'POST';
let userId;
let saved;
const rows = () => orderRows(`o.user_id = '${userId}'`);
const keysOf = (from) => posts.slice(from).map((p) => p.key);
const short = (keys) => {
  const seen = [];
  return keys.map((k) => {
    if (!seen.includes(k)) seen.push(k);
    return `k${seen.indexOf(k) + 1}`;
  });
};

async function freshCheckout(method) {
  await page.evaluate((cart) => localStorage.setItem('poke-cart', cart), saved);
  await page.goto('/checkout');
  await expect(page.getByTestId('checkout-total')).toBeVisible();
  await s.choose(method);
}
async function noticeText() {
  const alert = page.locator('form [role="alert"]').last();
  return (await alert.count()) > 0 ? (await alert.textContent()).trim() : null;
}

try {
  await page.goto('/');
  check('I0', 'demo start', await s.startDemo(), 201);
  userId = await userIdOf(held.customer);
  await s.buildBowl(SAUCE_BOWL);
  await s.addToCart();
  saved = await s.storedCart();

  // I1 double click on Place order (cash)
  let before = rows().length;
  let p0 = posts.length;
  await freshCheckout('cash');
  await s.placeButton().dblclick();
  await page.waitForURL('**/order-placed/*');
  await page.waitForTimeout(800);
  check('I1', 'double click: POSTs sent / keys / new orders', { posts: posts.length - p0, keys: short(keysOf(p0)), orders: rows().length - before }, { posts: 1, keys: ['k1'], orders: 1 });

  // I1b two synchronous clicks in one task
  before = rows().length;
  p0 = posts.length;
  await freshCheckout('cash');
  await page.evaluate(() => {
    const b = document.querySelector('[data-action="place-order"]');
    b.click();
    b.click();
  });
  await page.waitForURL('**/order-placed/*');
  await page.waitForTimeout(800);
  log('I1b', 'two clicks in one task: POSTs', posts.length - p0, 'keys', short(keysOf(p0)), 'orders', rows().length - before);
  check('I1b', 'two clicks in one task: one order', rows().length - before, 1);

  // I2 network failure after the server committed, then press again
  before = rows().length;
  p0 = posts.length;
  await freshCheckout('cash');
  let seen = [];
  await page.route('**/api/v1/orders', async (route) => {
    if (!isOrderPost(route)) return route.fallback();
    const response = await route.fetch();
    seen.push(response.status());
    await route.abort('failed');
  }, { times: 1 });
  await s.placeButton().click();
  await expect(page.locator('form [role="alert"]')).toBeVisible();
  const afterLost = { notice: await noticeText(), placeEnabled: await s.placeButton().isEnabled(), ordersSoFar: rows().length - before, url: new URL(page.url()).pathname };
  log('I2', 'after the lost response', afterLost, 'server answered', seen);
  const replay = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/orders');
  await s.placeButton().click();
  const replayStatus = (await replay).status();
  await page.waitForURL('**/order-placed/*');
  check('I2', 'network failure then press: same key, replay 200, one order', { keys: short(keysOf(p0)), replayStatus, orders: rows().length - before }, { keys: ['k1', 'k1'], replayStatus: 200, orders: 1 });

  // I3 proxy 502 (HTML body) after the server committed, then press again
  for (const [label, fulfil] of [
    ['I3', { status: 502, contentType: 'text/html', body: '<html><body>502 Bad Gateway</body></html>' }],
    ['I3b', { status: 500, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: 'Internal error', status: 500, code: 'INTERNAL', detail: 'Unexpected error.', traceId: 't' }) }],
  ]) {
    before = rows().length;
    p0 = posts.length;
    seen = [];
    await freshCheckout('cash');
    await page.route('**/api/v1/orders', async (route) => {
      if (!isOrderPost(route)) return route.fallback();
      const response = await route.fetch();
      seen.push(response.status());
      await route.fulfill(fulfil);
    }, { times: 1 });
    await s.placeButton().click();
    await expect(page.locator('form [role="alert"]')).toBeVisible();
    log(label, `after a ${fulfil.status} that followed a commit: notice`, await noticeText(), 'server answered', seen, 'orders so far', rows().length - before);
    await s.placeButton().click();
    await page.waitForURL('**/order-placed/*');
    const result = { keys: short(keysOf(p0)), orders: rows().length - before };
    log(label, `press again after ${fulfil.status}:`, result);
    check(label, `${fulfil.status} after commit then press: orders created (one intended)`, result.orders, 1);
  }

  // I4 real CART_STALE: the price changes after the checkout loaded
  before = rows().length;
  p0 = posts.length;
  await freshCheckout('cash');
  psql(`update ingredients set price_vnd = price_vnd + 1000 where slug = 'shoyu'`);
  const staleAnswer = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/orders');
  await s.placeButton().click();
  const staleStatus = (await staleAnswer).status();
  await expect(page.getByTestId('cart-stale')).toBeVisible();
  const shownTotal = await page.locator('[data-field="new-total"]').textContent();
  const ordersBeforeConfirm = rows().length - before;
  await page.getByRole('button', { name: 'Confirm and place order' }).click();
  await page.waitForURL('**/order-placed/*');
  const confirmed = rows().at(-1);
  check('I4', 'CART_STALE: 409, new total shown, nothing created before Confirm, same key, order at the new total', { staleStatus, shownTotal, ordersBeforeConfirm, keys: short(keysOf(p0)), expected: posts.slice(p0).map((p) => p.expected), orders: rows().length - before, total: confirmed.totalVnd, page: await page.locator('[data-field="total"]').textContent() }, { staleStatus: 409, shownTotal: '116,000 ₫', ordersBeforeConfirm: 0, keys: ['k1', 'k1'], expected: [115000, 116000], orders: 1, total: 116000, page: '116,000 ₫' });
  psql(`update ingredients set price_vnd = price_vnd - 1000 where slug = 'shoyu'`);

  // I5 a 422 on the confirmation: the first body committed although the browser saw CART_STALE
  before = rows().length;
  p0 = posts.length;
  await freshCheckout('cash');
  seen = [];
  await page.route('**/api/v1/orders', async (route) => {
    if (!isOrderPost(route)) return route.fallback();
    const response = await route.fetch();
    seen.push(response.status());
    await route.fulfill({ status: 409, contentType: 'application/problem+json', body: JSON.stringify({ type: 'urn:poke-life:problem:cart-stale', title: 'Prices changed', status: 409, code: 'CART_STALE', detail: 'Prices changed.', totals: { subtotalVnd: 101000, deliveryFeeVnd: 15000, totalVnd: 116000, totalKcal: 525 }, traceId: 't' }) });
  }, { times: 1 });
  const statuses = [];
  const onResponse = (r) => {
    if (r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/orders') statuses.push(r.status());
  };
  page.on('response', onResponse);
  await s.placeButton().click();
  await expect(page.getByTestId('cart-stale')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm and place order' }).click();
  await page.waitForURL('**/order-placed/*');
  page.off('response', onResponse);
  const firstOrder = rows().at(-1);
  check('I5', '422 on the confirmation: resend first body under the same key, show the committed order', { serverFirst: seen, browserStatuses: statuses, keys: short(keysOf(p0)), expected: posts.slice(p0).map((p) => p.expected), orders: rows().length - before, shownId: idOf(page) === firstOrder.id, shownTotal: await page.locator('[data-field="total"]').textContent() }, { serverFirst: [201], browserStatuses: [409, 422, 200], keys: ['k1', 'k1', 'k1'], expected: [115000, 116000, 115000], orders: 1, shownId: true, shownTotal: '115,000 ₫' });

  // I6 a second order after a declined card
  before = rows().length;
  p0 = posts.length;
  await freshCheckout('card');
  await s.placeButton().click();
  await page.waitForURL('**/pay/*');
  const declinedId = idOf(page);
  await page.getByRole('button', { name: 'Decline', exact: true }).click();
  await expect(page.getByTestId('pay')).toHaveAttribute('data-state', 'declined');
  check('I6', 'cart kept after a decline', await s.cartCount(), '1');
  await page.getByRole('link', { name: 'Try again' }).click();
  await page.waitForURL('**/checkout');
  await s.choose('card');
  await s.placeButton().click();
  await page.waitForURL('**/pay/*');
  const two = rows().slice(before).map((r) => ({ first: r.id === declinedId, status: r.status, payment: r.payment }));
  check('I6', 'declined then Try again: new key, two orders, first CANCELLED/FAILED', { keys: short(keysOf(p0)), rows: two }, { keys: ['k1', 'k2'], rows: [{ first: true, status: 'CANCELLED', payment: 'FAILED' }, { first: false, status: 'AWAITING_PAYMENT', payment: 'PENDING' }] });

  // I7 reload of /checkout while a request is in flight (the server gets it, the tab never sees the answer)
  before = rows().length;
  p0 = posts.length;
  await freshCheckout('cash');
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/api/v1/orders', async (route) => {
    if (!isOrderPost(route)) return route.fallback();
    await gate;
    await route.fetch().catch(() => undefined);
    await route.abort().catch(() => undefined);
  }, { times: 1 });
  await s.placeButton().click();
  check('I7', 'Place order disabled while in flight', [await s.placeButton().isDisabled(), await s.placeButton().textContent()], [true, 'Placing your order…']);
  await page.reload();
  release();
  await page.waitForTimeout(1500);
  await expect(page.getByTestId('checkout-total')).toBeVisible();
  const afterReload = { url: new URL(page.url()).pathname, cartCount: await s.cartCount(), placeEnabled: await s.placeButton().isEnabled(), ordersCommitted: rows().length - before };
  log('I7', 'after reload with the first request committed server-side:', afterReload);
  await s.choose('cash');
  await s.placeButton().click();
  await page.waitForURL('**/order-placed/*');
  log('I7', 'press after reload:', { keys: short(keysOf(p0)), orders: rows().length - before });

  // I8 Back after an order, then Place order again
  before = rows().length;
  p0 = posts.length;
  await freshCheckout('cash');
  await s.placeButton().click();
  await page.waitForURL('**/order-placed/*');
  await page.goBack();
  await page.waitForURL('**/checkout');
  check('I8', 'cash, then Back: empty cart, no Place order', [await page.getByText('Your cart is empty').count() > 0 || (await page.locator('main').textContent()).includes('empty'), await s.placeButton().count()], [true, 0]);
  await freshCheckout('card');
  await s.placeButton().click();
  await page.waitForURL('**/pay/*');
  await page.goBack();
  await page.waitForURL('**/checkout');
  await s.choose('card');
  await s.placeButton().click();
  await page.waitForURL('**/pay/*');
  log('I8', 'card unpaid, Back, Place order again:', { keys: short(keysOf(p0)), newOrders: rows().slice(before).map((r) => `${r.method}:${r.status}`) });
  await page.getByRole('button', { name: 'Pay', exact: true }).click();
  await page.waitForURL('**/order-placed/*');
  await page.goBack();
  await expect(page.getByTestId('pay')).toBeVisible();
  const payBack = await page.getByTestId('pay').getAttribute('data-state');
  await page.goBack();
  await page.waitForURL('**/checkout');
  check('I8', 'card paid, Back twice: pay page says paid, checkout empty', [payBack, await s.placeButton().count(), await s.cartCount()], ['paid', 0, '0']);
  log('I-summary', 'all orders of this customer', rows().map((r) => `${r.method}:${r.status}:${r.payment}:${r.totalVnd}`));
} catch (error) {
  log('ERROR', String(error).split('\n').slice(0, 3).join(' | '));
  process.exitCode = 1;
} finally {
  await browser.close();
}
log('RESULT', failed() === 0 && !process.exitCode ? 'PASS' : `FAIL (${failed()} checks)`);
if (failed() > 0) process.exitCode = 1;
