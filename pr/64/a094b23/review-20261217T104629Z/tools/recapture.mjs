import { createRequire } from 'node:module';

// usage: recapture.mjs <clone> <base> <label> <outDir>: /build at 1440 px, light and dark, twice
const [clone, base, label, outDir] = process.argv.slice(2);
const require = createRequire(clone + '/package.json');
const { chromium } = require('@playwright/test');
const browser = await chromium.launch();
for (const round of [1, 2]) {
  for (const scheme of ['light', 'dark']) {
    const page = await browser.newPage({ colorScheme: scheme, viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    await page.goto(base + '/build');
    await page.locator('main h1, main h2').first().waitFor();
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const tall = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: 1440, height: Math.min(tall, 9000) });
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(1500);
    await page.mouse.move(0, 0);
    await page.screenshot({ path: `${outDir}/build-${scheme}-1440-${label}-r${round}.png`, fullPage: true });
    await page.close();
  }
}
await browser.close();
