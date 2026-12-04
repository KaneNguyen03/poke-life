import { api, check, chromium, expect, failed, log, orderRows, shop, tokens, userIdOf, WEB } from './lib.mjs';

let seed = 4711;
const rand = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
const pick = (list, n) => {
  const copy = [...list];
  const out = [];
  while (out.length < n && copy.length > 0) out.push(copy.splice(int(0, copy.length - 1), 1)[0]);
  return out;
};

const ingredients = (await api('/ingredients')).body.filter((i) => i.isAvailable);
const products = (await api('/products')).body.filter((p) => p.isAvailable);
const by = (category) => ingredients.filter((i) => i.category === category);
const RULES = { BASE: [1, 1], PROTEIN: [1, 2], TOPPING: [0, 5], SAUCE: [1, 2], CRUNCH: [0, 2] };
const bowl = (quantity) => ({
  kind: 'CUSTOM_BOWL',
  selection: Object.entries(RULES).flatMap(([category, [lo, hi]]) =>
    pick(by(category), int(lo, hi)).map((i) => ({ ingredientId: i.id, portions: int(1, i.maxPortions) })),
  ),
  quantity,
});
const signatures = products.filter((p) => p.kind === 'BOWL' || p.kind === 'SIGNATURE_BOWL');
const sides = products.filter((p) => !signatures.includes(p));
const product = (p, quantity) => ({ kind: 'PRODUCT', productId: p.id, quantity });
log('T0', 'catalog', { ingredients: ingredients.length, signatures: signatures.length, sides: sides.length, kinds: [...new Set(products.map((p) => p.kind))] });

const carts = [];
for (let i = 0; i < 8; i += 1) carts.push({ kind: 'custom', lines: Array.from({ length: int(1, 3) }, () => bowl(int(1, 5))) });
for (let i = 0; i < 7; i += 1) carts.push({ kind: 'signature', lines: pick(signatures, int(1, signatures.length)).map((p) => product(p, int(1, 6))) });
for (let i = 0; i < 6; i += 1) carts.push({ kind: 'sides', lines: pick(sides, int(1, sides.length)).map((p) => product(p, int(1, 20))) });
for (let i = 0; i < 8; i += 1)
  carts.push({ kind: 'mixed', lines: [...Array.from({ length: int(1, 3) }, () => bowl(int(1, 4))), ...pick(products, int(1, 4)).map((p) => product(p, int(1, 8)))] });
const twenty = (qty) => [...products.map((p) => product(p, qty())), ...Array.from({ length: 20 - products.length }, () => bowl(qty()))];
carts.push({ kind: '20 lines', lines: twenty(() => int(1, 20)) });
carts.push({ kind: '20 lines', lines: twenty(() => int(1, 3)) });
carts.push({ kind: '20 lines x20', lines: twenty(() => 20) });
carts.push({ kind: 'single side x1', lines: [product(sides[0], 1)] });

const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: WEB, locale: 'en-US' });
const held = tokens(context);
const page = await context.newPage();
const s = shop(page);
const digits = (text) => Number(text.replace(/[^0-9]/g, ''));
const results = [];
try {
  await page.goto('/');
  check('T1', 'demo start', await s.startDemo(), 201);
  const userId = await userIdOf(held.customer);
  for (const [n, cart] of carts.entries()) {
    const stored = JSON.stringify({ state: { lines: cart.lines }, version: 1 });
    await page.evaluate((value) => localStorage.setItem('poke-cart', value), stored);
    await page.goto('/checkout');
    await expect(page.getByTestId('checkout-total')).toBeVisible();
    const kept = JSON.parse(await s.storedCart()).state.lines.length;
    const webTotal = digits(await page.getByTestId('checkout-total').textContent());
    const webKcal = digits(await page.locator('aside [data-field="kcal"]').textContent());
    await s.choose('cash');
    const answer = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/orders');
    await s.placeButton().click();
    const response = await answer;
    const body = await response.json();
    await page.waitForURL('**/order-placed/*');
    const row = orderRows(`o.id = '${body.id}'`)[0];
    const r = { n: n + 1, kind: cart.kind, lines: cart.lines.length, kept, http: response.status(), webTotal, apiTotal: body.totalVnd, dbTotal: row?.totalVnd, webKcal, dbKcal: row?.totalKcal };
    results.push(r);
    const ok = r.http === 201 && r.webTotal === r.apiTotal && r.apiTotal === r.dbTotal && r.webKcal === r.dbKcal && r.kept === r.lines;
    if (!ok) check('T2', `cart ${n + 1}`, r, 'web = API = DB');
    else log('T2', 'PASS', JSON.stringify(r));
    if ((n + 1) % 25 === 0) await page.waitForTimeout(20000);
  }
  check('T3', 'carts compared, all equal', [results.length, results.filter((r) => r.webTotal === r.dbTotal && r.webKcal === r.dbKcal && r.http === 201).length], [carts.length, carts.length]);
  log('T3', 'orders in DB for this customer', orderRows(`o.user_id = '${userId}'`).length);
} catch (error) {
  log('ERROR', String(error).split('\n').slice(0, 3).join(' | '));
  process.exitCode = 1;
} finally {
  await browser.close();
}
log('RESULT', failed() === 0 && !process.exitCode ? 'PASS' : `FAIL (${failed()} checks)`);
if (failed() > 0) process.exitCode = 1;
