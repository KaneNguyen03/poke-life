import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const [repo, base, log] = process.argv.slice(2);
const { chromium } = createRequire(`${repo}/package.json`)('playwright');
const shopDay = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(date);
const today = shopDay(new Date());
const yesterday = shopDay(new Date(Date.now() - 24 * 60 * 60 * 1000));
const oldestSeedDay = shopDay(new Date(Date.now() - 60 * 24 * 60 * 60 * 1000));
const browser = await chromium.launch();

async function demo(name) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(() => localStorage.setItem('poke-locale', 'en'));
  const shop = await context.newPage();
  await shop.goto(`${base}/`);
  const started = shop.waitForResponse((r) => new URL(r.url()).pathname === '/api/v1/demo/sandboxes');
  await shop.getByRole('button', { name: 'Try the demo' }).click();
  const { accessToken, user } = await (await started).json();
  const [admin] = await Promise.all([
    context.waitForEvent('page'),
    shop.getByRole('button', { name: 'Open admin view' }).click(),
  ]);
  await admin.waitForURL(/\/admin$/);
  console.log(`${name}: sandbox ${user.sandboxId.slice(0, 8)}…, customer tab and admin tab open`);
  return { name, context, shop, admin, customerToken: accessToken };
}

async function statsOf(view, from, to, shot) {
  const answer = view.admin.waitForResponse((r) => new URL(r.url()).pathname === '/api/v1/admin/stats');
  await view.admin.goto(`${base}/admin/stats?from=${from}&to=${to}`);
  const body = await (await answer).json();
  await view.admin.locator('h2', { hasText: 'Statistics' }).waitFor();
  await view.admin.waitForTimeout(300);
  const revenue = await view.admin.locator('dt', { hasText: /^Revenue$/ }).locator('+ dd').textContent().catch(() => null);
  const empty = await view.admin.getByText('No orders between these dates.').count();
  const delivered = empty ? '0' : (await view.admin.locator('li', { hasText: /^Delivered/ }).locator('span').nth(1).textContent());
  if (shot) await view.admin.screenshot({ path: `${log}/${shot}.png`, fullPage: true });
  return { revenue: revenue ?? '(no figures: empty range)', delivered, body };
}

const a = await demo('demo A');
const b = await demo('demo B');
const before = { a: await statsOf(a, today, today, 'a-before'), b: await statsOf(b, today, today, 'b-before') };
console.log(`before: A today revenue=${before.a.revenue} delivered=${before.a.delivered}; B today revenue=${before.b.revenue} delivered=${before.b.delivered}`);

const header = a.shop.getByRole('banner');
await header.getByRole('link', { name: 'Build a bowl' }).click();
for (const slug of ['rice', 'salmon', 'shoyu'])
  await a.shop.locator(`li[data-slug="${slug}"]`).locator('[data-action="add"]').click();
await a.shop.locator('li[data-slug="salmon"]').locator('[data-action="increment"]').click();
await a.shop.getByRole('button', { name: 'Add to cart', exact: true }).click();
await a.shop.waitForURL('**/cart');
await a.shop.getByRole('link', { name: 'Checkout', exact: true }).click();
await a.shop.getByLabel('Cash on delivery').check();
await a.shop.getByRole('button', { name: 'Place order', exact: true }).click();
await a.shop.waitForURL(/\/(?:pay|order-placed)\/[0-9a-f-]{36}$/);
const orderId = a.shop.url().split('/').at(-1);
const order = await a.shop.evaluate(async ({ id, token }) => {
  const r = await fetch(`/api/v1/orders/${id}`, { headers: { authorization: `Bearer ${token}` } });
  return r.json();
}, { id: orderId, token: a.customerToken });
console.log(`demo A placed order #${order.number} from the customer tab: ${order.paymentMethod ?? order.payment?.method}, total ${order.totalVnd} ₫, status ${order.status}`);

await a.admin.goto(`${base}/admin/orders`);
for (const label of ['Start preparing', 'Send out for delivery', 'Mark delivered']) {
  const card = a.admin.locator(`li[data-order-id="${orderId}"]`);
  await card.getByRole('button', { name: label, exact: true }).click();
  await a.admin.waitForTimeout(500);
}
await a.admin.locator(`section[data-status="DELIVERED"] li[data-order-id="${orderId}"]`).waitFor();
console.log('demo A admin moved it Placed → Preparing → Out for delivery → Delivered on the board');
const deliveredColumn = await a.admin.locator('section[data-status="DELIVERED"] li').evaluateAll((cards) =>
  cards.slice(0, 5).map((card) => `${card.querySelector('h4')?.textContent?.trim()} ${card.querySelector('time')?.getAttribute('datetime')}`),
);
console.log(`demo A's Delivered column, first five cards: ${deliveredColumn.join(' | ')}`);
await a.admin.screenshot({ path: `${log}/a-board-after.png`, fullPage: true });

const after = { a: await statsOf(a, today, today, 'a-after'), b: await statsOf(b, today, today, 'b-after') };
console.log(`after:  A today revenue=${after.a.revenue} delivered=${after.a.delivered}; B today revenue=${after.b.revenue} delivered=${after.b.delivered}`);
const num = (s) => Number(String(s).replace(/[^0-9]/g, '') || '0');
const rows = [
  ['A: today’s revenue rose by exactly 150,000 ₫', '150000', String(num(after.a.revenue) - num(before.a.revenue))],
  ['A: "Delivered" rose by 1', '1', String(num(after.a.delivered) - num(before.a.delivered))],
  ['A: the API agrees (revenueByDay[today] delta)', '150000', String(after.a.body.revenueByDay[0].revenueVnd - before.a.body.revenueByDay[0].revenueVnd)],
  ['B (other sandbox): today’s revenue unchanged', '0', String(num(after.b.revenue) - num(before.b.revenue))],
  ['B: "Delivered" unchanged', '0', String(num(after.b.delivered) - num(before.b.delivered))],
];
for (const [what, want, got] of rows) console.log(`ROW\t${what}\texpected ${want}\tactual ${got}\t${want === got ? 'PASS' : 'FAIL'}`);

const seedDay = await statsOf(a, oldestSeedDay, oldestSeedDay, 'a-oldest-seed-day');
writeFileSync(`${log}/oldest-seed-day-api.json`, JSON.stringify({ day: oldestSeedDay, stats: seedDay.body }, null, 1));
console.log(`oldest seed day (${oldestSeedDay}) as demo A's admin: ${JSON.stringify(seedDay.body)}`);
const seedDayB = await statsOf(b, oldestSeedDay, oldestSeedDay);
console.log(`the oldest seed day as demo B's admin is the same: ${JSON.stringify(seedDayB.body) === JSON.stringify(seedDay.body)}`);
await browser.close();
