import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const [root, base, label, outDir, plainClass] = process.argv.slice(2);
const { chromium } = createRequire(`${root}/package.json`)('@playwright/test');
const browser = await chromium.launch();
const result = { label, plainClass, schemes: {} };
const shadowOf = (page, selector) =>
  page.locator(selector).first().evaluate((element) => getComputedStyle(element).boxShadow);
for (const scheme of ['light', 'dark']) {
  const context = await browser.newContext({ colorScheme: scheme, viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(`${base}/`);
  const bowl = '.motion-lift.rounded-xl';
  const side = '.motion-lift.rounded-lg';
  await page.locator(side).first().waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const row = {
    tokenMd: await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--shadow-md').trim()),
    bowlCard: await shadowOf(page, bowl),
    sideCard: await shadowOf(page, side),
  };
  row.plainCard = await page.evaluate((classes) => {
    const card = document.createElement('div');
    card.className = classes;
    card.textContent = 'plain card';
    document.querySelector('main').append(card);
    const shadow = getComputedStyle(card).boxShadow;
    card.remove();
    return shadow;
  }, plainClass);
  await page.locator(bowl).first().hover();
  row.bowlCardHovered = await shadowOf(page, bowl);
  await page.mouse.move(0, 0);
  if (scheme === 'dark') {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      const cards = page.locator(`${bowl}, ${side}`);
      const boxes = [];
      for (let index = 0; index < (width === 1440 ? 3 : 2); index += 1) {
        await cards.nth(index).scrollIntoViewIfNeeded();
      }
      await cards.first().scrollIntoViewIfNeeded();
      const scrollY = await page.evaluate(() => window.scrollY);
      for (let index = 0; index < (width === 1440 ? 3 : 2); index += 1) {
        const box = await cards.nth(index).boundingBox();
        boxes.push({ ...box, y: box.y + scrollY });
      }
      const pad = 48;
      const left = Math.max(0, Math.min(...boxes.map((b) => b.x)) - pad);
      const top = Math.max(0, Math.min(...boxes.map((b) => b.y)) - 150);
      const right = Math.min(width, Math.max(...boxes.map((b) => b.x + b.width)) + pad);
      const bottom = Math.max(...boxes.map((b) => b.y + b.height)) + pad;
      await page.screenshot({ fullPage: true, path: `${outDir}/${label}-dark-${width}.png`, clip: { x: left, y: top, width: right - left, height: bottom - top } });
    }
  }
  result.schemes[scheme] = row;
  await context.close();
}
await browser.close();
writeFileSync(`${outDir}/../live/${label}.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
