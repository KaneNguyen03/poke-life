import { spawn } from 'node:child_process';
import { api, check, chromium, CLONE, expect, failed, idOf, log, orderRows, psql, SAUCE_BOWL, shop, tokens, WEB } from './lib.mjs';

const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
const held = tokens(context);
const page = await context.newPage();
const s = shop(page);
const calls = [];
page.on('response', (r) => {
  const path = new URL(r.url()).pathname;
  if (path.includes('/simulate') || (r.request().method() === 'GET' && path.startsWith('/api/v1/orders/')))
    calls.push(`${r.request().method()} ${path.includes('/simulate') ? 'simulate' : 'order'} ${r.status()}`);
});
let saved;
const state = () => page.getByTestId('pay').getAttribute('data-state');
const alertText = async () => {
  const a = page.locator('[data-testid="pay"] [role="alert"]');
  return (await a.count()) > 0 ? (await a.textContent()).trim() : null;
};
async function cardOrder(method = 'card') {
  await page.evaluate((cart) => localStorage.setItem('poke-cart', cart), saved);
  await page.goto('/checkout');
  await expect(page.getByTestId('checkout-total')).toBeVisible();
  await s.choose(method);
  await s.placeButton().click();
  await page.waitForURL(method === 'card' ? '**/pay/*' : '**/order-placed/*');
  return idOf(page);
}
async function stateAfterReload(id) {
  await page.goto(`/pay/${id}`);
  await expect(page.getByTestId('pay')).toBeVisible();
  const first = await state();
  await page.reload();
  await expect(page.getByTestId('pay')).toBeVisible();
  return [first, await state()];
}
function holdLock(sql, seconds) {
  const db = psql('select current_database()');
  return new Promise((resolve) => {
    const child = spawn('scripts/docker.sh', ['compose', '-f', 'infra/compose.dev.yml', 'exec', '-T', 'db', 'psql', '-U', 'poke', '-d', db, '-v', 'ON_ERROR_STOP=1', '-q', '-c', `BEGIN; ${sql}; SELECT pg_sleep(${seconds}); COMMIT;`], { cwd: CLONE, stdio: 'ignore' });
    child.on('exit', resolve);
  });
}
const links = async () => (await page.locator('[data-testid="pay"] a').allTextContents()).map((t) => t.trim());

