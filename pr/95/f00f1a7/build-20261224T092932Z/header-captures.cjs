const path = require('node:path');
const { chromium } = require(path.join(process.env.REPO, 'node_modules/playwright'));

const out = '<captures-root>/captures';
const base = `http://localhost:${process.env.WEB_PORT}/`;

(async () => {
  const browser = await chromium.launch();
  try {
    for (const colorScheme of ['light', 'dark']) {
      for (const [width, height] of [[1440, 900], [390, 844]]) {
        for (const scale of [1, 2]) {
          const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme });
          const page = await context.newPage();
          await page.goto(base);
          await page.getByRole('banner').getByRole('link', { name: 'Poke Life', exact: true }).waitFor();
          await page.evaluate(() => document.fonts.ready.then(() => undefined));
          await page.waitForTimeout(500);
          const box = await page.getByRole('banner').boundingBox();
          const suffix = scale === 1 ? '' : '@2x';
          const file = `header-${width}-${colorScheme}${suffix}.png`;
          await page.screenshot({ path: path.join(out, file), clip: { x: 0, y: 0, width, height: Math.ceil(box.y + box.height) } });
          console.log(file, Math.ceil(box.height));
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
})();
