import { launch, newContext, outDir, stepLogger, setView, startDemo, openAdminView, apiCall, capture } from './lib.mjs';

const L = outDir(process.env.OUT ?? 'largetext');
const step = stepLogger(L);
const browser = await launch();
const context = await newContext(browser, process.env.IP ?? '2001:db8:66:f0::1', { reducedMotion: 'reduce' });
const page = await context.newPage();
const WIDTHS = [320, 340, 360, 375, 390];
const SIZES = [100, 150, 175, 200];
const all = [];

const sweep = async (label, ready) => {
  const cells = [];
  for (const lang of ['en', 'vi']) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => (document.documentElement.style.fontSize = ''));
    const btn = page.locator(`header button[lang="${lang}"]`);
    if ((await btn.getAttribute('aria-pressed')) !== 'true') await btn.click();
    await page.waitForFunction((l) => document.documentElement.lang === l, lang);
    if (ready) await ready();
    for (const width of WIDTHS)
      for (const size of SIZES) {
        await page.setViewportSize({ width, height: 844 });
        await page.evaluate((s) => (document.documentElement.style.fontSize = `${s}%`), size);
        await page.waitForTimeout(60);
        const m = await page.evaluate(() => {
          const de = document.documentElement;
          const over = de.scrollWidth > de.clientWidth;
          let offenders = [];
          if (over)
            offenders = [...document.querySelectorAll('main *, header *')]
              .filter((e) => e.getBoundingClientRect().right > de.clientWidth + 0.5)
              .slice(0, 5)
              .map((e) => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 40)} "${e.textContent.trim().slice(0, 25)}" r=${Math.round(e.getBoundingClientRect().right)}`);
          return { scrollWidth: de.scrollWidth, clientWidth: de.clientWidth, over, offenders };
        });
        cells.push({ lang, width, size, ...m });
      }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => (document.documentElement.style.fontSize = ''));
  const failing = cells.filter((c) => c.over);
  all.push({ label, cells: cells.length, failing: failing.length });
  step(`sweep-${label}`, { cells: cells.length, failing: failing.length, failingCells: failing });
  await setView(page, { width: 390, scheme: 'light', lang: 'en' });
};

try {
  await page.goto('/');
  await setView(page, { width: 390, scheme: 'light', lang: 'en' });
  await page.getByRole('button', { name: 'Add to cart: Classic Salmon' }).click();
  await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
  for (const [path, label] of [['/checkout', 'checkout-signed-out'], ['/orders', 'orders-signed-out'], ['/orders/00000000-0000-4000-8000-000000000001', 'order-signed-out'], ['/login', 'login'], ['/register', 'register']]) {
    await page.goto(path);
    await page.locator('main form').first().waitFor();
    await sweep(label);
  }
  await page.goto('/');
  await startDemo(page);
  await page.goto('/checkout');
  await page.getByTestId('checkout-form').waitFor();
  await sweep('checkout');
  await page.getByLabel('Phone').fill('12');
  await page.getByLabel('Delivery address').fill('x'.repeat(301));
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.locator('[aria-invalid=true]').first().waitFor();
  await sweep('checkout-with-errors');
  await page.goto('/checkout');
  await page.getByTestId('checkout-form').waitFor();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL('**/order-placed/*');
  const id = page.url().split('/').pop();
  await page.getByTestId('order-placed').waitFor();
  await sweep('order-placed');
  const admin = await openAdminView(page, context);
  await page.bringToFront();
  await page.goto('/orders');
  await page.getByTestId('orders').waitFor();
  await sweep('orders');
  await page.goto(`/orders/${id}`);
  await page.getByTestId('order').waitFor();
  await sweep('order');
  await page.waitForTimeout(800);
  await apiCall(admin.adminPage, 'POST', `/api/v1/admin/orders/${id}/transition`, admin.accessToken, { to: 'PREPARING' });
  await page.locator('li[data-arrived]').waitFor();
  await sweep('order-after-update');
  await page.goto('/');
  await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
  await page.goto('/checkout');
  await page.getByTestId('checkout-form').waitFor();
  await page.getByLabel('Card (simulated)').check();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL('**/pay/*');
  await page.getByTestId('pay').waitFor();
  await sweep('pay');
  await page.getByRole('button', { name: 'Decline', exact: true }).click();
  await page.locator('[data-testid=pay][data-state=declined]').waitFor();
  await sweep('pay-declined');
  step('summary', { all, totalCells: all.reduce((a, b) => a + b.cells, 0), totalFailing: all.reduce((a, b) => a + b.failing, 0) });
} catch (e) {
  step('error', { message: String(e?.stack ?? e).slice(0, 1500), all });
  await capture(page, L, 'error').catch(() => {});
} finally {
  await browser.close();
}
