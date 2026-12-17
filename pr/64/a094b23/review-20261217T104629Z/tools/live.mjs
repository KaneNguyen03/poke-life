import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';

const [clone, base, label, outDir] = process.argv.slice(2);
const require = createRequire(clone + '/package.json');
const { chromium } = require('@playwright/test');
mkdirSync(`${outDir}/shots`, { recursive: true });

const browser = await chromium.launch();
const result = { label, shadows: {}, header: {}, shots: [] };

async function settle(page) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.evaluate(async () => {
    await document.fonts.ready;
    const waiting = [...document.images].filter((img) => !img.complete);
    await Promise.race([
      Promise.all(waiting.map((img) => new Promise((r) => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); }))),
      new Promise((r) => setTimeout(r, 8000)),
    ]);
  });
  await page.waitForTimeout(300);
}

const shadowOf = (page, selector) =>
  page.locator(selector).first().evaluate((el) => getComputedStyle(el).boxShadow);

for (const scheme of ['light', 'dark']) {
  const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(base + '/');
  await page.locator('[data-testid="product-card"]').first().waitFor();
  await settle(page);
  const bowl = '[data-testid="product-card"][class*="rounded-xl"]';
  const side = '[data-testid="product-card"][class*="rounded-lg"]';
  const s = {};
  s.canvas = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  s.bowlRest = await shadowOf(page, bowl);
  s.sideRest = await shadowOf(page, side);
  await page.locator(bowl).first().hover();
  await page.waitForTimeout(800);
  s.bowlHover = await shadowOf(page, bowl);
  await page.mouse.move(1, 899);
  await page.waitForTimeout(800);
  await page.locator(side).first().hover();
  await page.waitForTimeout(800);
  s.sideHover = await shadowOf(page, side);
  await page.mouse.move(1, 899);
  await page.waitForTimeout(800);
  writeFileSync(`${outDir}/partial-${label}-${scheme}.json`, JSON.stringify(s));
  s.plainCard = await page.evaluate((cls) => {
    const el = document.createElement('div');
    el.className = cls;
    el.textContent = 'probe';
    document.querySelector('main').append(el);
    const v = getComputedStyle(el).boxShadow;
    el.remove();
    return v;
  }, label.startsWith('main') ?'rounded-xl bg-surface shadow-md' : 'rounded-xl bg-surface shadow-(--shadow-md)');
  if (scheme === 'dark') {
    const card = await page.locator(bowl).first().evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + window.scrollX, y: r.top + window.scrollY, width: r.width, height: r.height };
    });
    const clip = { x: Math.max(0, Math.round(card.x) - 60), y: Math.max(0, Math.round(card.y) - 150), width: Math.min(1440, Math.round(card.width) * 2 + 140), height: Math.round(card.height) + 220 };
    result.darkClip = clip;
    result.darkCard = card;
    await page.screenshot({ path: `${outDir}/shots/menu-cards-dark-${label}.png`, clip, fullPage: true });
  }
  await page.goto(base + '/');
  await settle(page);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(400);
  s.skipLink = await page.evaluate(() => {
    const a = document.querySelector('a[href="#main"]');
    return { focused: document.activeElement === a, boxShadow: getComputedStyle(a).boxShadow };
  });
  await page.goto(base + '/login');
  await page.locator('section h1').first().waitFor();
  await settle(page);
  s.signInCard = await page.locator('section:has(> h1)').first().evaluate((el) => ({ classes: el.className, boxShadow: getComputedStyle(el).boxShadow }));
  result.shadows[scheme] = s;
  await ctx.close();
}

async function fillCart(page) {
  await page.goto(base + '/');
  await page.locator('[data-testid="product-card"]').first().waitFor();
  const adds = page.locator('[data-testid="product-card"][data-available="true"] [data-action="add-to-cart"]');
  await adds.nth(0).click();
  await adds.nth(3).click();
  await adds.nth(3).click();
  await page.waitForTimeout(300);
}

for (const scheme of ['light', 'dark']) {
  for (const width of [390, 1440]) {
    const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    for (const [name, path] of [['menu', '/'], ['build', '/build'], ['login', '/login'], ['cart-empty', '/cart'], ['cart', '/cart']]) {
      if (name === 'cart') await fillCart(page);
      await page.goto(base + path);
      await page.setViewportSize({ width, height: 900 });
      await page.locator('main h1, main h2').first().waitFor();
      await settle(page);
      const tall = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width, height: Math.min(tall, 9000) });
      await settle(page);
      const pending = await page.evaluate(() => [...document.images].filter((img) => !img.complete).length);
      result.pending = { ...(result.pending ?? {}), [`${name}-${scheme}-${width}`]: pending };
      await page.mouse.move(0, 0);
      const file = `${outDir}/shots/${name}-${scheme}-${width}-${label}.png`;
      await page.screenshot({ path: file, fullPage: true });
      result.shots.push(file);
      if (scheme === 'dark') {
        await page.addStyleTag({ content: '*, *::before, *::after { box-shadow: none !important; }' });
        await page.waitForTimeout(100);
        await page.screenshot({ path: file.replace('.png', '-noshadow.png'), fullPage: true });
      }
    }
    await ctx.close();
  }
}

{
  const ctx = await browser.newContext({ colorScheme: 'light', viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(base + '/');
  await page.getByRole('button', { name: 'Try the demo' }).click();
  await page.getByTestId('current-user').waitFor();
  for (const width of [1199, 1200, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.waitForTimeout(300);
    result.header[width] = await page.evaluate(() => {
      const items = [...document.querySelectorAll('header a, header button, header [data-testid="current-user"]')].filter((e) => e.getBoundingClientRect().width > 1);
      const mids = items.map((e) => { const r = e.getBoundingClientRect(); return Math.round((r.top + r.bottom) / 2); });
      return { headerHeight: Math.round(document.querySelector('header').getBoundingClientRect().height), rows: [...new Set(mids.map((m) => Math.round(m / 8)))].length, mids };
    });
  }
  await ctx.close();
}

await browser.close();
writeFileSync(`${outDir}/live-${label}.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify({ shadows: result.shadows, header: result.header, darkClip: result.darkClip }, null, 1));
