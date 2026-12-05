import { api, chromium, customerId, DEV_PASSWORD, expect, log, orderPosts, orderRows, psql, SAUCE_BOWL, shop, shortKeys, tokens, WEB } from './lib.mjs';

const which = process.argv[2];
const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
const held = tokens(context);
const page = await context.newPage();
const s = shop(page);
const posts = orderPosts(page);
try {
  await page.goto('/');
  if (which === 'Q10') {
    await s.buildBowl(SAUCE_BOWL);
    await s.addToCart();
    await s.toCheckout();
    await s.signIn('customer@dev.poke', DEV_PASSWORD);
    await expect(page.getByTestId('checkout-form')).toBeVisible();
    await page.getByLabel('Name').fill('Alice Unique QA');
    await page.getByLabel('Phone').fill('0912 345 678');
    await page.getByLabel('Delivery address').fill('9 Private Lane, District 3');
    await s.choose('cash');
    await page.route('**/api/v1/orders', (route) => (route.request().method() === 'POST' ? route.fulfill({ status: 409, contentType: 'application/problem+json', body: JSON.stringify({ type: 'urn:poke-life:problem:cart-stale', title: 'Prices changed', status: 409, code: 'CART_STALE', detail: 'x', totals: { subtotalVnd: 100000, deliveryFeeVnd: 15000, totalVnd: 115000, totalKcal: 525 }, traceId: 't' }) }) : route.fallback()), { times: 1 });
    await s.placeButton().click();
    await expect(page.getByTestId('cart-stale')).toBeVisible();
    await s.signOut();
    await s.startDemo();
    await expect(page.getByTestId('checkout-form')).toBeVisible();
    const staleShownToB = await page.getByTestId('cart-stale').count();
    log('Q10', 'B (new sandbox) sees a stale confirmation:', staleShownToB, '| B form name:', await page.getByLabel('Name').inputValue());
    if (staleShownToB > 0) {
      await page.getByRole('button', { name: 'Confirm and place order' }).click();
      await page.waitForURL(/\/(order-placed|pay)\//);
      const bId = await customerId(held);
      log('Q10', "B's order contact name and address in the DB:", psql(`select contact_name || ' / ' || address from orders where user_id = '${bId}'`));
    }
  }
  if (which === 'Q07') {
    check0: {
      await s.startDemo();
      const userId = await customerId(held);
      await s.buildBowl(SAUCE_BOWL);
      await s.addToCart();
      const other = await context.newPage();
      await other.goto('/');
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
      await other.locator('[data-slug="miso-soup"] [data-action="add-to-cart"]').click();
      await page.waitForTimeout(800);
      const enabled = await s.placeButton().isEnabled();
      log('Q07', 'Place order enabled while the first request is in flight, after the other tab changed the cart:', enabled);
      if (enabled) {
        await s.choose('cash');
        await s.placeButton().click();
        await page.waitForTimeout(1500);
      }
      release();
      await page.waitForTimeout(3000);
      log('Q07', 'keys sent:', shortKeys(posts.map((p) => p.key)), '| orders in the DB:', orderRows(`o.user_id = '${userId}'`).length);
      break check0;
    }
  }
} catch (error) {
  log('ERROR', String(error).split('\n').slice(0, 3).join(' | '));
  process.exitCode = 1;
} finally {
  await browser.close();
}
