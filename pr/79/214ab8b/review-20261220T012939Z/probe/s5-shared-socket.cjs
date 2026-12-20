const fs = require('node:fs');
const L = require('./lib.cjs');
const { expect, log } = L;
const F = 's5-shared-socket.txt';
const SAUCE_BOWL = ['rice', 'salmon', 'edamame', 'shoyu'];

async function placeCashOrder(page) {
  const header = page.getByRole('banner');
  await header.getByRole('link', { name: 'Build a bowl' }).click();
  for (const slug of SAUCE_BOWL) await page.locator(`li[data-slug="${slug}"]`).locator('[data-action="add"]').click();
  await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await page.waitForURL('**/cart');
  await page.getByRole('link', { name: 'Checkout', exact: true }).click();
  await page.getByLabel('Cash on delivery').check();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL(/\/(?:pay|order-placed)\/[0-9a-f-]{36}$/);
  return /([0-9a-f-]{36})$/.exec(page.url())[1];
}

async function main() {
  const browser = await L.chromium.launch();
  const results = {};
  const ctx = await L.newContext(browser, { viewport: { width: 640, height: 800 } });
  const page = await ctx.newPage();
  const sockets = [];
  page.on('websocket', (socket) => {
    if (new URL(socket.url()).pathname !== L.SOCKET_PATH) return;
    const record = { opened: Date.now(), closed: null, frames: [] };
    sockets.push(record);
    socket.on('framereceived', (f) => record.frames.push({ at: Date.now(), payload: String(f.payload) }));
    socket.on('close', () => { record.closed = Date.now(); });
  });
  await L.startDemo(page);
  const { adminPage, accessToken } = await L.openAdminView(ctx, page);
  await expect.poll(() => sockets.length).toBe(1);
  log(F, `customer socket opened on the menu by the drawer: ${sockets.length}`);

  const orderGets = [];
  page.on('request', (r) => {
    if (r.method() === 'GET' && /\/api\/v1\/orders\/[0-9a-f-]{36}$/.test(new URL(r.url()).pathname)) orderGets.push(Date.now());
  });
  const id = await placeCashOrder(page);
  const before = orderGets.length;
  await page.getByRole('link', { name: 'See this order' }).click();
  await page.waitForURL(`**/orders/${id}`);
  const order = page.getByTestId('order');
  await expect(order.locator('[data-field="status"]')).toHaveText('Placed');
  await L.sleep(1500);
  results.orderPage = { orderFetchesOnOpen: orderGets.length - before, socketsSoFar: sockets.length, openSockets: sockets.filter((s) => s.closed === null).length };
  const started = Date.now();
  const moved = await L.apiPost(adminPage, accessToken, `/api/v1/admin/orders/${id}/transition`, { to: 'PREPARING' });
  await expect(order.locator('[data-field="status"]')).toHaveText('Preparing', { timeout: 5_000 });
  results.orderPage.preparingShownMs = Date.now() - started;
  results.orderPage.transitionStatus = moved.status;
  results.orderPage.liveRegion = await page.locator('[aria-live="polite"]').allInnerTexts();
  results.orderPage.cancelGone = (await page.locator('[data-action="cancel"]').count()) === 0;
  log(F, `order page: ${JSON.stringify(results.orderPage)}`);
  await page.screenshot({ path: `${L.CAPTURES}/17-order-page-live-preparing.png` });

  await page.getByRole('button', { name: /^Chat with us/ }).click();
  await page.getByRole('dialog', { name: 'Support chat' }).getByLabel('Your message').fill('Where is my order?');
  await page.getByRole('dialog', { name: 'Support chat' }).getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('dialog', { name: 'Support chat' }).locator('li[data-state]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  const s2 = Date.now();
  await L.apiPost(adminPage, accessToken, `/api/v1/admin/orders/${id}/transition`, { to: 'OUT_FOR_DELIVERY' });
  await expect(order.locator('[data-field="status"]')).toHaveText('Out for delivery', { timeout: 5_000 });
  results.orderPage.afterChatOutForDeliveryMs = Date.now() - s2;
  log(F, `order page after a chat message on the same socket: Out for delivery after ${results.orderPage.afterChatOutForDeliveryMs} ms`);

  await adminPage.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Orders board' }).click();
  const placed = adminPage.locator('section[data-status="PLACED"]');
  await expect(placed).toBeVisible();
  await page.goto('/');
  const t = Date.now();
  const id2 = await placeCashOrder(page);
  const placedAt = Date.now();
  await expect(placed.locator(`li[data-order-id="${id2}"]`)).toBeVisible({ timeout: 5_000 });
  results.board = { arrivedAfterPlacedMs: Date.now() - placedAt, flowMs: placedAt - t };
  log(F, `orders board: the new order card after ${results.board.arrivedAfterPlacedMs} ms`);
  await adminPage.screenshot({ path: `${L.CAPTURES}/18-orders-board-live.png` });

  results.customerSockets = sockets.map((s) => ({ closed: s.closed !== null, frames: s.frames.length }));
  log(F, `customer sockets over the whole run: ${JSON.stringify(results.customerSockets)}`);
  fs.writeFileSync(`${L.LOGS}/s5-results.json`, JSON.stringify(results, null, 1));
  await browser.close();
}

main().catch((error) => {
  log(F, `FAILED ${error.stack}`);
  process.exit(1);
});
