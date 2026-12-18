import { launch, newContext, outDir, stepLogger, setView, startDemo, openAdminView, apiCall, capture } from './lib.mjs';

const L = outDir(process.env.OUT ?? 'probe-scheme');
const step = stepLogger(L);
const browser = await launch();
const context = await newContext(browser, process.env.IP ?? '2001:db8:66:b::1', { colorScheme: process.env.START ?? 'light' });
const page = await context.newPage();
try {
  await page.goto('/');
  await setView(page, { width: 390, scheme: process.env.START ?? 'light', lang: 'en' });
  await startDemo(page);
  await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
  await page.goto('/checkout');
  await page.getByTestId('checkout-form').waitFor();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL('**/order-placed/*');
  const id = page.url().split('/').pop();
  const { adminPage, accessToken } = await openAdminView(page, context);
  await page.bringToFront();
  await page.goto(`/orders/${id}`);
  await page.getByTestId('order').waitFor();
  await page.waitForTimeout(1500);
  await apiCall(adminPage, 'POST', `/api/v1/admin/orders/${id}/transition`, accessToken, { to: 'PREPARING' });
  await page.locator('li[data-arrived]').waitFor();
  await page.waitForTimeout(Number(process.env.SETTLE ?? '4000'));
  const read = () =>
    page.evaluate(() => {
      const li = document.querySelector('li[data-arrived]');
      const strong = li.querySelector('[data-field="event-status"]');
      const card = li.closest('section');
      return {
        strong: getComputedStyle(strong).color,
        by: getComputedStyle(li.querySelector('[data-field="event-by"]')).color,
        time: getComputedStyle(li.querySelector('time')).color,
        li: getComputedStyle(li).color,
        bg: getComputedStyle(li).backgroundColor,
        layer: `${getComputedStyle(li, '::before').backgroundColor}@${getComputedStyle(li, '::before').opacity}`,
        cardBg: getComputedStyle(card).backgroundColor,
        otherStrong: getComputedStyle(document.querySelector('li:not([data-arrived]) [data-field="event-status"]')).color,
      };
    });
  const before = await read();
  const to = (process.env.START ?? 'light') === 'light' ? 'dark' : 'light';
  await page.emulateMedia({ colorScheme: to });
  const t0 = Date.now();
  const samples = [];
  for (const ms of [50, 300, 1000, 2000, 3200]) {
    await page.waitForTimeout(Math.max(0, ms - (Date.now() - t0)));
    samples.push({ ms: Date.now() - t0, ...(await read()) });
    if (ms === 300) await capture(page, L, `switched-to-${to}-at-300ms-settle${process.env.SETTLE ?? '4000'}`);
  }
  step(`scheme-switch-${process.env.START ?? 'light'}-settle${process.env.SETTLE ?? '4000'}`, { settleMs: Number(process.env.SETTLE ?? '4000'), from: process.env.START ?? 'light', to, before, samples });
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: process.env.START ?? 'light' });
  await page.waitForTimeout(100);
  step(`reduced-motion-switch-back-${process.env.START ?? 'light'}-${process.env.SETTLE ?? '4000'}`, { after100ms: await read() });
} catch (e) {
  step('error', { message: String(e?.stack ?? e) });
} finally {
  await browser.close();
}
