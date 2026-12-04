import { check, chromium, expect, failed, log, orderRows, psql, shop, tokens, userIdOf, WEB } from './lib.mjs';

const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
const held = tokens(context);
const page = await context.newPage();
const s = shop(page);
const restore = () => psql(`update products set is_available = true, archived_at = null where slug in ('gyoza', 'miso-soup')`);
try {
  await page.goto('/');
  check('W0', 'demo start', await s.startDemo(), 201);
  const userId = await userIdOf(held.customer);
  for (const slug of ['gyoza', 'miso-soup']) await page.locator(`[data-slug="${slug}"] [data-action="add-to-cart"]`).click();
  const saved = await s.storedCart();
  const notice = async () => (await page.locator('[role="alert"]').allTextContents()).map((t) => t.trim()).join(' | ');

  // W1 unavailable before checkout loads
  psql(`update products set is_available = false where slug = 'gyoza'`);
  await page.goto('/checkout');
  await expect(page.getByTestId('checkout-total')).toBeVisible();
  check('W1', 'unavailable line: Place order disabled, message with a cart link, line marked', { disabled: await s.placeButton().isDisabled(), alert: await notice(), cartLink: await page.locator('[data-field="cart-problem"] a[href="/cart"]').count() }, { disabled: true, alert: 'Some items in your cart cannot be ordered now. Fix them in your cart', cartLink: 1 });
  restore();

  // W2 made unavailable after checkout loaded: 409 PRODUCT_UNAVAILABLE
  for (const [label, sql, status] of [
    ['W2', `update products set is_available = false where slug = 'gyoza'`, 409],
    ['W3', `update products set archived_at = now() where slug = 'gyoza'`, 400],
  ]) {
    const before = orderRows(`o.user_id = '${userId}'`).length;
    await page.evaluate((cart) => localStorage.setItem('poke-cart', cart), saved);
    await page.goto('/checkout');
    await expect(page.getByTestId('checkout-total')).toBeVisible();
    psql(sql);
    const answer = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/orders');
    await s.placeButton().click();
    const response = await answer;
    await page.waitForTimeout(1500);
    check(label, `catalog changed after load (${status}): message, cart link, Place order disabled after the refetch, no order`, { http: response.status(), alert: await notice(), disabled: await s.placeButton().isDisabled(), orders: orderRows(`o.user_id = '${userId}'`).length - before }, { http: status, alert: 'The menu changed since you filled your cart. Fix them in your cart | Some items in your cart cannot be ordered now. Fix them in your cart', disabled: true, orders: 0 });
    restore();
  }
} catch (error) {
  log('ERROR', String(error).split('\n').slice(0, 3).join(' | '));
  process.exitCode = 1;
} finally {
  restore();
  await browser.close();
}
log('RESULT', failed() === 0 && !process.exitCode ? 'PASS' : `FAIL (${failed()} checks)`);
if (failed() > 0) process.exitCode = 1;
