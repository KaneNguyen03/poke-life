import { api, check, chromium, expect, failed, idOf, log, orderPosts, orderRows, psql, SAUCE_BOWL, shop, shortKeys, tokens, customerId, WEB } from './lib.mjs';

const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
const held = tokens(context);
const page = await context.newPage();
const other = await context.newPage();
const s = shop(page);
const posts = orderPosts(page);
const restore = () => psql(`update products set is_available = true, archived_at = null where slug = 'gyoza'`);
let saved;
let userId;
const rows = () => orderRows(`o.user_id = '${userId}'`);
async function freshCheckout() {
  await page.evaluate((cart) => localStorage.setItem('poke-cart', cart), saved);
  await page.goto('/checkout');
  await expect(page.getByTestId('checkout-total')).toBeVisible();
  await s.choose('cash');
}
const alerts = async () => (await page.locator('[role="alert"]').allTextContents()).map((t) => t.trim()).join(' | ');
async function unknownFirst(write) {
  const seen = [];
  await page.route('**/api/v1/orders', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    if (write) seen.push((await route.fetch()).status());
    await route.fulfill({ status: 500, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: 'Internal error', status: 500, code: 'INTERNAL', detail: 'x', traceId: 't' }) });
  }, { times: 1 });
  await s.placeButton().click();
  await expect(page.locator('form [role="alert"]')).toBeVisible();
  return seen;
}
async function removeGyozaInOtherTab() {
  await other.goto('/cart');
  await other.getByRole('button', { name: /Remove (Vegetable gyoza|Item no longer on the menu)/i }).click();
  await page.waitForTimeout(600);
}

try {
  await page.goto('/');
  check('D0', 'demo start', await s.startDemo(), 201);
  userId = await customerId(held);
  await s.buildBowl(SAUCE_BOWL);
  await s.addToCart();
  await page.goto('/');
  await page.locator('[data-slug="gyoza"] [data-action="add-to-cart"]').click();
  saved = await s.storedCart();

  for (const [label, sql, status] of [
    ['D1', `update products set is_available = false where slug = 'gyoza'`, 409],
    ['D4', `update products set archived_at = now() where slug = 'gyoza'`, 400],
  ]) {
    const before = rows().length;
    const p0 = posts.length;
    await freshCheckout();
    await unknownFirst(false);
    psql(sql);
    await s.placeButton().click();
    await page.waitForTimeout(1500);
    const afterRefusal = { status: posts.at(-1).status, alert: await alerts(), placeDisabled: await s.placeButton().isDisabled() };
    await removeGyozaInOtherTab();
    const enabledAfterFix = await s.placeButton().isEnabled();
    await s.placeButton().click();
    await page.waitForURL('**/order-placed/*');
    const added = rows().slice(before);
    check(label, `nothing written, unknown, then ${status}, cart fixed in another tab, Place order on the same page`, { afterRefusal, enabledAfterFix, keys: shortKeys(posts.slice(p0).map((p) => p.key)), lines: posts.slice(p0).map((p) => p.lines), statuses: posts.slice(p0).map((p) => p.status), orders: added.length }, { afterRefusal: { status, alert: afterRefusal.alert, placeDisabled: true }, enabledAfterFix: true, keys: ['k1', 'k1', 'k1'], lines: [2, 2, 1], statuses: [500, status, 201], orders: 1 });
    log(label, 'message after the refusal:', afterRefusal.alert);
    restore();
  }

  {
    const before = rows().length;
    const p0 = posts.length;
    await freshCheckout();
    const seen = await unknownFirst(true);
    psql(`update products set is_available = false where slug = 'gyoza'`);
    await s.placeButton().click();
    await page.waitForURL('**/order-placed/*');
    check('D2', 'written, unknown, product then unavailable, Place order: the committed order is replayed', { seen, keys: shortKeys(posts.slice(p0).map((p) => p.key)), statuses: posts.slice(p0).map((p) => p.status), orders: rows().length - before }, { seen: [201], keys: ['k1', 'k1'], statuses: [500, 200], orders: 1 });
    restore();
  }

  {
    const before = rows().length;
    const p0 = posts.length;
    await freshCheckout();
    const seen = await unknownFirst(true);
    psql(`update products set is_available = false where slug = 'gyoza'`);
    await removeGyozaInOtherTab();
    await s.placeButton().click();
    await page.waitForURL('**/order-placed/*');
    const last = rows().at(-1);
    check('D3', 'written, unknown, cart changed in another tab, Place order: 422, the first body resent, the first order shown', { seen, keys: shortKeys(posts.slice(p0).map((p) => p.key)), lines: posts.slice(p0).map((p) => p.lines), statuses: posts.slice(p0).map((p) => p.status), orders: rows().length - before, shownIsCommitted: idOf(page) === last.id }, { seen: [201], keys: ['k1', 'k1', 'k1'], lines: [2, 1, 2], statuses: [500, 422, 200], orders: 1, shownIsCommitted: true });
    restore();
  }
  log('D-api', 'API order of checks: replay lookup, then pricing; refusals are thrown before the write (order-placement.ts place())');
} catch (error) {
  log('ERROR', String(error).split('\n').slice(0, 3).join(' | '));
  process.exitCode = 1;
} finally {
  restore();
  await browser.close();
}
log('RESULT', failed() === 0 && !process.exitCode ? 'PASS' : `FAIL (${failed()} checks)`);
if (failed() > 0) process.exitCode = 1;
