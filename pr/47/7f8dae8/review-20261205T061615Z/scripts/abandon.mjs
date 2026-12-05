import { chromium, customerId, expect, log, orderRows, SAUCE_BOWL, shop, tokens, WEB } from './lib.mjs';

const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
const held = tokens(context);
const page = await context.newPage();
const s = shop(page);
try {
  await page.goto('/');
  await s.startDemo();
  const aId = await customerId(held);
  await s.buildBowl(SAUCE_BOWL);
  await s.addToCart();
  await s.toCheckout();
  await s.choose('cash');
  let release;
  const gate = new Promise((r) => {
    release = r;
  });
  await page.route('**/api/v1/orders', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    await gate;
    await route.continue();
  }, { times: 1 });
  await s.placeButton().click();
  await s.signOut();
  held.customer = null;
  await s.startDemo();
  const bId = await customerId(held);
  await expect(page.getByTestId('checkout-form')).toBeVisible();
  log('AB', 'B on /checkout before A\'s answer: url', new URL(page.url()).pathname, '| cart', await s.cartCount());
  release();
  await page.waitForTimeout(3000);
  const shown = page.locator('[data-testid="order-error"], [data-testid="order-placed"], [data-testid="checkout-form"]').first();
  log('AB', "after A's order came back while B is signed in:", { url: new URL(page.url()).pathname.replace(/[0-9a-f-]{36}/, '<A order id>'), shown: `${await shown.getAttribute('data-testid')}: ${(await shown.textContent()).trim().slice(0, 60)}`, cart: await s.cartCount(), aOrders: orderRows(`o.user_id = '${aId}'`).length, bOrders: orderRows(`o.user_id = '${bId}'`).length });
} catch (error) {
  log('ERROR', String(error).split('\n').slice(0, 3).join(' | '));
  process.exitCode = 1;
} finally {
  await browser.close();
}
