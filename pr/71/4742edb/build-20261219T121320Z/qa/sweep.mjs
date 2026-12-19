import { chromium } from '<repo>/node_modules/playwright/index.mjs';

const [base] = process.argv.slice(2);
const WIDTHS = [320, 340, 360, 375, 390];
const SIZES = ['100%', '150%', '175%', '200%'];
const browser = await chromium.launch();
const results = [];

const overflow = (page, scope) =>
  page.evaluate((selector) => {
    const root = selector === 'page' ? document.querySelector('main') : document.querySelector(selector);
    const limit = selector === 'page' ? innerWidth : root.getBoundingClientRect().right;
    const out = [];
    for (const element of root.querySelectorAll('*')) {
      if (element.closest('thead')) continue;
      const box = element.getBoundingClientRect();
      if (box.width > 0 && box.right > limit + 0.5)
        out.push(`${element.tagName.toLowerCase()}${element.className && typeof element.className === 'string' ? '' : ''} "${(element.textContent ?? '').trim().slice(0, 24)}" +${Math.round(box.right - limit)}px`);
    }
    for (const card of root.querySelectorAll('tr[data-ingredient], li[data-product]')) {
      const edge = card.getBoundingClientRect().right;
      for (const element of card.querySelectorAll('*')) {
        const box = element.getBoundingClientRect();
        if (box.width > 0 && box.right > edge + 0.5)
          out.push(`in ${card.getAttribute('data-ingredient') ?? card.getAttribute('data-product')}: ${element.tagName.toLowerCase()} "${(element.textContent ?? '').trim().slice(0, 24)}" +${Math.round(box.right - edge)}px`);
      }
    }
    const sideways = document.documentElement.scrollWidth - innerWidth;
    const dialogSideways = selector === 'page' ? 0 : root.scrollWidth - root.clientWidth;
    return { sideways, dialogSideways, out: out.slice(0, 4), count: out.length };
  }, scope);

for (const locale of ['en', 'vi']) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(`${base}/admin/login`);
  await page.getByLabel('Email').fill('admin@dev.poke');
  await page.getByLabel('Password').fill('poke-dev-password');
  await page.getByRole('button', { name: 'Sign in' }).last().click();
  await page.waitForURL(/\/admin$/);
  if (locale === 'vi') await page.getByRole('group').getByRole('button', { name: 'VI' }).click();
  await page.goto(`${base}/admin/catalog`);
  await page.locator('tr[data-ingredient]').first().waitFor();
  for (const view of ['page', 'recipe', 'product', 'ingredient']) {
    if (view === 'recipe') {
      await page.locator('li[data-product="classic-salmon"] button').nth(1).click();
      await page.locator('dialog[open]').waitFor();
    }
    if (view === 'ingredient') {
      await page.keyboard.press('Escape');
      await page.locator('section h3 + button').nth(0).click();
      await page.locator('dialog[open]').waitFor();
    }
    if (view === 'product') {
      await page.keyboard.press('Escape');
      await page.locator('section h3 + button').nth(1).click();
      await page.locator('dialog[open]').waitFor();
    }
    for (const width of WIDTHS)
      for (const size of SIZES) {
        await page.setViewportSize({ width, height: 844 });
        await page.evaluate((value) => {
          document.documentElement.style.fontSize = value;
        }, size);
        await page.waitForTimeout(60);
        const measured = await overflow(page, view === 'page' ? 'page' : 'dialog[open]');
        results.push({ locale, view, width, size, ...measured });
      }
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '';
    });
  }
  await context.close();
}
await browser.close();
const failing = results.filter((row) => row.sideways > 0 || row.dialogSideways > 0 || row.count > 0);
console.log(`cells measured: ${results.length}, failing: ${failing.length}`);
for (const row of failing) console.log(JSON.stringify(row));
