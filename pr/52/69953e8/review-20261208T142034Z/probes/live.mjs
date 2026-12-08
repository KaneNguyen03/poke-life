import { chromium, newContext, cdpSockets, log } from './browser-lib.mjs';
import { connect, handshake, WEB, API } from './lib.mjs';

const SAUCE_BOWL = ['rice', 'salmon', 'edamame', 'shoyu'];
const browser = await chromium.launch();
const context = await newContext(browser);
const page = await context.newPage();
const sockets = await cdpSockets(page);
const step = (s, ...rest) => log(`${new Date().toISOString()} ${s}`, ...rest);

step('1. open the menu and start a demo');
await page.goto('/');
const started = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/demo/sandboxes');
await page.getByRole('button', { name: 'Try the demo' }).click();
step('   POST /api/v1/demo/sandboxes', (await started).status());

step('2. build a bowl, add it to the cart, check out with cash');
const header = page.getByRole('banner');
await header.getByRole('link', { name: 'Build a bowl' }).click();
for (const slug of SAUCE_BOWL) await page.locator(`li[data-slug="${slug}"]`).locator('[data-action="add"]').click();
await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
await page.waitForURL('**/cart');
await page.getByRole('link', { name: 'Checkout', exact: true }).click();
await page.getByLabel('Cash on delivery').check();
await page.getByRole('button', { name: 'Place order', exact: true }).click();
await page.waitForURL(/\/order-placed\/[0-9a-f-]{36}$/);
const id = /([0-9a-f-]{36})$/.exec(page.url())[1];
step('   order placed', id);

step('3. open /orders/:id and keep it open');
await page.getByRole('link', { name: 'See this order' }).click();
await page.waitForURL(`**/orders/${id}`);
const order = page.getByTestId('order');
await order.waitFor();
await page.waitForFunction(() => true);
await new Promise((r) => setTimeout(r, 1000));
step('   status shown:', await order.locator('[data-field="status"]').textContent(), '| /rt sockets:', sockets.rt().map((s) => ({ joined: s.received.some((f) => f.d.startsWith('40/rt,')), closed: s.closed })));

step('4. "Open admin view" (from the menu in a second customer tab; /orders/:id stays open in the first)');
const menu = await context.newPage();
await menu.goto('/');
await menu.getByRole('button', { name: 'Open admin view' }).waitFor();
const adminToken = new Promise((resolve) => {
  const take = (r) => {
    if (new URL(r.url()).pathname !== '/api/v1/auth/refresh' || r.request().headers()['x-poke-slot'] !== 'admin') return;
    context.off('response', take);
    void r.json().then((b) => resolve(b.accessToken));
  };
  context.on('response', take);
});
const opened = context.waitForEvent('page');
await menu.getByRole('button', { name: 'Open admin view' }).click();
const admin = await opened;
const token = await adminToken;
await admin.waitForURL('**/admin');
step('   admin tab at', new URL(admin.url()).pathname, '| current user:', (await admin.getByTestId('current-user').textContent())?.trim());

const url = page.url();
const navigations = [];
page.on('framenavigated', (f) => { if (f === page.mainFrame()) navigations.push(f.url()); });
await page.evaluate(() => { document.documentElement.dataset.sameDocument = 'yes'; });

step('5. in the admin tab, move the order to Preparing with the API call');
const t0 = Date.now();
const moved = await admin.evaluate(async ({ id, token }) => {
  const r = await fetch(`/api/v1/admin/orders/${id}/transition`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ to: 'PREPARING' }) });
  return r.status;
}, { id, token });
step('   POST /api/v1/admin/orders/:id/transition', moved);
await order.locator('[data-field="status"]').filter({ hasText: 'Preparing' }).waitFor({ timeout: 2000 });
const shownAfter = Date.now() - t0;
step(`   customer tab shows "${await order.locator('[data-field="status"]').textContent()}" ${shownAfter} ms after the admin call`);
step('   navigations:', navigations, '| same URL:', page.url() === url, '| same document:', await page.evaluate(() => document.documentElement.dataset.sameDocument));
step('   Cancel buttons left:', await page.locator('[data-action="cancel"]').count(), '| timeline:', await order.locator('[data-field="event-status"]').allTextContents());
const frame = sockets.rt().flatMap((s) => s.received).find((f) => f.d.includes(id));
step('   frame received on /rt:', frame?.d);

step('6. a /rt connection without a token is refused (Node socket.io-client)');
for (const [name, base] of [['API directly', API], ['through the web proxy', WEB]]) {
  const s = connect(undefined, { url: base });
  step(`   ${name}:`, await handshake(s));
  s.disconnect();
}
step(`PASS: ${moved === 200 && shownAfter <= 2000 && navigations.length === 0 ? 'yes' : 'NO'}`);
await browser.close();
process.exit(0);
