const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');

const [web, api, log] = process.argv.slice(2);
const NBSP = ' ';
const kcal = (n) => `${new Intl.NumberFormat('en').format(n)}${NBSP}kcal`;
const vnd = (n) => `${new Intl.NumberFormat('en').format(n)}${NBSP}₫`;

const results = [];
function check(step, condition, expected, actual) {
  const pass = JSON.stringify(expected) === JSON.stringify(actual);
  results.push({ step, condition, expected, actual, pass });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${step} ${condition}: expected ${JSON.stringify(expected)} actual ${JSON.stringify(actual)}`);
}

function write(name, value) {
  fs.writeFileSync(path.join(log, name), typeof value === 'string' ? value : `${JSON.stringify(value, null, 2)}\n`);
}

async function summary(page) {
  const box = page.locator('[data-testid="bowl-summary"]');
  const field = async (name) => {
    const el = box.locator(`[data-field="${name}"]`);
    return (await el.count()) ? el.innerText() : null;
  };
  return {
    kcal: await field('kcal'),
    price: await field('price'),
    violations: await box.locator('[data-field="violations"] li').allInnerTexts(),
    addToCart: (await box.locator('[data-action="add-to-cart"]').isDisabled()) ? 'disabled' : 'enabled',
    text: await box.innerText(),
  };
}

async function cart(page) {
  const lines = page.locator('[data-testid="cart-line"]');
  const shown = [];
  for (let i = 0; i < (await lines.count()); i += 1) {
    const line = lines.nth(i);
    const field = async (name) => {
      const el = line.locator(`[data-field="${name}"]`);
      return (await el.count()) ? el.first().innerText() : null;
    };
    shown.push({
      name: await field('name'),
      kcal: await field('kcal'),
      price: await field('price'),
      quantity: await field('quantity'),
      ingredients: await line.locator('[data-field="ingredients"] li').allInnerTexts(),
    });
  }
  const subtotal = page.locator('[data-testid="cart-subtotal"]');
  return {
    lines: shown,
    subtotal: (await subtotal.count()) ? await subtotal.innerText() : null,
    count: await page.locator('[data-testid="cart-count"]').innerText(),
  };
}

async function shot(page, name, observed) {
  await page.screenshot({ path: path.join(log, `${name}.png`), fullPage: true });
  write(`${name}.png.txt`, `What ${name}.png shows, read from the page when it was taken:\n${JSON.stringify(observed, null, 2)}\n`);
}

const row = (page, slug) => page.locator(`li[data-slug="${slug}"]`);

async function quote(selection) {
  const response = await fetch(`${api}/api/v1/bowls/quote`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ selection }),
  });
  return { status: response.status, body: await response.text() };
}

(async () => {
  const ingredients = await (await fetch(`${api}/api/v1/ingredients`)).json();
  const products = await (await fetch(`${api}/api/v1/products`)).json();
  write('02-get-ingredients.json', ingredients);
  write('02-get-products.json', products);
  const id = Object.fromEntries(ingredients.map((each) => [each.slug, each.id]));
  const miso = products.find((each) => each.slug === 'miso-soup');
  const classic = products.find((each) => each.slug === 'classic-salmon');

  const browser = await chromium.launch();
  const context = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 1000 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto(`${web}/build`);
  await row(page, 'rice').waitFor();
  check('03', 'signed out: the header offers Sign in', 1, await page.getByRole('link', { name: 'Sign in' }).count());
  for (const slug of ['rice', 'salmon', 'edamame']) await row(page, slug).locator('[data-action="add"]').click();
  const noSauce = await summary(page);
  write('03-rice-salmon-edamame.json', noSauce);
  await shot(page, '03-rice-salmon-edamame', noSauce);
  check('03', 'rice 1 + salmon 1 + edamame 1: violations (departure from the plan\'s 480 kcal step)', ['Pick 1 sauce'], noSauce.violations);
  check('03', 'no kcal and no price shown', [null, null], [noSauce.kcal, noSauce.price]);
  check('03', 'Add to cart', 'disabled', noSauce.addToCart);

  await row(page, 'salmon').locator('[data-action="increment"]').click();
  const twoSalmonNoSauce = await summary(page);
  twoSalmonNoSauce.salmonPortions = await row(page, 'salmon').locator('[data-field="portions"]').innerText();
  write('04-salmon-again.json', twoSalmonNoSauce);
  await shot(page, '04-salmon-again', twoSalmonNoSauce);
  check('04', 'salmon portions after + (the plan\'s "add salmon again")', '2', twoSalmonNoSauce.salmonPortions);
  check('04', 'violations (departure from the plan\'s 660 kcal step)', ['Pick 1 sauce'], twoSalmonNoSauce.violations);
  check('04', 'no kcal and no price shown', [null, null], [twoSalmonNoSauce.kcal, twoSalmonNoSauce.price]);
  check('04', 'Add to cart', 'disabled', twoSalmonNoSauce.addToCart);
  await row(page, 'salmon').locator('[data-action="decrement"]').click();
  check('04', 'salmon portions after −', '1', await row(page, 'salmon').locator('[data-field="portions"]').innerText());

  await row(page, 'shoyu').locator('[data-action="add"]').click();
  const withShoyu = await summary(page);
  write('05-add-shoyu.json', withShoyu);
  await shot(page, '05-add-shoyu', withShoyu);
  check('05', 'rice 1 + salmon 1 + edamame 1 + shoyu 1', [kcal(525), vnd(100000), 'enabled'], [withShoyu.kcal, withShoyu.price, withShoyu.addToCart]);

  await row(page, 'salmon').locator('[data-action="increment"]').click();
  const planBowl = await summary(page);
  write('06-salmon-plus.json', planBowl);
  await shot(page, '06-salmon-plus', planBowl);
  check('06', 'rice 1 + salmon 2 + edamame 1 + shoyu 1', [kcal(705), vnd(145000), 'enabled'], [planBowl.kcal, planBowl.price, planBowl.addToCart]);

  const quotes = {
    'rice 1 + salmon 1 + edamame 1': await quote([
      { ingredientId: id.rice, portions: 1 }, { ingredientId: id.salmon, portions: 1 }, { ingredientId: id.edamame, portions: 1 },
    ]),
    'rice 1 + salmon 2 + edamame 1': await quote([
      { ingredientId: id.rice, portions: 1 }, { ingredientId: id.salmon, portions: 2 }, { ingredientId: id.edamame, portions: 1 },
    ]),
    'rice 1 + salmon 1 + edamame 1 + shoyu 1': await quote([
      { ingredientId: id.rice, portions: 1 }, { ingredientId: id.salmon, portions: 1 }, { ingredientId: id.edamame, portions: 1 }, { ingredientId: id.shoyu, portions: 1 },
    ]),
    'rice 1 + salmon 2 + edamame 1 + shoyu 1': await quote([
      { ingredientId: id.rice, portions: 1 }, { ingredientId: id.salmon, portions: 2 }, { ingredientId: id.edamame, portions: 1 }, { ingredientId: id.shoyu, portions: 1 },
    ]),
  };
  write('06-api-quotes.json', quotes);
  check('06', 'POST /bowls/quote, shoyu bowl', { status: 200, body: '{"ok":true,"kcal":525,"priceVnd":100000}' }, quotes['rice 1 + salmon 1 + edamame 1 + shoyu 1']);
  check('06', 'POST /bowls/quote, plan bowl', { status: 200, body: '{"ok":true,"kcal":705,"priceVnd":145000}' }, quotes['rice 1 + salmon 2 + edamame 1 + shoyu 1']);
  check('06', 'POST /bowls/quote, no sauce (the plan\'s 480 kcal bowl)', { status: 200, body: '{"ok":false,"violations":[{"code":"TOO_FEW","category":"SAUCE","count":0,"min":1}]}' }, quotes['rice 1 + salmon 1 + edamame 1']);
  check('06', 'POST /bowls/quote, no sauce, salmon 2 (the plan\'s 660 kcal bowl)', { status: 200, body: '{"ok":false,"violations":[{"code":"TOO_FEW","category":"SAUCE","count":0,"min":1}]}' }, quotes['rice 1 + salmon 2 + edamame 1']);

  await page.locator('[data-testid="bowl-summary"] [data-action="add-to-cart"]').click();
  await page.waitForURL(`${web}/cart`);
  await page.locator('[data-testid="cart-line"]').first().waitFor();
  const added = await cart(page);
  write('07-cart.json', added);
  await shot(page, '07-cart', added);
  check('07', 'URL after Add to cart', `${web}/cart`, page.url());
  check('07', 'one line with 705 kcal and 145,000 ₫', [{ kcal: kcal(705), price: vnd(145000) }], added.lines.map(({ kcal: k, price }) => ({ kcal: k, price })));
  check('07', 'cart-count', '1', added.count);

  await page.reload();
  await page.locator('[data-testid="cart-line"]').first().waitFor();
  const reloaded = await cart(page);
  const stored = await page.evaluate(() => localStorage.getItem('poke-cart'));
  const keys = await page.evaluate(() => Object.keys(localStorage));
  write('08-reload.json', reloaded);
  write('08-localStorage-poke-cart.json', stored);
  write('08-localStorage-keys.json', keys);
  await shot(page, '08-reload', reloaded);
  check('08', 'after reload: the same line and figures', added.lines, reloaded.lines);
  check('08', 'after reload: cart-count', '1', reloaded.count);
  check('08', 'stored cart: ids, portions and quantity only', JSON.stringify({
    state: { lines: [{ kind: 'CUSTOM_BOWL', selection: [
      { ingredientId: id.rice, portions: 1 }, { ingredientId: id.salmon, portions: 2 }, { ingredientId: id.edamame, portions: 1 }, { ingredientId: id.shoyu, portions: 1 },
    ].sort((a, b) => (a.ingredientId < b.ingredientId ? -1 : 1)), quantity: 1 }] },
    version: 1,
  }), stored);
  check('08', 'no figure in the stored cart', [], ['priceVnd', 'kcal', 'total', 'name', 'Vnd'].filter((word) => stored.includes(word)));

  await page.goto(`${web}/`);
  await page.locator('[data-slug="miso-soup"] [data-action="add-to-cart"]').click();
  check('09', 'cart-count after adding miso-soup on /', '2', await page.locator('[data-testid="cart-count"]').innerText());
  const menuCard = { slug: 'miso-soup', price: await page.locator('[data-slug="miso-soup"] [data-field="price"]').innerText() };
  await shot(page, '09-menu-after-add', { ...menuCard, cartCount: await page.locator('[data-testid="cart-count"]').innerText() });
  await page.goto(`${web}/cart`);
  await page.locator('[data-testid="cart-line"]').nth(1).waitFor();
  const twoLines = await cart(page);
  write('09-cart-two-lines.json', { ...twoLines, misoFromApi: miso });
  await shot(page, '09-cart-two-lines', twoLines);
  check('09', 'two lines: the bowl, then the side with its figures from GET /products', [
    { name: 'Custom bowl', kcal: kcal(705), price: vnd(145000) },
    { name: miso.nameEn, kcal: kcal(miso.kcal), price: vnd(miso.priceVnd) },
  ], twoLines.lines.map(({ name, kcal: k, price }) => ({ name, kcal: k, price })));
  check('09', 'subtotal = 145,000 + the side price from GET /products', vnd(145000 + miso.priceVnd), twoLines.subtotal);
  await page.reload();
  await page.locator('[data-testid="cart-line"]').nth(1).waitFor();
  const twoLinesReloaded = await cart(page);
  write('09-cart-two-lines-reloaded.json', twoLinesReloaded);
  write('09-localStorage-poke-cart.json', await page.evaluate(() => localStorage.getItem('poke-cart')));
  await shot(page, '09-cart-two-lines-reloaded', twoLinesReloaded);
  check('09', 'after reload: both lines and the subtotal', [twoLines.lines, twoLines.subtotal], [twoLinesReloaded.lines, twoLinesReloaded.subtotal]);

  await page.goto(`${web}/build`);
  await page.locator('[data-action="start-from"][data-slug="classic-salmon"]').click();
  const signature = await summary(page);
  write('10-start-from-classic-salmon.json', { builder: signature, product: classic });
  await shot(page, '10-start-from-classic-salmon', signature);
  check('10', 'Classic Salmon as a custom bowl', [kcal(843), vnd(169000)], [signature.kcal, signature.price]);
  await page.goto(`${web}/`);
  const card = page.locator('[data-slug="classic-salmon"]');
  const menuClassic = { kcal: await card.locator('[data-field="kcal"]').innerText(), price: await card.locator('[data-field="price"]').innerText() };
  await card.scrollIntoViewIfNeeded();
  await shot(page, '10-menu-classic-salmon', menuClassic);
  check('10', 'menu card of Classic Salmon (recorded next to the builder)', [kcal(843), vnd(159000)], [menuClassic.kcal, menuClassic.price]);

  check('all', 'no uncaught page error', [], errors);
  write('results.json', results);
  await browser.close();
  const failed = results.filter((each) => !each.pass);
  console.log(`${results.length - failed.length} of ${results.length} conditions pass`);
  process.exit(failed.length ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(2);
});
