import { adminCatalog, API, apiToken, browser, CAPTURES, log, newPage, save, WEB } from './lib.mjs';

log('## Refusals on the pages that read ApiError, after the api-error.ts change');
log('### /login with a wrong password (INVALID_CREDENTIALS)');
{
  const { page, context } = await newPage(390, 844);
  const answers = [];
  page.on('response', async (r) => {
    if (r.url().includes('/auth/login')) answers.push(`${r.status()} ${(await r.json().catch(() => ({}))).code}`);
  });
  await page.goto(`${WEB}/login`);
  await page.locator('main input[type="email"]').fill('customer@dev.poke');
  await page.locator('main input[type="password"]').fill('not-the-password');
  await page.locator('main form button[type="submit"]').click();
  await page.locator('main [role="alert"]').first().waitFor();
  log('API:', answers, '| page alert:', await page.locator('main [role="alert"]').allInnerTexts(), '| still on', new URL(page.url()).pathname);
  await context.close();
}

log('### /checkout after the price changed (CART_STALE, read through ApiError.totals)');
const token = await apiToken();
const miso = (await adminCatalog(token)).products.find((p) => p.slug === 'miso-soup');
const { page, context } = await newPage(390, 844);
await page.goto(`${WEB}/`);
await page.getByRole('button', { name: 'Try the demo' }).click();
await page.getByRole('button', { name: 'Open admin view' }).waitFor();
await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
await page.goto(`${WEB}/checkout`);
await page.getByRole('button', { name: 'Place order' }).waitFor();
log('miso price before:', miso.priceVnd);
const patched = await fetch(`${API}/admin/products/${miso.id}`, {
  method: 'PATCH',
  headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
  body: JSON.stringify({ priceVnd: miso.priceVnd + 5000 }),
});
log('admin raises the price by 5,000 ₫:', patched.status);
const answers = [];
page.on('response', async (r) => {
  if (r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/orders') answers.push(`${r.status()} ${(await r.json().catch(() => ({}))).code ?? 'placed'}`);
});
await page.getByRole('button', { name: 'Place order' }).click();
await page.getByRole('button', { name: 'Confirm and place order' }).waitFor({ timeout: 15000 });
log('API:', answers, '| page:', (await page.locator('main').innerText()).replace(/\s+/g, ' ').match(/[^.]*(changed|new total)[^.]*\./gi)?.slice(0, 2));
await page.screenshot({ path: `${CAPTURES}/apierr-cart-stale-390.png`, fullPage: true });
await page.getByRole('button', { name: 'Confirm and place order' }).click();
await page.waitForURL(/order-placed|orders/, { timeout: 15000 });
log('after confirming:', answers, '| at', new URL(page.url()).pathname.replace(/[0-9a-f-]{36}/, ':id'));
await fetch(`${API}/admin/products/${miso.id}`, {
  method: 'PATCH',
  headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
  body: JSON.stringify({ priceVnd: miso.priceVnd }),
});
await context.close();
save('<scratch>/out/apierr-live.txt');
await browser.close();
