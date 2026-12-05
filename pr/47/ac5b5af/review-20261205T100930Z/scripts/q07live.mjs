import { chromium, customerId, log, orderPosts, psql, SAUCE_BOWL, shop, shortKeys, tokens, WEB } from './lib.mjs';

const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
const held = tokens(context);
const page = await context.newPage();
const s = shop(page);
const posts = orderPosts(page);
try {
  await page.goto('/');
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
  log('Q07live', 'Place order enabled while the first request is in flight, after the other tab changed the cart:', enabled);
  if (enabled) {
    await s.choose('cash');
    await s.placeButton().click();
    await page.waitForTimeout(1500);
  }
  release();
  await page.waitForTimeout(3000);
  log('Q07live', 'keys sent:', shortKeys(posts.map((p) => p.key)), '| orders in the DB:', psql(`select count(*) from orders where user_id = '${userId}'`));
} catch (error) {
  log('ERROR', String(error).split('\n').slice(0, 3).join(' | '));
  process.exitCode = 1;
} finally {
  await browser.close();
}
