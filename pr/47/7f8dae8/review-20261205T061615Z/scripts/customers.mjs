import { api, check, chromium, DEV_PASSWORD, expect, failed, idOf, log, orderPosts, orderRows, psql, SAUCE_BOWL, shop, shortKeys, tokens, WEB } from './lib.mjs';

const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
const held = tokens(context);
const page = await context.newPage();
const s = shop(page);
const posts = orderPosts(page);
const A_EMAIL = 'customer@dev.poke';
const aId = psql(`select id from users where email = '${A_EMAIL}'`);
const ordersOf = (userId) => orderRows(`o.user_id = '${userId}'`);
const fields = async () => ({
  name: await page.getByLabel('Name').inputValue(),
  phone: await page.getByLabel('Phone').inputValue(),
  address: await page.getByLabel('Delivery address').inputValue(),
  note: await page.getByLabel(/Note for the restaurant/).inputValue(),
  stale: await page.getByTestId('cart-stale').count(),
  sandboxNotice: await page.getByTestId('sandbox-notice').count(),
});
async function fillA() {
  await page.getByLabel('Name').fill('Alice Unique QA');
  await page.getByLabel('Phone').fill('0912 345 678');
  await page.getByLabel('Delivery address').fill('9 Private Lane, District 3');
  await page.getByLabel(/Note for the restaurant/).fill('ring twice');
  await s.choose('cash');
}
const problem500 = { status: 500, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: 'Internal error', status: 500, code: 'INTERNAL', detail: 'x', traceId: 't' }) };

