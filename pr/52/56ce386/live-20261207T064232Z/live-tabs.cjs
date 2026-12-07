const { createRequire } = require('node:module');
const { writeFileSync } = require('node:fs');
const repo = '/home/ubuntu/orca/workspaces/poke-life/pr13-realtime/package.json';
const { chromium } = createRequire(repo)('@playwright/test');

const [web, log] = process.argv.slice(2);
const base = `http://localhost:${web}`;
const note = (name, lines) => writeFileSync(`${log}/${name}.txt`, `${lines.join('\n')}\n`);

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const frames = [];
  page.on('websocket', (socket) => {
    socket.on('framereceived', (frame) => frames.push({ at: Date.now(), payload: String(frame.payload) }));
  });

  await page.goto(`${base}/`);
  await page.getByRole('button', { name: 'Try the demo' }).click();
  await page.getByRole('button', { name: 'Try the demo' }).waitFor({ state: 'hidden' });
  await page.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
  for (const slug of ['rice', 'salmon', 'edamame', 'shoyu'])
    await page.locator(`li[data-slug="${slug}"]`).locator('[data-action="add"]').click();
  await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await page.waitForURL('**/cart');
  await page.getByRole('link', { name: 'Checkout', exact: true }).click();
  await page.getByLabel('Cash on delivery').check();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL(/\/order-placed\/[0-9a-f-]{36}$/);
  const id = new URL(page.url()).pathname.split('/').pop();

  const adminToken = new Promise((resolve) => {
    const take = (response) => {
      const request = response.request();
      if (
        request.method() !== 'POST' ||
        new URL(response.url()).pathname !== '/api/v1/auth/refresh' ||
        request.headers()['x-poke-slot'] !== 'admin' ||
        !response.ok()
      )
        return;
      context.off('response', take);
      void response.json().then((body) => resolve(body.accessToken));
    };
    context.on('response', take);
  });
  const opened = context.waitForEvent('page');
  await page.getByRole('button', { name: 'Open admin view' }).click();
  const admin = await opened;
  const token = await adminToken;
  await admin.waitForURL('**/admin');
  await admin.getByTestId('current-user').filter({ hasText: 'Demo admin' }).waitFor();

  await page.getByRole('link', { name: 'See this order' }).click();
  await page.waitForURL(`**/orders/${id}`);
  const status = page.getByTestId('order').locator('[data-field="status"]');
  await status.filter({ hasText: 'Placed' }).waitFor();
  const deadline = Date.now() + 10_000;
  while (!frames.some((frame) => frame.payload.startsWith('40/rt,')) && Date.now() < deadline)
    await page.waitForTimeout(50);
  const joined = frames.some((frame) => frame.payload.startsWith('40/rt,'));

  await page.evaluate(() => {
    document.documentElement.dataset.sameDocument = 'yes';
  });
  const navigations = [];
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) navigations.push(frame.url());
  });
  const urlBefore = page.url();
  await page.screenshot({ path: `${log}/10-customer-before.png`, fullPage: true });
  note('10-customer-before', [
    `customer tab, before: ${new URL(page.url()).pathname}`,
    `status field: ${await status.textContent()}`,
    `Cancel order button visible: ${await page.getByRole('button', { name: 'Cancel order' }).isVisible()}`,
    `socket joined /rt: ${joined}`,
  ]);
  await admin.screenshot({ path: `${log}/11-admin-before.png`, fullPage: true });
  note('11-admin-before', [
    `admin tab, before: ${new URL(admin.url()).pathname}`,
    `current user: ${await admin.getByTestId('current-user').textContent()}`,
  ]);

  const started = Date.now();
  const moved = await admin.evaluate(
    async ({ id, token }) => {
      const response = await fetch(`/api/v1/admin/orders/${id}/transition`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ to: 'PREPARING' }),
      });
      const body = await response.json();
      return { status: response.status, orderStatus: body.status };
    },
    { id, token },
  );
  const answered = Date.now() - started;
  let shownAfter = null;
  while (Date.now() - started < 10_000) {
    if ((await status.textContent()) === 'Preparing') {
      shownAfter = Date.now() - started;
      break;
    }
    await page.waitForTimeout(20);
  }
  const event = frames.find((frame) => frame.payload.includes('"order.updated"') && frame.at >= started);

  await page.screenshot({ path: `${log}/12-customer-after.png`, fullPage: true });
  note('12-customer-after', [
    `customer tab, after: ${new URL(page.url()).pathname}`,
    `status field: ${await status.textContent()}`,
    `timeline: ${(await page.locator('[data-field="event-status"]').allTextContents()).join(' > ')}`,
    `Cancel order button count: ${await page.locator('[data-action="cancel"]').count()}`,
    `"Preparing" shown ${shownAfter} ms after the admin call started`,
    `order.updated frame received ${event ? event.at - started : 'never'} ms after it started`,
    `order.updated payload: ${event ? event.payload : 'none'}`,
    `same URL as before: ${page.url() === urlBefore}`,
    `navigations since before: ${navigations.length}`,
    `same document (marker kept): ${(await page.evaluate(() => document.documentElement.dataset.sameDocument)) === 'yes'}`,
  ]);
  await admin.screenshot({ path: `${log}/13-admin-after.png`, fullPage: true });
  note('13-admin-after', [
    `admin tab, after: ${new URL(admin.url()).pathname}`,
    `POST /api/v1/admin/orders/<id>/transition {to: PREPARING} answered ${moved.status} in ${answered} ms, order status ${moved.orderStatus}`,
  ]);
  console.log(JSON.stringify({ orderId: id, joined, transition: moved.status, answeredMs: answered, preparingShownMs: shownAfter, navigations: navigations.length, sameUrl: page.url() === urlBefore }));
  await browser.close();
})().catch((error) => {
  console.error(String(error && error.message ? error.message : error).split('\n')[0]);
  process.exit(1);
});
