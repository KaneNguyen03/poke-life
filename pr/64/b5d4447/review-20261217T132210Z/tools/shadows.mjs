import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

// usage: shadows.mjs <clone> <base> <outFile>: computed box-shadow of a bowl card (rest, hovered) and
// the sign-in card, light and dark, at 1440 px
const [clone, base, outFile] = process.argv.slice(2);
const require = createRequire(clone + '/package.json');
const { chromium } = require('@playwright/test');
const browser = await chromium.launch();
const out = {};
const strip = (s) => s.replace(/rgba\(0, 0, 0, 0\) 0px 0px 0px 0px(, )?/g, '').replace(/, $/, '');
for (const scheme of ['light', 'dark']) {
  const page = await browser.newPage({ colorScheme: scheme, viewport: { width: 1440, height: 900 } });
  await page.goto(base + '/');
  const bowl = page.locator('[data-testid="product-card"][class*="rounded-xl"]').first();
  await bowl.waitFor();
  await page.waitForTimeout(500);
  const rest = strip(await bowl.evaluate((e) => getComputedStyle(e).boxShadow));
  await bowl.hover();
  await page.waitForTimeout(800);
  const hover = strip(await bowl.evaluate((e) => getComputedStyle(e).boxShadow));
  await page.goto(base + '/login');
  const card = page.locator('section:has(> h1)').first();
  await card.waitFor();
  const signIn = strip(await card.evaluate((e) => getComputedStyle(e).boxShadow));
  out[scheme] = { bowlRest: rest, bowlHover: hover, signInCard: signIn };
  await page.close();
}
await browser.close();
writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
