const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');

const [web, api, log] = process.argv.slice(2);
const FULL = 'Your cart is full: 20 different items at most. Remove one to add another.';
const results = [];

function check(step, condition, expected, actual) {
  const pass = JSON.stringify(expected) === JSON.stringify(actual);
  results.push({ step, condition, expected, actual, pass });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${step} ${condition}: expected ${JSON.stringify(expected)} actual ${JSON.stringify(actual)}`);
}

const write = (name, value) =>
  fs.writeFileSync(path.join(log, name), typeof value === 'string' ? value : `${JSON.stringify(value, null, 2)}\n`);

async function shot(page, name, observed) {
  await page.screenshot({ path: path.join(log, `${name}.png`), fullPage: true });
  write(`${name}.png.txt`, `What ${name}.png shows, read from the page when it was taken:\n${JSON.stringify(observed, null, 2)}\n`);
}

const storedLines = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('poke-cart') ?? '{"state":{"lines":[]}}').state.lines);
const cartCount = (page) => page.locator('[data-testid="cart-count"]').innerText();

async function summaryButton(page) {
  const box = page.locator('[data-testid="bowl-summary"]');
  const notice = box.locator('[data-field="cart-full"]');
  return {
    addToCart: (await box.locator('[data-action="add-to-cart"]').isDisabled()) ? 'disabled' : 'enabled',
    notice: (await notice.count()) ? await notice.innerText() : null,
    price: (await box.locator('[data-field="price"]').count()) ? await box.locator('[data-field="price"]').innerText() : null,
  };
}

async function build(page, slugs) {
  await page.goto(`${web}/build`);
  await page.locator('li[data-slug="rice"]').waitFor();
  for (const slug of slugs) await page.locator(`li[data-slug="${slug}"] [data-action="add"]`).click();
}

async function card(page, slug) {
  const element = page.locator(`[data-slug="${slug}"]`);
  const notice = element.locator('[data-field="cart-full"]');
  return {
    addToCart: (await element.locator('[data-action="add-to-cart"]').isDisabled()) ? 'disabled' : 'enabled',
    notice: (await notice.count()) ? await notice.innerText() : null,
  };
}

(async () => {
  const ingredients = await (await fetch(`${api}/api/v1/ingredients`)).json();
  const products = await (await fetch(`${api}/api/v1/products`)).json();
  const id = Object.fromEntries(ingredients.map((each) => [each.slug, each.id]));
  const browser = await chromium.launch();
  const errors = [];

  const context = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 1000 } });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto(`${web}/`);
  const productSlugs = products.map((each) => each.slug).filter((slug) => slug !== 'gyoza');
  for (const slug of productSlugs) await page.locator(`[data-slug="${slug}"] [data-action="add-to-cart"]`).click();
  const bowls = [
    ['rice', 'salmon'], ['rice', 'tuna'], ['rice', 'shrimp'], ['rice', 'tofu'], ['rice', 'teriyaki-chicken'],
    ['brown-rice', 'salmon'], ['brown-rice', 'tuna'], ['brown-rice', 'shrimp'], ['brown-rice', 'tofu'],
    ['brown-rice', 'teriyaki-chicken'], ['mixed-greens', 'salmon'],
  ];
  for (const [base, protein] of bowls) {
    await build(page, [base, protein, 'shoyu']);
    await page.locator('[data-testid="bowl-summary"] [data-action="add-to-cart"]').click();
    await page.waitForURL(`${web}/cart`);
  }
  check('S1-01', 'lines stored after 9 menu items and 11 bowls added through the UI', 20, (await storedLines(page)).length);

  await build(page, ['mixed-greens', 'tuna', 'shoyu']);
  const refused = await summaryButton(page);
  await shot(page, 'S1-02-builder-21st-refused', refused);
  check('S1-02', 'builder, a 21st distinct bowl: Add to cart and the notice', { addToCart: 'disabled', notice: FULL }, { addToCart: refused.addToCart, notice: refused.notice });

  await build(page, ['rice', 'salmon', 'shoyu']);
  const again = await summaryButton(page);
  check('S1-03', 'builder, a bowl already in the full cart', { addToCart: 'enabled', notice: null }, { addToCart: again.addToCart, notice: again.notice });
  await page.locator('[data-testid="bowl-summary"] [data-action="add-to-cart"]').click();
  await page.waitForURL(`${web}/cart`);
  const afterRaise = await storedLines(page);
  check('S1-04', 'after adding it again: still 20 lines, that bowl at quantity 2', [20, 2], [
    afterRaise.length,
    afterRaise.find((line) => line.kind === 'CUSTOM_BOWL' && line.selection.length === 3 &&
      line.selection.some((item) => item.ingredientId === id.rice) &&
      line.selection.some((item) => item.ingredientId === id.salmon))?.quantity,
  ]);

  await page.goto(`${web}/`);
  await page.locator('[data-slug="gyoza"]').waitFor();
  const gyoza = await card(page, 'gyoza');
  const miso = await card(page, 'miso-soup');
  await page.locator('[data-slug="gyoza"]').scrollIntoViewIfNeeded();
  await shot(page, 'S1-05-menu-21st-refused', { gyoza, miso, cartCount: await cartCount(page) });
  check('S1-05', 'menu card of a 21st product (gyoza)', { addToCart: 'disabled', notice: FULL }, gyoza);
  check('S1-06', 'menu card of a product already in the cart (miso soup)', { addToCart: 'enabled', notice: null }, miso);
  check('S1-07', 'cart-line elements on /cart', 20, await page.goto(`${web}/cart`).then(() => page.locator('[data-testid="cart-line"]').first().waitFor()).then(() => page.locator('[data-testid="cart-line"]').count()));
  await context.close();

  const hand = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 1000 } });
  const handPage = await hand.newPage();
  handPage.on('pageerror', (error) => errors.push(error.message));
  const combos = [];
  for (const base of ['rice', 'brown-rice', 'mixed-greens'])
    for (const protein of ['salmon', 'tuna', 'shrimp', 'tofu', 'teriyaki-chicken'])
      for (const sauce of ['shoyu', 'ponzu']) combos.push([base, protein, sauce]);
  const written = combos.slice(0, 25).map((slugs) => ({
    kind: 'CUSTOM_BOWL',
    selection: slugs.map((slug) => ({ ingredientId: id[slug], portions: 1 })).sort((a, b) => (a.ingredientId < b.ingredientId ? -1 : 1)),
    quantity: 1,
  }));
  await handPage.goto(`${web}/`);
  await handPage.evaluate((value) => localStorage.setItem('poke-cart', value), JSON.stringify({ state: { lines: written }, version: 1 }));
  write('H-01-hand-written-poke-cart.json', JSON.stringify({ state: { lines: written }, version: 1 }));
  await handPage.goto(`${web}/cart`);
  await handPage.locator('[data-testid="cart-line"]').first().waitFor();
  const shown = await handPage.locator('[data-testid="cart-line"]').count();
  const handCount = await cartCount(handPage);
  await shot(handPage, 'H-02-25-lines-load-as-20', { cartLines: shown, cartCount: handCount });
  check('H-02', 'a hand-written 25-line key: cart lines shown, Cart (n)', [20, '20'], [shown, handCount]);
  await handPage.locator('[data-testid="cart-line"]').first().locator('[data-action="increment"]').click();
  const rewritten = await storedLines(handPage);
  check('H-03', 'after the next change the key holds the first 20 lines', [20, written.slice(0, 20).map((line) => JSON.stringify(line.selection))], [rewritten.length, rewritten.map((line) => JSON.stringify(line.selection))]);
  await hand.close();

  const tabs = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 1000 } });
  const tabA = await tabs.newPage();
  const tabB = await tabs.newPage();
  for (const tab of [tabA, tabB]) tab.on('pageerror', (error) => errors.push(error.message));
  await build(tabA, ['rice', 'salmon', 'edamame', 'shoyu']);
  await tabA.locator('li[data-slug="salmon"] [data-action="increment"]').click();
  await tabA.locator('[data-testid="bowl-summary"] [data-action="add-to-cart"]').click();
  await tabA.waitForURL(`${web}/cart`);
  await tabB.goto(`${web}/`);
  await tabB.locator('[data-slug="miso-soup"]').waitFor();
  check('T-01', 'tab B opened after the bowl was added: Cart (n)', '1', await cartCount(tabB));
  await tabA.locator('[data-testid="cart-line"] [data-action="remove"]').click();
  await tabB.waitForFunction(() => document.querySelector('[data-testid="cart-count"]')?.textContent === '0', null, { timeout: 5000 }).catch(() => undefined);
  const bCountAfterRemove = await cartCount(tabB);
  await shot(tabB, 'T-02-tab-b-after-tab-a-removed', { tabBCartCount: bCountAfterRemove });
  check('T-02', "tab B's Cart (n) after tab A removed the bowl, before tab B writes", '0', bCountAfterRemove);
  await tabB.locator('[data-slug="miso-soup"] [data-action="add-to-cart"]').click();
  const merged = await storedLines(tabB);
  write('T-03-poke-cart-after-tab-b-added-miso.json', merged);
  await tabA.reload();
  await tabA.locator('[data-testid="cart-line"]').first().waitFor();
  const aLines = await tabA.locator('[data-testid="cart-line"] [data-field="name"]').allInnerTexts();
  await shot(tabA, 'T-03-tab-a-after-reload', { tabALines: aLines });
  check('T-03', 'stored lines after stale tab B adds miso: only miso, the removed bowl not written back', [{ kind: 'PRODUCT', productId: products.find((each) => each.slug === 'miso-soup').id, quantity: 1 }], merged);
  check('T-04', 'tab A after a reload', ['Miso soup'], aLines);
  await tabs.close();

  check('all', 'no uncaught page error', [], errors);
  write('fix-results.json', results);
  await browser.close();
  const failed = results.filter((each) => !each.pass);
  console.log(`${results.length - failed.length} of ${results.length} conditions pass`);
  process.exit(failed.length ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(2);
});
