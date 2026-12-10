import { createRequire } from 'node:module';
const require = createRequire(`${process.cwd()}/package.json`);
const { chromium } = require('@playwright/test');
const [origin, out] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(`${origin}/`);
const cards = page.getByTestId('product-card');
await cards.first().waitFor();
for (const index of [0, 1]) await cards.nth(index).locator('[data-action="add-to-cart"]').click();
const header = page.getByRole('banner');
console.log(`cart link name: ${await header.getByRole('link', { name: /^Cart/ }).getAttribute('aria-live')} live, "${(await header.getByRole('link', { name: /^Cart/ }).textContent()).trim()}"`);
for (const [width, scheme] of [[390, 'light'], [1440, 'light'], [390, 'dark']]) {
  await page.emulateMedia({ colorScheme: scheme });
  await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const path = `${out}/captures/header-cart-2-${width}-${scheme}-en.png`;
  await header.screenshot({ path });
  const bubble = await page.getByTestId('cart-count').evaluate((element) => {
    const style = getComputedStyle(element);
    return `${element.textContent} on ${style.backgroundColor} in ${style.color}`;
  });
  console.log(`${path.split('/').pop()}: count ${bubble}`);
}
await browser.close();
