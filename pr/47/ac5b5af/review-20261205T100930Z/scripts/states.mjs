import { check, chromium, expect, failed, log, orderPosts, SAUCE_BOWL, shop, shortKeys, WEB } from './lib.mjs';

const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
const page = await context.newPage();
const other = await context.newPage();
const s = shop(page);
const posts = orderPosts(page);
let saved;
async function fresh() {
  await page.evaluate((cart) => localStorage.setItem('poke-cart', cart), saved);
  await page.goto('/checkout');
  await expect(page.getByTestId('checkout-total')).toBeVisible();
  await s.choose('cash');
}
const view = async () => ({
  place: (await s.placeButton().count()) ? { enabled: await s.placeButton().isEnabled(), label: (await s.placeButton().textContent()).trim() } : null,
  stale: await page.getByTestId('cart-stale').count(),
  fieldsetDisabled: await page.locator('fieldset[disabled]').count(),
  alert: (await page.locator('form [role="alert"]').allTextContents()).map((t) => t.trim()).join(' | ') || null,
});
function hold() {
  let release;
  const gate = new Promise((r) => {
    release = r;
  });
  const done = page.route('**/api/v1/orders', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    const how = await gate;
    if (how === 'abort') await route.abort('failed').catch(() => undefined);
    else await route.fulfill(how).catch(() => undefined);
  }, { times: 1 });
  return { done, release: (how) => release(how) };
}
const problem = (status, code, extra = {}) => ({ status, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: code, status, code, detail: 'x', traceId: 't', ...extra }) });

try {
  await page.goto('/');
  await s.startDemo();
  await s.buildBowl(SAUCE_BOWL);
  await s.addToCart();
  saved = await s.storedCart();
  await other.goto('/');

  await fresh();
  check('T-editing', 'editing', await view(), { place: { enabled: true, label: 'Place order' }, stale: 0, fieldsetDisabled: 0, alert: null });

  let h = hold();
  await h.done;
  const p0 = posts.length;
  await s.placeButton().click();
  check('T-sending', 'sending', await view(), { place: { enabled: false, label: 'Placing your order…' }, stale: 0, fieldsetDisabled: 1, alert: null });
  await other.locator('[data-slug="miso-soup"] [data-action="add-to-cart"]').click();
  await page.waitForTimeout(700);
  check('T-sending-cart-change', 'cart changed in another tab while sending', await view(), { place: { enabled: false, label: 'Placing your order…' }, stale: 0, fieldsetDisabled: 1, alert: null });
  h.release('abort');
  await expect(s.placeButton()).toBeEnabled({ timeout: 10000 });
  check('T-unknown-after-change', 'unknown answer after the cart changed: editing, no message (review N4)', await view(), { place: { enabled: true, label: 'Place order' }, stale: 0, fieldsetDisabled: 0, alert: null });

  await fresh();
  h = hold();
  await h.done;
  await s.placeButton().click();
  h.release('abort');
  await expect(page.locator('form [role="alert"]')).toBeVisible();
  check('T-unknown', 'unknown answer (network failure)', await view(), { place: { enabled: true, label: 'Place order' }, stale: 0, fieldsetDisabled: 0, alert: 'Something went wrong. Try again.' });

  await fresh();
  await page.route('**/api/v1/orders', (route) => (route.request().method() === 'POST' ? route.fulfill(problem(409, 'CART_STALE', { totals: { subtotalVnd: 101000, deliveryFeeVnd: 15000, totalVnd: 116000, totalKcal: 525 } })) : route.fallback()), { times: 1 });
  await s.placeButton().click();
  await expect(page.getByTestId('cart-stale')).toBeVisible();
  check('T-stale', 'CART_STALE confirmation', await view(), { place: null, stale: 1, fieldsetDisabled: 0, alert: null });
  await other.locator('[data-slug="gyoza"] [data-action="add-to-cart"]').click();
  await page.waitForTimeout(700);
  check('T-stale-cart-change', 'CART_STALE, then the cart changes in another tab: back to editing', await view(), { place: { enabled: true, label: 'Place order' }, stale: 0, fieldsetDisabled: 0, alert: null });

  await fresh();
  await page.route('**/api/v1/orders', (route) => (route.request().method() === 'POST' ? route.fulfill(problem(409, 'PRODUCT_UNAVAILABLE')) : route.fallback()), { times: 1 });
  await s.placeButton().click();
  await expect(page.locator('form [role="alert"]')).toBeVisible();
  check('T-refusal', 'a known refusal (409 PRODUCT_UNAVAILABLE)', await view(), { place: { enabled: true, label: 'Place order' }, stale: 0, fieldsetDisabled: 0, alert: 'The menu changed since you filled your cart. Fix them in your cart' });
  log('T-keys', 'keys of every POST', shortKeys(posts.slice(p0).map((p) => p.key)), posts.slice(p0).map((p) => p.status ?? 'aborted'));
} catch (error) {
  log('ERROR', String(error).split('\n').slice(0, 3).join(' | '));
  process.exitCode = 1;
} finally {
  await browser.close();
}
log('RESULT', failed() === 0 && !process.exitCode ? 'PASS' : `FAIL (${failed()} checks)`);
if (failed() > 0) process.exitCode = 1;
