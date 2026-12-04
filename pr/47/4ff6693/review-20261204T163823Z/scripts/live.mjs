import { api, check, chromium, expect, failed, idOf, log, orderRows, SAUCE_BOWL, shop, tokens, userIdOf, WEB } from './lib.mjs';

const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
const held = tokens(context);
const page = await context.newPage();
const s = shop(page);
const simulated = [];
const visited = [];
page.on('request', (r) => {
  if (r.url().includes('/simulate')) simulated.push(new URL(r.url()).pathname);
});
page.on('framenavigated', (f) => {
  if (f === page.mainFrame()) visited.push(new URL(f.url()).pathname);
});

try {
  await page.goto('/');
  check('L03', 'Try the demo answers', await s.startDemo(), 201);

  const summary = await s.buildBowl(['rice', 'salmon', 'edamame']);
  await expect(summary.locator('[data-field="violations"]')).toBeVisible();
  check('L04', 'plan bowl (rice + salmon + edamame): violations, kcal shown, Add to cart disabled', [await summary.locator('[data-field="violations"]').textContent(), await summary.locator('[data-field="kcal"]').count(), await page.getByRole('button', { name: 'Add to cart', exact: true }).isDisabled()], ['Pick 1 sauce', 0, true]);
  await page.locator('li[data-slug="shoyu"]').locator('[data-action="add"]').click();
  await expect(summary.locator('[data-field="kcal"]')).toHaveText('525 kcal');
  check('L05', 'sauce bowl kcal / price', [await summary.locator('[data-field="kcal"]').textContent(), await summary.locator('[data-field="price"]').textContent()], ['525 kcal', '100,000 ₫']);

  await s.addToCart();
  await s.toCheckout();
  await expect(page.getByTestId('checkout-total')).toHaveText('115,000 ₫');
  check('L06', 'prefill name/phone/address', [await page.getByLabel('Name').inputValue(), await page.getByLabel('Phone').inputValue(), await page.getByLabel('Delivery address').inputValue()], ['Demo guest', '0900 000 000', '1 Demo Street, District 1, Ho Chi Minh City']);
  check('L06', 'sandbox notice shown', await page.getByTestId('sandbox-notice').isVisible(), true);
  const dd = await page.locator('aside dd').allTextContents();
  check('L06', 'summary subtotal/fee/total/kcal', dd, ['100,000 ₫', '15,000 ₫', '115,000 ₫', '525 kcal']);

  await s.choose('card');
  await s.placeButton().click();
  await page.waitForURL(/\/pay\//);
  const cardId = idOf(page);
  await expect(page.getByTestId('pay-amount')).toHaveText('115,000 ₫');
  check('L07', 'card order goes to /pay/<id> with amount', [new URL(page.url()).pathname === `/pay/${cardId}`, await page.getByTestId('pay-amount').textContent()], [true, '115,000 ₫']);
  check('L07', 'cart kept while card order is unpaid', await s.cartCount(), '1');
  await page.getByRole('button', { name: 'Pay', exact: true }).click();
  await page.waitForURL('**/order-placed/*');
  await expect(page.getByTestId('order-placed')).toHaveAttribute('data-status', 'PLACED');
  check('L08', 'after Pay: confirmation of the same order, PLACED, total', [idOf(page) === cardId, await page.getByTestId('order-placed').getAttribute('data-status'), await page.locator('[data-field="total"]').textContent()], [true, 'PLACED', '115,000 ₫']);
  check('L08', 'cart emptied by writing an empty cart', [await s.cartCount(), await s.storedCart()], ['0', '{"state":{"lines":[]},"version":1}']);

  const opened = context.waitForEvent('page');
  await page.getByRole('button', { name: 'Open admin view' }).click();
  const adminPage = await opened;
  await adminPage.waitForURL('**/admin');
  await expect(adminPage.getByTestId('current-user')).toContainText('Demo admin');
  await expect.poll(() => held.admin !== null).toBe(true);
  check('L09', 'admin tab shows the sandbox admin', (await adminPage.getByTestId('current-user').textContent()).includes('Demo admin'), true);
  const listed = async (id) => {
    const list = await api('/admin/orders?status=PLACED', { token: held.admin });
    const order = Array.isArray(list.body) ? list.body.find((o) => o.id === id) : undefined;
    return { http: list.status, found: order ? { status: order.status, paymentMethod: order.paymentMethod, paymentStatus: order.paymentStatus, totalKcal: order.totalKcal, totalVnd: order.totalVnd } : null };
  };
  check('L10', 'admin list holds the card order', await listed(cardId), { http: 200, found: { status: 'PLACED', paymentMethod: 'SIMULATED_CARD', paymentStatus: 'SUCCEEDED', totalKcal: 525, totalVnd: 115000 } });

  visited.length = 0;
  simulated.length = 0;
  await page.bringToFront();
  await s.buildBowl(SAUCE_BOWL);
  await s.addToCart();
  await s.toCheckout();
  await s.choose('cash');
  await s.placeButton().click();
  await page.waitForURL('**/order-placed/*');
  const cashId = idOf(page);
  await expect(page.getByTestId('order-placed')).toHaveAttribute('data-status', 'PLACED');
  check('L11', 'cash: confirmation PLACED, total, kcal, payment', [await page.getByTestId('order-placed').getAttribute('data-status'), await page.locator('[data-field="total"]').textContent(), await page.locator('[data-field="kcal"]').textContent(), await page.locator('[data-field="payment"]').textContent()], ['PLACED', '115,000 ₫', '525 kcal', 'Cash on delivery']);
  check('L11', 'cash: no /pay/ step and no simulate call', [visited.filter((p) => p.startsWith('/pay/')), simulated], [[], []]);
  check('L12', 'admin list holds the cash order', await listed(cashId), { http: 200, found: { status: 'PLACED', paymentMethod: 'CASH_ON_DELIVERY', paymentStatus: 'PENDING', totalKcal: 525, totalVnd: 115000 } });

  const userId = await userIdOf(held.customer);
  const rows = orderRows(`o.user_id = '${userId}'`).map(({ id, status, method, payment, totalVnd, totalKcal }) => ({ which: id === cardId ? 'card' : id === cashId ? 'cash' : id, status, method, payment, totalVnd, totalKcal }));
  check('L13', 'orders table for this customer', rows, [
    { which: 'card', status: 'PLACED', method: 'SIMULATED_CARD', payment: 'SUCCEEDED', totalVnd: 115000, totalKcal: 525 },
    { which: 'cash', status: 'PLACED', method: 'CASH_ON_DELIVERY', payment: 'PENDING', totalVnd: 115000, totalKcal: 525 },
  ]);
  await page.screenshot({ path: '<scratch>/logs/live/L11-cash-confirmation.png' });
} catch (error) {
  log('ERROR', String(error).split('\n')[0]);
  process.exitCode = 1;
} finally {
  await browser.close();
}
log('RESULT', failed() === 0 && !process.exitCode ? 'PASS' : `FAIL (${failed()} checks)`);
if (failed() > 0) process.exitCode = 1;
