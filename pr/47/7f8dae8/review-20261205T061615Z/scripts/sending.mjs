import { check, chromium, expect, failed, log, orderPosts, orderRows, SAUCE_BOWL, shop, shortKeys, tokens, customerId, WEB } from './lib.mjs';

const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
const held = tokens(context);
const page = await context.newPage();
const other = await context.newPage();
const s = shop(page);
const posts = orderPosts(page);
let saved;
let userId;
const rows = () => orderRows(`o.user_id = '${userId}'`);
async function freshCheckout() {
  await page.evaluate((cart) => localStorage.setItem('poke-cart', cart), saved);
  await page.goto('/checkout');
  await expect(page.getByTestId('checkout-total')).toBeVisible();
  await s.choose('cash');
}
function holdOrders() {
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const done = page.route('**/api/v1/orders', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    const how = await gate;
    await route.abort(how).catch(() => undefined);
  }, { times: 1 });
  return { done, release: (how) => release(how) };
}

try {
  await page.goto('/');
  check('X0', 'demo start', await s.startDemo(), 201);
  userId = await customerId(held);
  await s.buildBowl(SAUCE_BOWL);
  await s.addToCart();
  saved = await s.storedCart();

  for (const how of ['failed', 'timedout', 'aborted', 'connectionreset']) {
    const before = rows().length;
    const p0 = posts.length;
    await freshCheckout();
    const hold = holdOrders();
    await hold.done;
    await s.placeButton().click();
    const whileSending = [await s.placeButton().isDisabled(), (await s.placeButton().textContent()).trim()];
    hold.release(how);
    await expect(s.placeButton()).toBeEnabled({ timeout: 10000 });
    const after = { enabled: await s.placeButton().isEnabled(), label: (await s.placeButton().textContent()).trim() };
    await s.placeButton().click();
    await page.waitForURL('**/order-placed/*');
    check(`X-${how}`, `request ends with net::${how}: Place order pressable again, then one order under the same key`, { whileSending, after, keys: shortKeys(posts.slice(p0).map((p) => p.key)), orders: rows().length - before }, { whileSending: [true, 'Placing your order…'], after: { enabled: true, label: 'Place order' }, keys: ['k1', 'k1'], orders: 1 });
  }

  {
    const before = rows().length;
    const p0 = posts.length;
    await freshCheckout();
    const hold = holdOrders();
    await hold.done;
    await s.placeButton().click();
    await page.getByRole('banner').getByRole('link', { name: /^Cart/ }).click();
    await page.waitForURL('**/cart');
    await page.getByRole('link', { name: 'Checkout', exact: true }).click();
    await page.waitForURL('**/checkout');
    await expect(page.getByTestId('checkout-total')).toBeVisible();
    const back = { enabled: await s.placeButton().isEnabled(), label: (await s.placeButton().textContent()).trim() };
    hold.release('failed');
    await s.choose('cash');
    await s.placeButton().click();
    await page.waitForURL('**/order-placed/*');
    check('X-nav', 'in flight, navigate to the cart and back: Place order pressable; the new visit takes a new key', { back, keys: shortKeys(posts.slice(p0).map((p) => p.key)), orders: rows().length - before }, { back: { enabled: true, label: 'Place order' }, keys: ['k1', 'k2'], orders: 1 });
  }

  {
    const before = rows().length;
    const p0 = posts.length;
    await freshCheckout();
    await other.goto('/');
    const hold = holdOrders();
    await hold.done;
    await s.placeButton().click();
    await other.locator('[data-slug="miso-soup"] [data-action="add-to-cart"]').click();
    await page.waitForTimeout(600);
    const afterOtherTab = { disabled: await s.placeButton().isDisabled(), label: (await s.placeButton().textContent()).trim(), fieldsetDisabled: await page.locator('fieldset[disabled]').count() };
    hold.release('failed');
    await expect(s.placeButton()).toBeEnabled({ timeout: 10000 });
    log('X-tabs', 'message shown after the failure that ended while the cart had changed:', (await page.locator('form [role="alert"]').allTextContents()).join(' | ') || '(none)');
    await s.placeButton().click();
    await page.waitForURL('**/order-placed/*');
    check('X-tabs', 'cart changed in another tab while sending: still sending; after the failure pressable; same key; one order with the new line', { afterOtherTab, keys: shortKeys(posts.slice(p0).map((p) => p.key)), lines: posts.slice(p0).map((p) => p.lines), orders: rows().length - before }, { afterOtherTab: { disabled: true, label: 'Placing your order…', fieldsetDisabled: 1 }, keys: ['k1', 'k1'], lines: [1, 2], orders: 1 });
  }

  {
    const p0 = posts.length;
    await freshCheckout();
    await page.route('**/api/v1/orders', (route) => (route.request().method() === 'POST' ? route.fulfill({ status: 429, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: 'Too many', status: 429, code: 'RATE_LIMITED', detail: 'x', traceId: 't' }) }) : route.fallback()), { times: 1 });
    await s.placeButton().click();
    await expect(page.locator('form [role="alert"]')).toBeVisible();
    log('X-429', 'a known 429 first:', { enabled: await s.placeButton().isEnabled(), alert: (await page.locator('form [role="alert"]').textContent()).trim() });
    await s.placeButton().click();
    await page.waitForURL('**/order-placed/*');
    check('X-429', 'a known 4xx (429) with no unknown before it ends the attempt: the next press takes a new key', shortKeys(posts.slice(p0).map((p) => p.key)), ['k1', 'k2']);
  }
  const storage = await page.evaluate(() => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage), values: JSON.stringify({ ...localStorage, ...sessionStorage }) }));
  const keysSeen = [...new Set(posts.map((p) => p.key))];
  check('X-storage', 'storage keys, and whether any idempotency key is written to storage', { local: storage.local.sort(), session: storage.session, anyKeyInStorage: keysSeen.some((k) => storage.values.includes(k)) }, { local: storage.local.sort(), session: [], anyKeyInStorage: false });
} catch (error) {
  log('ERROR', String(error).split('\n').slice(0, 3).join(' | '));
  process.exitCode = 1;
} finally {
  await browser.close();
}
log('RESULT', failed() === 0 && !process.exitCode ? 'PASS' : `FAIL (${failed()} checks)`);
if (failed() > 0) process.exitCode = 1;
