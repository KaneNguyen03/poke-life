import { adminSignIn, browser, CAPTURES, log, newPage, openCatalog, save, WEB } from './lib.mjs';

const admin = await newPage(1440, 900);
await adminSignIn(admin.page);
await openCatalog(admin.page);
const edamame = admin.page.locator('tr[data-ingredient="edamame"]');
log('edamame row at the start:', (await edamame.innerText()).replace(/\s+/g, ' '));
if ((await edamame.getByRole('button', { name: 'Mark available' }).count()) > 0) {
  await edamame.getByRole('button', { name: 'Mark available' }).click();
  await edamame.getByRole('button', { name: 'Mark unavailable' }).waitFor();
}
const { context, page } = await newPage(390, 844);
await page.goto(`${WEB}/`);
await page.getByRole('button', { name: 'Try the demo' }).click();
await page.getByRole('button', { name: 'Open admin view' }).waitFor();
await page.goto(`${WEB}/build`);
for (const name of ['Sushi rice', 'Tuna', 'Edamame', 'Ponzu'])
  await page.getByRole('button', { name: `Add ${name}`, exact: true }).click();
await page.getByRole('button', { name: 'Add to cart' }).first().click();
await edamame.getByRole('button', { name: 'Mark unavailable' }).click();
await edamame.getByRole('button', { name: 'Mark available' }).waitFor();
log('admin marked edamame unavailable');
await page.goto(`${WEB}/cart`);
await page.locator('[data-testid="cart-line"]').first().waitFor();
log('/cart:', (await page.locator('main').innerText()).replace(/\s+/g, ' '));
const checkout = page.getByRole('link', { name: 'Checkout' });
log('Checkout link:', await checkout.count(), await checkout.getAttribute('aria-disabled'), await checkout.getAttribute('href'));
await page.screenshot({ path: `${CAPTURES}/x-cart-holding-unavailable-390.png`, fullPage: true });
await checkout.click();
await page.waitForURL(/checkout/);
await page.waitForTimeout(800);
log('/checkout:', (await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 600));
const place = page.getByRole('button', { name: 'Place order' });
log('Place order button:', await place.count(), (await place.count()) ? await place.isDisabled() : '');
if ((await place.count()) && !(await place.isDisabled())) {
  await place.click();
  await page.waitForTimeout(1500);
  log('after Place order:', page.url().replace(WEB, ''), '|', (await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 400));
}
await page.screenshot({ path: `${CAPTURES}/x-checkout-holding-unavailable-390.png`, fullPage: true });
await edamame.getByRole('button', { name: 'Mark available' }).click();
await context.close();
save('<scratch>/out/live-08-cart-checkout-unavailable.txt');
await browser.close();
