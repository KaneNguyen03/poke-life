import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(`${process.cwd()}/package.json`);
const { chromium } = require('@playwright/test');
const [origin, out] = process.argv.slice(2);
const password = /^DEV_ACCOUNT_PASSWORD=(.*)$/m.exec(readFileSync('.env.example', 'utf8'))?.[1]?.trim();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(`${origin}/login`);
await page.getByLabel('Email').fill('customer@dev.poke');
await page.getByLabel('Password').fill(password);
await page.locator('main').getByRole('button', { name: 'Sign in' }).click();
await page.getByTestId('current-user').waitFor();
await page.goto(`${origin}/`);
await page.getByTestId('product-card').first().waitFor();
const files = [];
for (const lang of ['en', 'vi']) {
  await page.getByRole('banner').locator(`button[lang="${lang}"]`).click();
  for (const width of [1100, 1200, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.mouse.move(0, 899);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(200);
    const path = `${out}/header-signed-in-${lang}-${width}.png`;
    await page.getByRole('banner').screenshot({ path });
    files.push(path);
  }
}
console.log(files.join(' '));
await browser.close();
