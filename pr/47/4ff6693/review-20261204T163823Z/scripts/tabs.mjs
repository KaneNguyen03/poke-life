import { check, chromium, expect, failed, log, SAUCE_BOWL, shop, WEB } from './lib.mjs';

const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
const pageA = await context.newPage();
const pageB = await context.newPage();
const a = shop(pageA);
const b = shop(pageB);
const stored = (page) => page.evaluate(() => localStorage.getItem('poke-cart'));
const linesIn = (raw) => (raw === null ? null : JSON.parse(raw).state.lines.map((l) => (l.kind === 'PRODUCT' ? 'product' : 'bowl')));
let saved;
async function bothWithBowl() {
  await pageA.evaluate((cart) => localStorage.setItem('poke-cart', cart), saved);
  await pageA.goto('/cart');
  await pageB.goto('/cart');
  await expect(pageA.getByTestId('cart-count')).toHaveText('1');
  await expect(pageB.getByTestId('cart-count')).toHaveText('1');
}
async function addSideInB() {
  await pageB.goto('/');
  await pageB.locator('[data-slug="miso-soup"] [data-action="add-to-cart"]').click();
  await pageB.waitForTimeout(500);
}

try {
  await pageA.goto('/');
  check('C0', 'demo start', await a.startDemo(), 201);
  await a.buildBowl(SAUCE_BOWL);
  await a.addToCart();
  saved = await a.storedCart();

  await bothWithBowl();
  await pageA.evaluate(() => localStorage.removeItem('poke-cart'));
  await pageB.waitForTimeout(500);
  const countAfterRemove = await b.cartCount();
  await addSideInB();
  check('C1', 'tab A removes the key: tab B shows 0, then B adds miso and stores only miso', [countAfterRemove, linesIn(await stored(pageB))], ['0', ['product']]);

  await bothWithBowl();
  await pageA.evaluate(() => localStorage.clear());
  await pageB.waitForTimeout(500);
  const countAfterClear = await b.cartCount();
  await addSideInB();
  check('C2', 'tab A clears storage: tab B shows 0, then B adds miso and stores only miso', [countAfterClear, linesIn(await stored(pageB))], ['0', ['product']]);

  await bothWithBowl();
  await a.toCheckout();
  await a.choose('cash');
  await a.placeButton().click();
  await pageA.waitForURL('**/order-placed/*');
  await pageB.waitForTimeout(500);
  const afterCash = { a: await a.cartCount(), b: await b.cartCount(), raw: await stored(pageB) };
  await addSideInB();
  check('C3', 'cash order PLACED in A: B shows 0; storage is an empty cart; B then stores only miso', [afterCash.a, afterCash.b, afterCash.raw, linesIn(await stored(pageB))], ['0', '0', '{"state":{"lines":[]},"version":1}', ['product']]);

  await bothWithBowl();
  await a.toCheckout();
  await a.choose('card');
  await a.placeButton().click();
  await pageA.waitForURL('**/pay/*');
  await pageB.waitForTimeout(500);
  const whileUnpaid = await b.cartCount();
  await pageA.getByRole('button', { name: 'Pay', exact: true }).click();
  await pageA.waitForURL('**/order-placed/*');
  await pageB.waitForTimeout(500);
  check('C4', 'card order: B keeps 1 while unpaid, 0 after Pay in A', [whileUnpaid, await b.cartCount()], ['1', '0']);

  await bothWithBowl();
  await a.toCheckout();
  await a.choose('card');
  await a.placeButton().click();
  await pageA.waitForURL('**/pay/*');
  await addSideInB();
  const beforePay = linesIn(await stored(pageB));
  await pageA.getByRole('button', { name: 'Pay', exact: true }).click();
  await pageA.waitForURL('**/order-placed/*');
  await pageB.waitForTimeout(500);
  log('C5', 'B adds miso while A is on the pay page, then A pays:', { cartBeforePay: beforePay, cartAfterPay: linesIn(await stored(pageB)), bCount: await b.cartCount() });
} catch (error) {
  log('ERROR', String(error).split('\n').slice(0, 3).join(' | '));
  process.exitCode = 1;
} finally {
  await browser.close();
}
log('RESULT', failed() === 0 && !process.exitCode ? 'PASS' : `FAIL (${failed()} checks)`);
if (failed() > 0) process.exitCode = 1;
