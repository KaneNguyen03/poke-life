import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(`${process.cwd()}/package.json`);
const { chromium } = require('@playwright/test');
const [origin] = process.argv.slice(2);
const password = /^DEV_ACCOUNT_PASSWORD=(.*)$/m.exec(readFileSync('.env.example', 'utf8'))?.[1]?.trim();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const need = () => page.evaluate(() => {
  const inner = document.querySelector('header > div');
  const kids = [...inner.children];
  const saved = kids.map((k) => k.getAttribute('style'));
  kids.forEach((k) => { k.style.flex = 'none'; k.style.flexBasis = 'auto'; k.style.flexWrap = 'nowrap'; });
  const nav = inner.querySelector('nav');
  const widths = kids.map((k) => k.getBoundingClientRect().width);
  kids.forEach((k, i) => (saved[i] === null ? k.removeAttribute('style') : k.setAttribute('style', saved[i])));
  const gap = parseFloat(getComputedStyle(inner).columnGap);
  const content = inner.clientWidth - parseFloat(getComputedStyle(inner).paddingLeft) - parseFloat(getComputedStyle(inner).paddingRight);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1);
  return `children ${widths.map((w) => w.toFixed(0)).join(' + ')} + gaps = ${total.toFixed(0)}px = ${(total / 16).toFixed(2)}rem; row has ${content}px = ${(content / 16).toFixed(2)}rem${nav ? '' : ' (no nav)'}`;
});
for (const state of ['signed-out', 'signed-in']) {
  if (state === 'signed-in') {
    await page.goto(`${origin}/login`);
    await page.getByLabel('Email').fill('customer@dev.poke');
    await page.getByLabel('Password').fill(password);
    await page.locator('main').getByRole('button', { name: 'Sign in' }).click();
    await page.getByTestId('current-user').waitFor();
  }
  await page.goto(`${origin}/`);
  await page.getByTestId('product-card').first().waitFor();
  for (const lang of ['en', 'vi']) {
    await page.getByRole('banner').locator(`button[lang="${lang}"]`).click();
    await page.evaluate(() => document.fonts.ready);
    console.log(`${state} ${lang} at 1440: ${await need()}`);
  }
  await page.getByRole('banner').locator('button[lang="en"]').click();
}
await browser.close();
