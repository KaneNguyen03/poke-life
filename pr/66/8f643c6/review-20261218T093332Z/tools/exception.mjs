import { launch, newContext, outDir, stepLogger, setView, startDemo } from './lib.mjs';

const L = outDir('exception');
const step = stepLogger(L);
const browser = await launch();
const context = await newContext(browser, '2001:db8:66:60::1');
const page = await context.newPage();
const reserve = () =>
  page.evaluate(() => {
    const el = document.querySelector('main [class*="min-h-svh"]');
    const main = document.querySelector('main');
    return {
      reserveClass: el ? el.className : null,
      reserveHeight: el ? Math.round(el.getBoundingClientRect().height) : null,
      text: main.innerText.replace(/\s+/g, ' ').slice(0, 80),
      h1: [...document.querySelectorAll('h1')].map((h) => h.textContent),
      footerTop: Math.round(document.querySelector('footer').getBoundingClientRect().top),
      viewport: innerHeight,
    };
  });
const out = {};
try {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: width >= 1024 ? 900 : 844 });
    await page.goto('/orders/00000000-0000-4000-8000-000000000001');
    await page.locator('main form').waitFor();
    out[`signed-out-${width}`] = await reserve();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await setView(page, { width: 390, scheme: 'light', lang: 'en' });
  await startDemo(page);
  await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
  await page.goto('/checkout');
  await page.getByTestId('checkout-form').waitFor();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL('**/order-placed/*');
  const id = page.url().split('/').pop();
  let releaseRefresh;
  let refreshGate;
  let releaseOrder;
  let orderGate;
  await context.route('**/api/v1/auth/refresh', async (route) => {
    await refreshGate;
    await route.fallback();
  });
  await context.route(`**/api/v1/orders/${id}`, async (route) => {
    if (route.request().method() === 'GET') await orderGate;
    await route.fallback();
  });
  for (const width of [390, 1440]) {
    refreshGate = new Promise((r) => (releaseRefresh = r));
    orderGate = new Promise((r) => (releaseOrder = r));
    await page.setViewportSize({ width, height: width >= 1024 ? 900 : 844 });
    const nav = page.goto(`/orders/${id}`);
    await page.waitForTimeout(1200);
    out[`session-check-${width}`] = await reserve();
    releaseRefresh();
    await page.waitForTimeout(1200);
    out[`order-loading-${width}`] = await reserve();
    releaseOrder();
    await nav;
    await page.getByTestId('order').waitFor();
    out[`order-shown-${width}`] = await reserve();
  }
  await context.unrouteAll({ behavior: 'ignoreErrors' });
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: width >= 1024 ? 900 : 844 });
    await page.goto('/orders/00000000-0000-4000-8000-000000000001');
    await page.getByTestId('order-error').waitFor();
    out[`not-found-${width}`] = await reserve();
  }
  step('exception-reach', out);
} catch (e) {
  step('error', { message: String(e?.stack ?? e).slice(0, 1500), out });
} finally {
  await browser.close();
}
