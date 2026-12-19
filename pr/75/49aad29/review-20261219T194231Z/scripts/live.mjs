import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const require = createRequire('<scratch>/clone/package.json');
const { chromium } = require('@playwright/test');
const WEB = process.env.WEB;
const OUT = process.env.OUT;
const log = (...a) => console.log(new Date().toISOString(), ...a);

async function demo(browser, name) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, extraHTTPHeaders: { 'cf-connecting-ip': name === 'A' ? '198.51.100.61' : '198.51.100.62' } });
  const page = await context.newPage();
  await page.goto(`${WEB}/`);
  const started = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/demo/sandboxes');
  await page.getByRole('button', { name: 'Try the demo' }).click();
  const sb = await (await started).json();
  const token = new Promise((resolve) => {
    const take = (r) => {
      if (new URL(r.url()).pathname !== '/api/v1/auth/refresh' || r.request().headers()['x-poke-slot'] !== 'admin') return;
      context.off('response', take);
      void r.json().then((b) => resolve(b.accessToken));
    };
    context.on('response', take);
  });
  const opened = context.waitForEvent('page');
  await page.getByRole('button', { name: 'Open admin view' }).click();
  const admin = await opened;
  const adminToken = await token;
  await admin.waitForURL('**/admin');
  log(name, 'sandbox', sb.sandbox.id);
  return { context, page, admin, sandbox: sb.sandbox.id, customerToken: sb.accessToken, adminToken };
}

async function readDashboard(admin, name, label, nav = true) {
  if (nav) await admin.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Statistics' }).click();
  await admin.getByRole('heading', { name: 'Revenue per day' }).waitFor({ timeout: 15000 }).catch(() => {});
  const url = admin.url();
  const empty = await admin.getByText('No orders between these dates.').count();
  let today = null, delivered = null, total = null;
  if (!empty) {
    const rows = admin.getByRole('table', { name: 'Revenue per day' }).getByRole('row');
    const last = rows.last();
    today = (await last.innerText()).replace(/\s+/g, ' ').trim();
    delivered = (await admin.locator('li', { hasText: /^Delivered/ }).innerText()).replace(/\s+/g, ' ').trim();
    total = (await admin.locator('dt', { hasText: /^Revenue$/ }).locator('+ dd').innerText()).trim();
  }
  await admin.screenshot({ path: `${OUT}/${name}-${label}.png`, fullPage: true });
  const row = { name, label, url: url.replace(WEB, ''), empty: Boolean(empty), today, delivered, total };
  log(JSON.stringify(row));
  return row;
}

const browser = await chromium.launch();
const results = [];
try {
  const A = await demo(browser, 'A');
  const B = await demo(browser, 'B');
  results.push(await readDashboard(A.admin, 'A', 'before'));
  results.push(await readDashboard(B.admin, 'B', 'before'));

  const p = A.page;
  await p.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
  for (const slug of ['rice', 'salmon', 'shoyu'])
    await p.locator(`li[data-slug="${slug}"]`).locator('[data-action="add"]').click();
  await p.getByRole('button', { name: 'One more portion of Salmon' }).click();
  await p.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await p.waitForURL('**/cart');
  await p.getByRole('link', { name: 'Checkout', exact: true }).click();
  await p.getByLabel('Cash on delivery').check();
  const placed = p.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/orders');
  await p.getByRole('button', { name: 'Place order', exact: true }).click();
  const order = await (await placed).json();
  log('placed order', order.number, order.status, 'total', order.totalVnd);
  await p.waitForURL(/order-placed|orders\//);

  const a = A.admin;
  await a.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Orders board' }).click();
  const card = a.locator(`[data-order-id="${order.id}"]`);
  await card.waitFor({ timeout: 15000 });
  for (const label of ['Start preparing', 'Send out for delivery', 'Mark delivered']) {
    const c = a.locator(`[data-order-id="${order.id}"]`);
    const done = a.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes(`/admin/orders/${order.id}/transition`));
    await c.getByRole('button', { name: label }).click();
    const res = await done;
    log('transition', label, res.status());
  }
  await a.screenshot({ path: `${OUT}/A-board-after.png`, fullPage: true });
  await a.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Statistics' }).click();
  await a.getByRole('heading', { name: 'Revenue per day' }).waitFor();
  await a.reload();
  results.push(await readDashboard(A.admin, 'A', 'after', false));
  await B.admin.reload();
  results.push(await readDashboard(B.admin, 'B', 'after', false));
  writeFileSync(`${OUT}/live-results.json`, JSON.stringify({ order: { id: order.id, number: order.number, totalVnd: order.totalVnd }, results }, null, 2));
  writeFileSync('<scratch>/live/tokens.json', JSON.stringify({
    demoA_admin: { sandbox: A.sandbox, token: A.adminToken },
    demoB_admin: { sandbox: B.sandbox, token: B.adminToken },
    demoA_customer: { sandbox: A.sandbox, token: A.customerToken },
    demoB_customer: { sandbox: B.sandbox, token: B.customerToken },
  }));
} finally {
  await browser.close();
}
