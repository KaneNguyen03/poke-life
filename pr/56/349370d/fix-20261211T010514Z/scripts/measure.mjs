import { createRequire } from 'node:module';
const require = createRequire(`${process.cwd()}/package.json`);
const { chromium } = require('@playwright/test');
const [origin] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(`${origin}/`);
await page.getByTestId('product-card').first().waitFor();
for (const lang of ['en', 'vi']) {
  await page.getByRole('banner').locator(`button[lang="${lang}"]`).click();
  await page.evaluate(() => document.fonts.ready);
  const m = await page.evaluate(() => {
    const inner = document.querySelector('header > div');
    const style = getComputedStyle(inner);
    const left = inner.getBoundingClientRect().left + parseFloat(style.paddingLeft);
    const brand = inner.firstElementChild;
    const brandRight = Math.max(...[...brand.querySelectorAll('a, span, svg')].map((e) => e.getBoundingClientRect().right));
    const cart = document.querySelector('header a[href="/cart"]').getBoundingClientRect();
    const nav = document.querySelector('header nav');
    const links = [...nav.children].map((e) => `${e.textContent.trim()} ${e.getBoundingClientRect().width.toFixed(1)}`);
    return { brandContent: brandRight - left, cart: cart.width, links, innerContent: inner.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) };
  });
  console.log(lang, JSON.stringify(m), `need ${(m.brandContent + 10 + m.cart).toFixed(1)}px = ${((m.brandContent + 10 + m.cart) / 16).toFixed(3)}rem`);
}
await browser.close();
