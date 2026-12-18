import { launch, newContext, outDir, stepLogger, setView, startDemo, openAdminView, apiCall } from './lib.mjs';

const L = outDir('sr');
const step = stepLogger(L);
const browser = await launch();
const context = await newContext(browser, '2001:db8:66:80::1');
const page = await context.newPage();
try {
  await page.goto('/');
  await setView(page, { width: 390, scheme: 'light', lang: 'en' });
  await startDemo(page);
  await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
  await page.goto('/checkout');
  await page.getByTestId('checkout-form').waitFor();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL('**/order-placed/*');
  const id = page.url().split('/').pop();
  const admin = await openAdminView(page, context);
  await page.bringToFront();
  await page.goto(`/orders/${id}`);
  await page.getByTestId('order').waitFor();
  await page.waitForTimeout(1500);
  const before = await page.getByTestId('order').ariaSnapshot();
  await page.evaluate(() => {
    window.__mut = [];
    new MutationObserver((ms) => {
      for (const m of ms) {
        const el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        const live = el?.closest('[aria-live], [role=status], [role=alert], [role=log]');
        if (live) window.__mut.push(`${live.tagName}:${live.getAttribute('role') ?? live.getAttribute('aria-live')}`);
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
  });
  await apiCall(admin.adminPage, 'POST', `/api/v1/admin/orders/${id}/transition`, admin.accessToken, { to: 'PREPARING' });
  await page.locator('li[data-arrived]').waitFor();
  await page.waitForTimeout(100);
  const during = await page.getByTestId('order').ariaSnapshot();
  const layer = await page.locator('li[data-arrived]').evaluate((li) => {
    const b = getComputedStyle(li, '::before');
    return { content: b.content, position: b.position, zIndex: b.zIndex, rowIsolation: getComputedStyle(li).isolation, text: li.innerText.replace(/\s+/g, ' ') };
  });
  await page.waitForTimeout(3500);
  const after = await page.getByTestId('order').ariaSnapshot();
  step('screen-reader', {
    duringEqualsAfter: during === after,
    layer,
    mutationsInsideLiveRegions: await page.evaluate(() => window.__mut),
    liveRegions: await page.evaluate(() => [...document.querySelectorAll('[aria-live], [role=status], [role=alert], [role=log]')].map((e) => `${e.tagName} ${e.getAttribute('role') ?? ''} ${e.getAttribute('aria-live') ?? ''}`)),
    before,
    during,
  });
} catch (e) {
  step('error', { message: String(e?.stack ?? e).slice(0, 1500) });
} finally {
  await browser.close();
}
