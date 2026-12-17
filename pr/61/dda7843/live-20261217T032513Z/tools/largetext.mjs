import { createRequire } from 'node:module';
const require = createRequire(`${process.env.REPO}/package.json`);
const { chromium } = require('playwright');

const base = process.env.WEB;
const widths = [320, 340, 360, 375, 390];
const sizes = ['100%', '150%', '175%', '200%'];
const langs = ['en', 'vi'];

function probe() {
  const vw = window.innerWidth;
  const over = document.documentElement.scrollWidth - vw;
  if (over <= 0) return { over: 0, culprits: [] };
  const culprits = [...document.querySelectorAll('main *, header *')]
    .filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.right > vw + 0.5;
    })
    .filter((el, _, all) => !all.some((other) => other !== el && el.contains(other)))
    .slice(0, 4)
    .map((el) => `${el.tagName.toLowerCase()}${el.dataset.slug ? '[' + el.dataset.slug + ']' : ''}.${String(el.className).split(' ').slice(0, 3).join('.')} "${el.textContent.trim().slice(0, 20)}" right=${Math.round(el.getBoundingClientRect().right)}`);
  return { over, culprits };
}

async function sweep(page, label) {
  const rows = [];
  for (const lang of langs) {
    const current = await page.locator('html').getAttribute('lang');
    if (current !== lang) await page.getByRole('banner').getByRole('button', { name: lang, exact: true }).click();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      for (const size of sizes) {
        await page.evaluate((s) => { document.documentElement.style.fontSize = s; }, size);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        rows.push({ page: label, lang, width, size, ...(await page.evaluate(probe)) });
      }
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    }
  }
  return rows;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
const signedIn = process.env.SIGNED_IN === '1';
await page.goto(base + '/');
if (signedIn) {
  await page.getByRole('button', { name: 'Try the demo' }).click();
  await page.getByTestId('current-user').waitFor();
}
await page.getByTestId('product-card').first().waitFor();
let rows = await sweep(page, '/');
await page.getByRole('banner').getByRole('button', { name: 'en', exact: true }).click();
await page.setViewportSize({ width: 1280, height: 800 });
await page.goto(base + '/build');
const add = (slug) => page.locator(`li[data-slug="${slug}"] [data-action=add]`).click();
const more = (slug) => page.locator(`li[data-slug="${slug}"] [data-action=increment]`).click();
for (const slug of ['brown-rice', 'salmon', 'edamame', 'avocado', 'cucumber', 'spicy-mayo', 'crispy-onion']) await add(slug);
await more('salmon');
await more('cucumber');
await more('cucumber');
rows = rows.concat(await sweep(page, '/build'));
await page.getByRole('banner').getByRole('button', { name: 'en', exact: true }).click();
await page.setViewportSize({ width: 1280, height: 800 });
await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
await page.waitForURL('**/cart');
await page.goto(base + '/');
await page.getByRole('button', { name: 'Add to cart: Classic Salmon' }).click();
await page.goto(base + '/cart');
await page.getByTestId('cart-line').first().waitFor();
rows = rows.concat(await sweep(page, '/cart'));
await browser.close();
for (const row of rows) console.log(JSON.stringify({ signedIn, ...row }));
