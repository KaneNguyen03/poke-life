import { launch, newContext, outDir, stepLogger, setView, startDemo, openAdminView, apiCall, capture } from './lib.mjs';
import { PROBE } from './probe.mjs';

const L = outDir('a11y2-rerun');
const step = stepLogger(L);
const browser = await launch();
const context = await newContext(browser, '2001:db8:66:71::1');
await context.addInitScript(PROBE);
const page = await context.newPage();
const P = (fn, arg) => page.evaluate(fn, arg);
const focusWalk = async (max = 60) => {
  await page.evaluate(() => {
    document.activeElement?.blur();
    window.scrollTo(0, 0);
  });
  const seen = [];
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press('Tab');
    const f = await P(() => {
      const e = document.activeElement;
      if (!e || e === document.body) return null;
      const cs = getComputedStyle(e);
      return { name: (e.getAttribute('aria-label') || e.textContent || e.name || '').trim().slice(0, 30), outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} offset ${cs.outlineOffset}`, inMain: !!e.closest('main'), key: e.outerHTML.slice(0, 80) };
    });
    if (!f) break;
    if (seen.length && seen[0].key === f.key) break;
    seen.push(f);
  }
  return seen;
};
const check = async (label) => {
  await setView(page, { width: 390, scheme: 'light', lang: 'en' });
  const out = { label, small: (await P(() => window.__probe.small())).filter((x) => x.name !== 'Skip to content') };
  for (const scheme of ['dark', 'light']) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.waitForTimeout(300);
    const walk = await focusWalk();
    out[`focus-${scheme}`] = { stops: walk.length, inMain: walk.filter((w) => w.inMain).length, withoutRing: walk.filter((w) => !w.outline.startsWith('solid 3px')), outlines: [...new Set(walk.map((w) => w.outline))] };
  }
  await page.emulateMedia({ colorScheme: 'light' });
  step(label, out);
};
try {
  await page.goto('/');
  await setView(page, { width: 390, scheme: 'light', lang: 'en' });
  await startDemo(page);
  await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
  await page.goto('/checkout');
  await page.getByTestId('checkout-form').waitFor();
  await check('checkout');
  await page.getByLabel('Phone').fill('12');
  await page.getByLabel('Delivery address').fill('x'.repeat(301));
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.locator('[aria-invalid=true]').first().waitFor();
  await check('checkout-with-errors');
  await page.goto('/checkout');
  await page.getByTestId('checkout-form').waitFor();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL('**/order-placed/*');
  const id = page.url().split('/').pop();
  const admin = await openAdminView(page, context);
  await page.bringToFront();
  await page.goto(`/orders/${id}`);
  await page.getByTestId('order').waitFor();
  await page.waitForTimeout(1000);
  await browser.close(); process.exit(0);
  await check('order-cancellable');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await apiCall(admin.adminPage, 'POST', `/api/v1/admin/orders/${id}/transition`, admin.accessToken, { to: 'PREPARING' });
  await page.locator('li[data-arrived]').waitFor();
  await check('order-after-update');
} catch (e) {
  step('error', { message: String(e?.stack ?? e).slice(0, 1500) });
  await capture(page, L, 'error').catch(() => {});
} finally {
  await browser.close();
}
