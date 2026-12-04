import { randomUUID } from 'node:crypto';
import { api, check, chromium, expect, failed, idOf, log, SAUCE_BOWL, shop, tokens, WEB } from './lib.mjs';

const browser = await chromium.launch();
const ctxA = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
const heldA = tokens(ctxA);
const pageA = await ctxA.newPage();
const a = shop(pageA);
const orderGets = (page) => {
  const seen = [];
  page.on('response', (r) => {
    if (r.request().method() === 'GET' && new URL(r.url()).pathname.startsWith('/api/v1/orders/')) seen.push(r.status());
  });
  return seen;
};
async function view(page, path) {
  await page.goto(path);
  const shown = page.locator('[data-testid="order-error"], [data-testid="pay"], [data-testid="order-placed"]').first();
  await expect(shown).toBeVisible({ timeout: 15000 });
  await page.waitForTimeout(500);
  const testid = await shown.getAttribute('data-testid');
  return { testid, text: (await shown.textContent()).trim() };
}

try {
  await pageA.goto('/');
  check('O0', 'sandbox 1 demo start', await a.startDemo(), 201);
  await a.buildBowl(SAUCE_BOWL);
  await a.addToCart();
  const saved = await a.storedCart();
  await a.toCheckout();
  await a.choose('card');
  await a.placeButton().click();
  await pageA.waitForURL('**/pay/*');
  const x = idOf(pageA);
  await pageA.evaluate((cart) => localStorage.setItem('poke-cart', cart), saved);
  await pageA.goto('/checkout');
  await a.choose('cash');
  await a.placeButton().click();
  await pageA.waitForURL('**/order-placed/*');
  const y = idOf(pageA);
  const opened = ctxA.waitForEvent('page');
  await pageA.getByRole('button', { name: 'Open admin view' }).click();
  const adminTab = await opened;
  await adminTab.waitForURL('**/admin');
  await expect.poll(() => heldA.admin !== null).toBe(true);
  const ghost = randomUUID();

  // O1 a signed-out visitor
  const ctxB = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
  const pageB = await ctxB.newPage();
  const getsB = orderGets(pageB);
  const outB = {};
  for (const [label, path] of [['pay X', `/pay/${x}`], ['placed X', `/order-placed/${x}`], ['placed Y', `/order-placed/${y}`], ['pay ghost', `/pay/${ghost}`], ['placed ghost', `/order-placed/${ghost}`]])
    outB[label] = await view(pageB, path);
  log('O1', 'signed out', outB, 'GET /orders/:id statuses', getsB);
  check('O1', 'signed out: same answer for a real order and a made-up id, no order data', [outB['pay X'], outB['placed X']].every((v) => v.testid === 'order-error' && v.text === outB['pay ghost'].text) && outB['placed X'].text === outB['placed ghost'].text, true);
  await ctxB.close();

  // O2 a second sandbox
  const ctxC = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
  const heldC = tokens(ctxC);
  const pageC = await ctxC.newPage();
  await pageC.goto('/');
  check('O2', 'sandbox 2 demo start', await shop(pageC).startDemo(), 201);
  const getsC = orderGets(pageC);
  const outC = {};
  for (const [label, path] of [['pay X', `/pay/${x}`], ['placed X', `/order-placed/${x}`], ['pay Y', `/pay/${y}`], ['pay ghost', `/pay/${ghost}`], ['placed ghost', `/order-placed/${ghost}`]])
    outC[label] = await view(pageC, path);
  log('O2', 'sandbox 2', outC, 'GET /orders/:id statuses', getsC);
  check('O2', 'sandbox 2: not found for the first customer\'s orders, same as a made-up id', [outC['pay X'], outC['placed X'], outC['pay Y'], outC['pay ghost'], outC['placed ghost']].map((v) => `${v.testid}:${v.text}`), Array(5).fill('order-error:We cannot find this order.'));
  const simX = await api(`/payments/${x}/simulate`, { token: heldC.customer, method: 'POST', body: { outcome: 'succeed' } });
  const simGhost = await api(`/payments/${ghost}/simulate`, { token: heldC.customer, method: 'POST', body: { outcome: 'succeed' } });
  check('O2', 'sandbox 2 simulate on X vs ghost', [simX.status, simX.body.code, simGhost.status, simGhost.body.code], [404, 'NOT_FOUND', 404, 'NOT_FOUND']);
  await ctxC.close();

  // O3 the first sandbox's admin
  const adminGetX = await api(`/orders/${x}`, { token: heldA.admin });
  const adminGetGhost = await api(`/orders/${ghost}`, { token: heldA.admin });
  check('O3', 'admin bearer on GET /orders/:id, X vs ghost', [adminGetX.status, adminGetGhost.status, adminGetX.body.code === adminGetGhost.body.code], [adminGetX.status, adminGetX.status, true]);
  log('O3', 'admin bearer GET /orders/X ->', adminGetX.status, adminGetX.body.code);
  const ctxD = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
  const adminCookies = (await ctxA.cookies()).filter((c) => c.name === 'poke_rt_admin');
  await ctxD.addCookies(adminCookies);
  const pageD = await ctxD.newPage();
  const getsD = orderGets(pageD);
  const outD = {};
  await pageD.goto('/admin');
  await pageD.waitForTimeout(1500);
  log('O3', 'admin-only browser at /admin shows current user:', (await pageD.getByTestId('current-user').textContent().catch(() => 'n/a'))?.trim());
  for (const [label, path] of [['pay X', `/pay/${x}`], ['placed X', `/order-placed/${x}`], ['pay ghost', `/pay/${ghost}`]]) outD[label] = await view(pageD, path);
  log('O3', 'admin-only browser', outD, 'GET /orders/:id statuses', getsD);
  check('O3', 'admin-only browser: same answer for X and a made-up id, no order data', outD['pay X'].testid === 'order-error' && outD['pay X'].text === outD['pay ghost'].text && outD['placed X'].text === outD['pay ghost'].text, true);
  await ctxD.close();
  log('O4', 'same browser, admin tab opens /pay/X (customer slot of the same browser):', await view(adminTab, `/pay/${x}`));
} catch (error) {
  log('ERROR', String(error).split('\n').slice(0, 3).join(' | '));
  process.exitCode = 1;
} finally {
  await browser.close();
}
log('RESULT', failed() === 0 && !process.exitCode ? 'PASS' : `FAIL (${failed()} checks)`);
if (failed() > 0) process.exitCode = 1;
