import { capture, chromium, pageMetrics, setLang, setState, step } from './lib.mjs';

const BASE = process.env.BASE;
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: BASE, reducedMotion: 'reduce' });
const page = await context.newPage();

async function solidsAndSmall() {
  const out = {};
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.waitForTimeout(80);
    const m = await pageMetrics(page);
    out[scheme] = { solid: m.solid.filter((s) => s.pressed !== 'true').map((s) => s.name), small: m.small };
  }
  await page.emulateMedia({ colorScheme: 'light' });
  return out;
}

await page.goto('/build');
await step('01-reference-bowl', async () => {
  const add = (slug) => page.locator(`li[data-slug="${slug}"] [data-action="add"]`).click();
  const more = (slug) => page.locator(`li[data-slug="${slug}"] [data-action="increment"]`).click();
  await page.locator('[data-category]').first().waitFor();
  for (const s of ['brown-rice', 'salmon']) await add(s);
  await more('salmon');
  for (const s of ['edamame', 'avocado', 'cucumber']) await add(s);
  await more('cucumber');
  await more('cucumber');
  for (const s of ['spicy-mayo', 'crispy-onion']) await add(s);
  const s = page.getByTestId('bowl-summary');
  const cucumber = page.locator('li[data-slug="cucumber"]');
  return {
    kcal: await s.locator('[data-field="kcal"]').textContent(),
    price: await s.locator('[data-field="price"]').textContent(),
    cucumberPlusDisabled: await cucumber.locator('[data-action="increment"]').isDisabled(),
    maxPill: await cucumber.getByText('Max 3', { exact: true }).isVisible(),
    at390: await solidsAndSmall(),
  };
});

await step('02-builder-1440-S3', async () => {
  await setState(page, { width: 1440, scheme: 'light', lang: 'en' });
  const lede = await page.locator('main p').first().evaluate((p) => {
    const cs = getComputedStyle(p);
    const r = p.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(p);
    const lines = new Set([...range.getClientRects()].map((x) => Math.round(x.top))).size;
    const prose = getComputedStyle(document.documentElement).getPropertyValue('--container-prose').trim();
    return { maxWidth: cs.maxWidth, width: Math.round(r.width), lines, prose, rootFont: getComputedStyle(document.documentElement).fontSize, text: p.textContent };
  });
  const button = await page.getByTestId('bowl-summary').locator('[data-action="add-to-cart"]').evaluate((b) => ({
    cls: [...b.classList].filter((c) => c.startsWith('icon-')),
    mask: getComputedStyle(b, '::before').maskImage.slice(0, 160),
  }));
  await capture(page, 'build-1440-light-en');
  return { lede, button };
});

await step('03-cart-two-lines', async () => {
  await setState(page, { width: 390, scheme: 'light', lang: 'en' });
  await page.getByTestId('bowl-summary').getByRole('button', { name: 'Add to cart', exact: true }).click();
  await page.waitForURL('**/cart');
  await page.goto('/');
  await page.locator('[data-slug="classic-salmon"] [data-action="add-to-cart"]').click();
  const menu = await solidsAndSmall();
  await page.goto('/cart');
  await page.getByTestId('cart-line').nth(1).waitFor();
  const lines = await page.getByTestId('cart-line').evaluateAll((ls) =>
    ls.map((l) => `${l.querySelector('[data-field="name"]').textContent} | ${l.querySelector('[data-field="price"]')?.textContent}`),
  );
  const cart = await solidsAndSmall();
  const emptyPanel = null;
  return { count: await page.getByTestId('cart-count').textContent(), lines, subtotal: await page.getByTestId('cart-subtotal').textContent(), menu, cart, emptyPanel };
});

await step('04-captures', async () => {
  await setState(page, { width: 1440, scheme: 'dark', lang: 'vi' });
  await capture(page, 'cart-1440-dark-vi');
  await page.goto('/');
  await page.getByRole('button', { name: 'Thử bản demo' }).or(page.getByRole('button', { name: 'Try the demo' })).first().waitFor();
  await setState(page, { width: 390, scheme: 'light', lang: 'vi' });
  await capture(page, 'menu-390-light-vi');
  await setState(page, { width: 1440, scheme: 'dark', lang: 'en' });
  await capture(page, 'menu-1440-dark-en');
  await setState(page, { width: 390, scheme: 'light', lang: 'en' });
  return 'ok';
});

await browser.close();
