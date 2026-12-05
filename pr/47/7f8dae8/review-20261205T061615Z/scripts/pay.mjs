import { check, chromium, expect, failed, idOf, log, orderRows, SAUCE_BOWL, shop, WEB } from './lib.mjs';

const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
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
async function cardOrder() {
  await page.evaluate((cart) => localStorage.setItem('poke-cart', cart), saved);
  await page.goto('/checkout');
  await expect(page.getByTestId('checkout-total')).toBeVisible();
  await page.locator('input[value="SIMULATED_CARD"]').check();
  await s.placeButton().click();
  await page.waitForURL('**/pay/*');
  await expect(page.getByTestId('pay')).toHaveAttribute('data-state', 'payable');
  return idOf(page);
}
const payButton = () => page.locator('[data-action="pay"]');
const problem = (status, code) => ({ status, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: code, status, code, detail: 'x', traceId: 't' }) });

try {
  await page.goto('/');
  check('Y0', 'demo start', await s.startDemo(), 201);
  await s.buildBowl(SAUCE_BOWL);
  await s.addToCart();
  saved = await s.storedCart();

  // N1: the Pay answer is lost after the server applied it
  const a = await cardOrder();
  calls.length = 0;
  await page.route('**/simulate', async (route) => {
    await route.fetch();
    await route.abort('connectionreset');
  }, { times: 1 });
  await payButton().click();
  await expect(page.getByTestId('pay')).toHaveAttribute('data-state', 'paid');
  check('N1', 'lost Pay answer: refetch, paid, cart emptied by writing an empty cart, no notice', { calls: [...calls], state: await state(), alert: await alertText(), cart: await s.cartCount(), stored: await s.storedCart(), db: orderRows(`o.id = '${a}'`).map((r) => `${r.status}/${r.payment}`) }, { calls: ['GET order 200'], state: 'paid', alert: null, cart: '0', stored: '{"state":{"lines":[]},"version":1}', db: ['PLACED/SUCCEEDED'] });

  // N10: a 409 / 503 / lost answer on a payable order says try again (en, then vi)
  for (const [label, fulfil] of [['409', problem(409, 'ORDER_CONFLICT')], ['503', problem(503, 'UNAVAILABLE')], ['lost-unapplied', null]]) {
    const id = await cardOrder();
    calls.length = 0;
    await page.route('**/simulate', (route) => (fulfil ? route.fulfill(fulfil) : route.abort('failed')), { times: 1 });
    await payButton().click();
    await expect(page.locator('[data-testid="pay"] [role="alert"]')).toBeVisible();
    check(`N10-${label}`, 'payable order after a refused or lost Pay: refetch, still payable, try-again line, Pay enabled, cart kept', { calls: [...calls], state: await state(), alert: await alertText(), payEnabled: await payButton().isEnabled(), cart: await s.cartCount() }, { calls: fulfil ? [`POST simulate ${fulfil.status}`, 'GET order 200'] : ['GET order 200'], state: 'payable', alert: 'That did not go through. Try again.', payEnabled: true, cart: '1' });
    await payButton().click();
    await page.waitForURL('**/order-placed/*');
    check(`N10-${label}`, 'then Pay works', orderRows(`o.id = '${id}'`).map((r) => `${r.status}/${r.payment}`), ['PLACED/SUCCEEDED']);
  }
  await page.evaluate(() => localStorage.setItem('poke-locale', 'vi'));
  await cardOrder().catch(() => undefined);
  await page.route('**/simulate', (route) => route.fulfill(problem(503, 'UNAVAILABLE')), { times: 1 });
  await payButton().click();
  await expect(page.locator('[data-testid="pay"] [role="alert"]')).toBeVisible();
  check('N10-vi', 'the try-again line in Vietnamese', await alertText(), 'Thao tác chưa thực hiện được. Vui lòng thử lại.');
  await page.evaluate(() => localStorage.setItem('poke-locale', 'en'));

  // a decline whose answer is lost: no cart emptying, declined shown
  const d = await cardOrder();
  calls.length = 0;
  await page.route('**/simulate', async (route) => {
    await route.fetch();
    await route.abort('connectionreset');
  }, { times: 1 });
  await page.locator('[data-action="decline"]').click();
  await expect(page.getByTestId('pay')).toHaveAttribute('data-state', 'declined');
  check('Y-decline-lost', 'lost Decline answer: declined, no notice, cart kept', { state: await state(), alert: await alertText(), cart: await s.cartCount(), db: orderRows(`o.id = '${d}'`).map((r) => `${r.status}/${r.payment}`) }, { state: 'declined', alert: null, cart: '1', db: ['CANCELLED/FAILED'] });

  // a 4xx that is not a refetch case keeps its own message (429)
  await cardOrder();
  await page.route('**/simulate', (route) => route.fulfill(problem(429, 'RATE_LIMITED')), { times: 1 });
  await payButton().click();
  await expect(page.locator('[data-testid="pay"] [role="alert"]')).toBeVisible();
  log('Y-429', 'a 429 on Pay shows:', await alertText());

  // stale order fetch landing after Pay's answer
  const e = await cardOrder();
  let stale;
  await page.route(`**/api/v1/orders/${e}`, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    const response = await route.fetch();
    stale = await response.text();
    await new Promise((r) => setTimeout(r, 2500));
    await route.fulfill({ response, body: stale });
  }, { times: 1 });
  await page.evaluate(() => {
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(300);
  await payButton().click();
  await page.waitForURL('**/order-placed/*');
  await page.waitForTimeout(3500);
  log('Y-stale', 'after a slow refetch (payable body) overlapping Pay:', { url: new URL(page.url()).pathname.replace(e, '<id>'), status: await page.getByTestId('order-placed').getAttribute('data-status'), slowFetchHappened: stale !== undefined });
} catch (error) {
  log('ERROR', String(error).split('\n').slice(0, 3).join(' | '));
  process.exitCode = 1;
} finally {
  await browser.close();
}
log('RESULT', failed() === 0 && !process.exitCode ? 'PASS' : `FAIL (${failed()} checks)`);
if (failed() > 0) process.exitCode = 1;
