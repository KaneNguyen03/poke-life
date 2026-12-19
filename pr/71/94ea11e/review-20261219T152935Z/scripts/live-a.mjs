import {
  active,
  adminSignIn,
  browser,
  CAPTURES,
  log,
  newPage,
  openCatalog,
  recordWrites,
  save,
  WEB,
} from './lib.mjs';

const writes = [];

log('## A0. A signed-out customer builds rice + salmon + edamame + shoyu and adds it to the cart, before the admin acts');
const customer = await newPage(1440, 900);
await customer.page.goto(`${WEB}/build`);
for (const name of ['Sushi rice', 'Salmon', 'Edamame', 'Shoyu'])
  await customer.page.getByRole('button', { name: `Add ${name}`, exact: true }).click();
await customer.page.getByRole('button', { name: 'Add to cart' }).first().click();
await customer.page.goto(`${WEB}/cart`);
const lineBefore = await customer.page.locator('[data-testid="cart-line"]').first().innerText();
log('cart line before:', lineBefore.replace(/\s+/g, ' '));

log('## A1. admin@dev.poke at /admin/login marks edamame unavailable');
const admin = await newPage(1440, 900);
recordWrites(admin.page, writes);
await adminSignIn(admin.page);
await openCatalog(admin.page);
await admin.page.screenshot({ path: `${CAPTURES}/a1-catalog-1440-en-real-admin.png`, fullPage: true });
const edamame = admin.page.locator('tr[data-ingredient="edamame"]');
await edamame.getByRole('button', { name: 'Mark unavailable' }).focus();
await admin.page.keyboard.press('Enter');
await edamame.getByRole('button', { name: 'Mark available' }).waitFor();
await admin.page.waitForTimeout(300);
log('request:', writes.at(-1));
log('edamame row:', (await edamame.innerText()).replace(/\s+/g, ' '));
log('focus after the toggle:', await active(admin.page));

log('## A2. /build after a reload');
await customer.page.goto(`${WEB}/build`);
await customer.page.reload();
const card = customer.page.locator('li[data-slug="edamame"]');
log('edamame cards on /build:', await card.count());
if ((await card.count()) > 0) {
  log('data-available:', await card.getAttribute('data-available'));
  log('card text:', (await card.innerText()).replace(/\s+/g, ' '));
  log('Add button disabled:', await card.getByRole('button', { name: 'Add Edamame' }).isDisabled());
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({ path: `${CAPTURES}/a2-build-edamame-unavailable.png` });
}

log('## A3. /cart that already holds edamame');
await customer.page.goto(`${WEB}/cart`);
await customer.page.locator('[data-testid="cart-line"]').first().waitFor();
log('cart line after:', (await customer.page.locator('[data-testid="cart-line"]').first().innerText()).replace(/\s+/g, ' '));
log('cart main text:', (await customer.page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 400));
await customer.page.screenshot({ path: `${CAPTURES}/a3-cart-holding-edamame.png`, fullPage: true });

log('## A4. A demo starts, "Open admin view", and its tab opens the catalog');
const demo = await newPage(390, 844);
await demo.page.goto(`${WEB}/`);
await demo.page.getByRole('button', { name: 'Try the demo' }).click();
const [adminTab] = await Promise.all([
  demo.context.waitForEvent('page'),
  demo.page.getByRole('button', { name: 'Open admin view' }).click(),
]);
await adminTab.waitForLoadState();
await adminTab.waitForURL(/\/admin/);
await adminTab.getByRole('link', { name: 'Catalog' }).click();
await adminTab.locator('tr[data-ingredient]').first().waitFor();
const main = adminTab.locator('main');
const banner = main.locator('p', { hasText: 'This demo admin' });
log('banner:', await banner.innerText(), '| role:', await banner.getAttribute('role'));
log('in main: buttons', await main.locator('button').count(), '| forms', await main.locator('form').count(), '| dialogs', await adminTab.locator('dialog').count());
log('ingredient rows', await main.locator('tr[data-ingredient]').count(), '| menu items', await main.locator('li[data-product]').count());
log('edamame row for the demo admin:', (await main.locator('tr[data-ingredient="edamame"]').innerText()).replace(/\s+/g, ' '));
log('nav current:', await adminTab.locator('nav[aria-label="Admin"] a[aria-current="page"]').allInnerTexts());
await adminTab.screenshot({ path: `${CAPTURES}/a4-catalog-390-en-demo-admin.png`, fullPage: true });
await adminTab.setViewportSize({ width: 1440, height: 900 });
await adminTab.screenshot({ path: `${CAPTURES}/a4-catalog-1440-en-demo-admin.png`, fullPage: true });

save('<scratch>/out/live-03-plan-scenario.txt');
await browser.close();