try {
  await page.goto('/');
  check('P0', 'demo start', await s.startDemo(), 201);
  await s.buildBowl(SAUCE_BOWL);
  await s.addToCart();
  saved = await s.storedCart();
  await page.goto('/');
  const opened = context.waitForEvent('page');
  await page.getByRole('button', { name: 'Open admin view' }).click();
  const adminPage = await opened;
  await adminPage.waitForURL('**/admin');
  await expect.poll(() => held.admin !== null).toBe(true);
  await adminPage.close();

  // P1 payable, reload
  const a = await cardOrder();
  check('P1', 'payable: state after load and reload, buttons', [...(await stateAfterReload(a)), await page.locator('[data-testid="pay"] button').allTextContents()], ['payable', 'payable', ['Pay', 'Decline']]);

  // P2 double click on Pay
  calls.length = 0;
  await page.getByRole('button', { name: 'Pay', exact: true }).dblclick();
  await page.waitForURL('**/order-placed/*');
  await expect(page.getByTestId('order-placed')).toHaveAttribute('data-status', 'PLACED');
  const events = psql(`select count(*) from order_events where order_id = '${a}'`);
  check('P2', 'double click on Pay: one simulate, PLACED, payment SUCCEEDED, 2 events', { simulate: calls.filter((c) => c.includes('simulate')), row: orderRows(`o.id = '${a}'`).map((r) => `${r.status}/${r.payment}`), events }, { simulate: ['POST simulate 200'], row: ['PLACED/SUCCEEDED'], events: '2' });
  check('P2', 'paid: pay page state after load and reload, link', [...(await stateAfterReload(a)), await links()], ['paid', 'paid', ['See your order']]);
  await page.goto(`/order-placed/${a}`);
  await expect(page.getByTestId('order-placed')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('order-placed')).toBeVisible();
  check('P2', 'paid: confirmation after reload', await page.getByTestId('order-placed').getAttribute('data-status'), 'PLACED');

  // P3 declined
  const b = await cardOrder();
  await page.getByRole('button', { name: 'Decline', exact: true }).click();
  await expect(page.getByTestId('pay')).toHaveAttribute('data-state', 'declined');
  check('P3', 'declined: state after load and reload, link, DB', [...(await stateAfterReload(b)), await links(), orderRows(`o.id = '${b}'`).map((r) => `${r.status}/${r.payment}`)], ['declined', 'declined', ['Try again'], ['CANCELLED/FAILED']]);

  // P4 expired by the real timer; Pay pressed on the stale page after the job ran
  const c = await cardOrder();
  psql(`update orders set created_at = created_at - interval '16 minutes' where id = '${c}'`);
  const t0 = Date.now();
  await expect.poll(() => orderRows(`o.id = '${c}'`)[0].status, { timeout: 90000, intervals: [2000] }).toBe('CANCELLED');
  log('P4', `job cancelled the order ${Math.round((Date.now() - t0) / 1000)} s after created_at moved back`);
  check('P4', 'stale page still offers Pay before any refetch', await state(), 'payable');
  calls.length = 0;
  await page.getByRole('button', { name: 'Pay', exact: true }).click();
  await expect(page.getByTestId('pay')).toHaveAttribute('data-state', 'expired');
  check('P4', 'Pay after expiry: 409 then refetch, expired, no error text', { calls: [...calls], alert: await alertText(), links: await links() }, { calls: ['POST simulate 409', 'GET order 200'], alert: null, links: ['Try again'] });
  check('P4', 'expired: state after load and reload, DB', [...(await stateAfterReload(c)), orderRows(`o.id = '${c}'`).map((r) => `${r.status}/${r.payment}`)], ['expired', 'expired', ['CANCELLED/VOIDED']]);

  // P5 Pay racing the expiry: created_at moved back, Pay clicked at once
  const d = await cardOrder();
  psql(`update orders set created_at = created_at - interval '16 minutes' where id = '${d}'`);
  calls.length = 0;
  await page.getByRole('button', { name: 'Pay', exact: true }).click();
  await page.waitForTimeout(1500);
  log('P5', 'Pay clicked right after created_at moved back 16 min:', { calls: [...calls], url: new URL(page.url()).pathname.replace(d, '<id>'), db: orderRows(`o.id = '${d}'`).map((r) => `${r.status}/${r.payment}`) });

  // P6 cancelled by its owner
  const e = await cardOrder();
  const cancel = await api(`/orders/${e}/cancel`, { token: held.customer, method: 'POST' });
  check('P6', 'owner cancel answers', cancel.status, 200);
  check('P6', 'cancelled: state after load and reload, link, DB', [...(await stateAfterReload(e)), await links(), orderRows(`o.id = '${e}'`).map((r) => `${r.status}/${r.payment}`)], ['cancelled', 'cancelled', ['Try again'], ['CANCELLED/VOIDED']]);

  // P7 refunded: paid, then the admin cancels
  const f = await cardOrder();
  await page.getByRole('button', { name: 'Pay', exact: true }).click();
  await page.waitForURL('**/order-placed/*');
  const refund = await api(`/admin/orders/${f}/transition`, { token: held.admin, method: 'POST', body: { to: 'CANCELLED' } });
  check('P7', 'admin cancel of a paid order answers', refund.status, 200);
  check('P7', 'refunded: state after load and reload, links, DB', [...(await stateAfterReload(f)), await links(), orderRows(`o.id = '${f}'`).map((r) => `${r.status}/${r.payment}`)], ['refunded', 'refunded', [], ['CANCELLED/REFUNDED']]);
  await page.goto(`/order-placed/${f}`);
  log('P7', 'confirmation page of the refunded order says:', (await page.getByTestId('order-placed').locator('h1').textContent()).trim());

  // P8 a cash order on the pay page
  const g = await cardOrder('cash');
  check('P8', 'cash: state after load and reload, link, no buttons', [...(await stateAfterReload(g)), await links(), await page.locator('[data-testid="pay"] button').count()], ['cash', 'cash', ['See your order'], 0]);

  // P9a a real 409 ORDER_CONFLICT: the order row is locked longer than the transaction timeout
  const h = await cardOrder();
  calls.length = 0;
  const lock1 = holdLock(`SELECT 1 FROM orders WHERE id = '${h}' FOR UPDATE`, 8);
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: 'Pay', exact: true }).click();
  await expect.poll(() => calls.some((c) => c.includes('simulate')), { timeout: 20000 }).toBe(true);
  await page.waitForTimeout(1000);
  log('P9a', 'Pay under a row lock:', { calls: [...calls], state: await state(), alert: await alertText(), payEnabled: await page.getByRole('button', { name: 'Pay', exact: true }).isEnabled().catch(() => 'absent') });
  await lock1;
  await page.getByRole('button', { name: 'Pay', exact: true }).click();
  await page.waitForURL('**/order-placed/*');
  check('P9a', 'after the lock: Pay works', orderRows(`o.id = '${h}'`).map((r) => `${r.status}/${r.payment}`), ['PLACED/SUCCEEDED']);

  // P9b a real 503 UNAVAILABLE: the orders table locked so the read blocks
  const i = await cardOrder();
  calls.length = 0;
  const lock2 = holdLock('LOCK TABLE orders IN ACCESS EXCLUSIVE MODE', 9);
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: 'Pay', exact: true }).click();
  await expect.poll(() => calls.some((c) => c.includes('simulate')), { timeout: 20000 }).toBe(true);
  log('P9b', 'right after the simulate answer:', { calls: [...calls], state: await state().catch(() => 'n/a'), alert: await alertText().catch(() => 'n/a') });
  await lock2;
  await page.waitForTimeout(6000);
  log('P9b', 'after the lock is gone:', { calls: [...calls], state: await state().catch(() => 'n/a'), alert: await alertText().catch(() => 'n/a'), text: (await page.locator('main').textContent()).slice(0, 160) });
  if ((await page.getByRole('button', { name: 'Pay', exact: true }).count()) > 0) {
    await page.getByRole('button', { name: 'Pay', exact: true }).click();
    await page.waitForURL('**/order-placed/*');
  }
  check('P9b', 'after the 503, Pay retried and works', orderRows(`o.id = '${i}'`).map((r) => `${r.status}/${r.payment}`), ['PLACED/SUCCEEDED']);

  // P9c a 503 problem injected once at the browser
  const j = await cardOrder();
  calls.length = 0;
  await page.route('**/simulate', (route) => route.fulfill({ status: 503, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: 'Unavailable', status: 503, code: 'UNAVAILABLE', detail: 'busy', traceId: 't' }) }), { times: 1 });
  await page.getByRole('button', { name: 'Pay', exact: true }).click();
  await page.waitForTimeout(1500);
  check('P9c', 'injected 503: refetch, Pay offered again, any message?', { calls: [...calls], state: await state(), alert: await alertText(), payEnabled: await page.getByRole('button', { name: 'Pay', exact: true }).isEnabled() }, { calls: ['GET order 200'], state: 'payable', alert: null, payEnabled: true });
  await page.getByRole('button', { name: 'Pay', exact: true }).click();
  await page.waitForURL('**/order-placed/*');

  // P10 the Pay answer is lost after the server applied it
  const k = await cardOrder();
  check('P10', 'cart holds the bowl before paying', await s.cartCount(), '1');
  calls.length = 0;
  await page.route('**/simulate', async (route) => {
    await route.fetch();
    await route.abort('failed');
  }, { times: 1 });
  await page.getByRole('button', { name: 'Pay', exact: true }).click();
  await expect(page.locator('[data-testid="pay"] [role="alert"]')).toBeVisible();
  log('P10', 'after the lost answer:', { state: await state(), alert: await alertText(), db: orderRows(`o.id = '${k}'`).map((r) => `${r.status}/${r.payment}`) });
  await page.getByRole('button', { name: 'Pay', exact: true }).click();
  await expect(page.getByTestId('pay')).toHaveAttribute('data-state', 'paid');
  check('P10', 'Pay again: 409, refetch shows paid; cart after this tab saw PLACED', { calls: [...calls], state: await state(), links: await links(), cartCount: await s.cartCount() }, { calls: ['GET order 200', 'POST simulate 409', 'GET order 200'], state: 'paid', links: ['See your order'], cartCount: '0' });
  log('P10', 'calls', calls);

  // P11 Vietnamese on the three pages
  await page.evaluate(() => localStorage.setItem('poke-locale', 'vi'));
  await page.evaluate((cart) => localStorage.setItem('poke-cart', cart), saved);
  await page.goto('/checkout');
  await expect(page.getByTestId('checkout-total')).toBeVisible();
  const viCheckout = { total: await page.getByTestId('checkout-total').textContent(), dd: await page.locator('aside dd').allTextContents(), button: await s.placeButton().textContent(), labels: await page.locator('form label').allTextContents() };
  await page.screenshot({ path: '<scratch>/logs/live/P11-vi-checkout.png', fullPage: true });
  await page.getByLabel('Thẻ (mô phỏng)').check();
  await s.placeButton().click();
  await page.waitForURL('**/pay/*');
  const viPay = { amount: await page.getByTestId('pay-amount').textContent(), buttons: await page.locator('[data-testid="pay"] button').allTextContents(), text: (await page.getByTestId('pay').textContent()).trim() };
  await page.screenshot({ path: '<scratch>/logs/live/P11-vi-pay.png', fullPage: true });
  await page.locator('[data-action="pay"]').click();
  await page.waitForURL('**/order-placed/*');
  await expect(page.getByTestId('order-placed')).toHaveAttribute('data-status', 'PLACED');
  const viPlaced = { text: (await page.getByTestId('order-placed').textContent()).trim(), total: await page.locator('[data-field="total"]').textContent() };
  await page.screenshot({ path: '<scratch>/logs/live/P11-vi-placed.png', fullPage: true });
  log('P11', 'vi checkout', viCheckout);
  log('P11', 'vi pay', viPay);
  log('P11', 'vi placed', viPlaced);
  check('P11', 'vi figures on the three pages', [viCheckout.total, viPay.amount, viPlaced.total], ['115.000 ₫', '115.000 ₫', '115.000 ₫']);
} catch (error) {
  log('ERROR', String(error).split('\n').slice(0, 3).join(' | '));
  process.exitCode = 1;
} finally {
  await browser.close();
}
log('RESULT', failed() === 0 && !process.exitCode ? 'PASS' : `FAIL (${failed()} checks)`);
if (failed() > 0) process.exitCode = 1;