try {
  await page.goto('/');
  await s.buildBowl(SAUCE_BOWL);
  await s.addToCart();
  const saved = await s.storedCart();
  const aBefore = ordersOf(aId).length;

  // K1 A signs in on /checkout, gets an unknown answer after a commit
  await s.toCheckout();
  await s.signIn(A_EMAIL, DEV_PASSWORD);
  await expect(page.getByTestId('checkout-form')).toBeVisible();
  await fillA();
  const p0 = posts.length;
  await page.route('**/api/v1/orders', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    await route.fetch();
    await route.fulfill(problem500);
  }, { times: 1 });
  await s.placeButton().click();
  await expect(page.locator('form [role="alert"]')).toBeVisible();
  const keyA = posts.at(-1).key;
  check('K1', 'A: committed, then a 500; one order in the DB', ordersOf(aId).length - aBefore, 1);

  // K2 A signs out; B starts a demo on the same page
  await s.signOut();
  await expect(page.getByRole('button', { name: 'Try the demo' }).first()).toBeVisible();
  check('K2', 'signed out on /checkout: no contact form, no stale confirmation, cart kept', [await page.getByTestId('checkout-form').count(), await page.getByTestId('cart-stale').count(), await s.cartCount()], [0, 0, '1']);
  const demo = await s.startDemo();
  await expect(page.getByTestId('checkout-form')).toBeVisible();
  const bFields = await fields();
  check('K2', 'B (a new sandbox) sees only its own defaults', { demo, ...bFields }, { demo: 201, name: 'Demo guest', phone: '0900 000 000', address: '1 Demo Street, District 1, Ho Chi Minh City', note: '', stale: 0, sandboxNotice: 1 });
  const bId = (await api('/me', { token: held.customer })).body.id;
  await s.choose('cash');
  const p1 = posts.length;
  await s.placeButton().click();
  await page.waitForURL('**/order-placed/*');
  const bOrders = ordersOf(bId);
  check('K3', "B's press: a new key, never A's; B's order has B's contact data", { keyIsA: posts[p1].key === keyA, keys: shortKeys(posts.slice(p0).map((p) => p.key)), bOrders: bOrders.map((o) => o.contactName), aOrders: ordersOf(aId).length - aBefore }, { keyIsA: false, keys: ['k1', 'k2'], bOrders: ['Demo guest'], aOrders: 1 });

  // K4 B signs out; A signs back in on /checkout, presses again
  await page.evaluate((cart) => localStorage.setItem('poke-cart', cart), saved);
  await page.goto('/checkout');
  await s.signOut();
  log('K4', 'note: reloading /checkout here would end the visit; the sign-out and sign-in below stay on one page');
  await s.signIn(A_EMAIL, DEV_PASSWORD);
  await expect(page.getByTestId('checkout-form')).toBeVisible();
  log('K4', 'A back after a reload of /checkout: a new visit, so the attempts are gone (decision 2)');
  await fillA();
  const p2 = posts.length;
  await s.placeButton().click();
  await page.waitForURL(/\/(order-placed|pay)\//);
  log('K4', 'after a new visit: keys', shortKeys([keyA, ...posts.slice(p2).map((p) => p.key)]), 'A orders added', ordersOf(aId).length - aBefore);

  // K5 the same page: A unknown, sign out, sign in again as A, press
  const aBefore5 = ordersOf(aId).length;
  await page.evaluate((cart) => localStorage.setItem('poke-cart', cart), saved);
  await page.goto('/checkout');
  await expect(page.getByTestId('checkout-form')).toBeVisible();
  await fillA();
  const p3 = posts.length;
  await page.route('**/api/v1/orders', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    await route.fetch();
    await route.fulfill(problem500);
  }, { times: 1 });
  await s.placeButton().click();
  await expect(page.locator('form [role="alert"]')).toBeVisible();
  await s.signOut();
  await expect(page.getByLabel('Email')).toBeVisible();
  await s.signIn(A_EMAIL, DEV_PASSWORD);
  await expect(page.getByTestId('checkout-form')).toBeVisible();
  const aBack = await fields();
  await fillA();
  await s.placeButton().click();
  await page.waitForURL(/\/(order-placed|pay)\//);
  check('K5', 'A: unknown, sign-out and sign-in on the same page, press: same key, one order', { formAfterSignIn: { name: aBack.name, address: aBack.address, stale: aBack.stale }, keys: shortKeys(posts.slice(p3).map((p) => p.key)), statuses: posts.slice(p3).map((p) => p.status), aOrdersAdded: ordersOf(aId).length - aBefore5 }, { formAfterSignIn: { name: aBack.name, address: '', stale: 0 }, keys: ['k1', 'k1'], statuses: [500, 200], aOrdersAdded: 1 });
  log('K5', 'A form after sign-in shows the profile name:', aBack.name);

  // K6 a CART_STALE confirmation of A is not shown to B
  await page.evaluate((cart) => localStorage.setItem('poke-cart', cart), saved);
  await page.goto('/checkout');
  await expect(page.getByTestId('checkout-form')).toBeVisible();
  await fillA();
  await page.route('**/api/v1/orders', (route) => (route.request().method() === 'POST' ? route.fulfill({ status: 409, contentType: 'application/problem+json', body: JSON.stringify({ type: 'urn:poke-life:problem:cart-stale', title: 'Prices changed', status: 409, code: 'CART_STALE', detail: 'x', totals: { subtotalVnd: 101000, deliveryFeeVnd: 15000, totalVnd: 116000, totalKcal: 525 }, traceId: 't' }) }) : route.fallback()), { times: 1 });
  await s.placeButton().click();
  await expect(page.getByTestId('cart-stale')).toBeVisible();
  await s.signOut();
  await s.startDemo();
  await expect(page.getByTestId('checkout-form')).toBeVisible();
  check('K6', "A's CART_STALE confirmation and data after B starts a demo on the same page", await fields(), { name: 'Demo guest', phone: '0900 000 000', address: '1 Demo Street, District 1, Ho Chi Minh City', note: '', stale: 0, sandboxNotice: 1 });
  const storage = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
  check('K7', 'no idempotency key and none of A\'s contact data in storage', [posts.some((p) => storage.includes(p.key)), storage.includes('Alice Unique QA'), storage.includes('Private Lane')], [false, false, false]);
} catch (error) {
  log('ERROR', String(error).split('\n').slice(0, 3).join(' | '));
  process.exitCode = 1;
} finally {
  await browser.close();
}
log('RESULT', failed() === 0 && !process.exitCode ? 'PASS' : `FAIL (${failed()} checks)`);
if (failed() > 0) process.exitCode = 1;
