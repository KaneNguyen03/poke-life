import { launch, newContext, outDir, stepLogger, setView, startDemo, openAdminView, apiCall, capture } from './lib.mjs';

const L = outDir(process.env.OUT ?? 'repro-two-updates');
const step = stepLogger(L);
const GAP = Number(process.env.GAP ?? '800');
const browser = await launch();
const context = await newContext(browser, process.env.IP ?? '2001:db8:66:30::1');
const page = await context.newPage();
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
const move = (to) => apiCall(admin.adminPage, 'POST', `/api/v1/admin/orders/${id}/transition`, admin.accessToken, { to });
await move('PREPARING');
await page.locator('li[data-arrived][data-status=PREPARING]').waitFor();
await page.waitForTimeout(GAP);
await move('OUT_FOR_DELIVERY');
await page.locator('li[data-arrived][data-status=OUT_FOR_DELIVERY]').waitFor();
const t0 = Date.now();
const samples = [];
for (const ms of (process.env.SAMPLES ?? '50,600,1200,1800,2400,3000,3600').split(',').map(Number)) {
  await page.waitForTimeout(Math.max(0, ms - (Date.now() - t0)));
  samples.push({
    msAfterSecondUpdate: ms,
    rows: await page.locator('[data-testid=timeline] li').evaluateAll((lis) => lis.map((li) => { const layer = getComputedStyle(li, '::before'); return `${li.dataset.status}${li.hasAttribute('data-arrived') ? '*' : ''}:${getComputedStyle(li).backgroundColor}${layer.content === 'none' ? '' : ` layer ${layer.backgroundColor} @ ${layer.opacity}`}`; }).join(' | ')),
  });
  if (ms === 600) await capture(page, L, `two-rows-on-highlight-gap${GAP}`);
}
step(`two-updates-gap-${GAP}`, { gapMs: GAP, samples });
await browser.close();
