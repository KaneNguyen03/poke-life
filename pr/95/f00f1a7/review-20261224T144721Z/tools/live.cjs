const fs = require('fs');
const path = require('path');
const [clone, base, art] = process.argv.slice(2);
const { chromium } = require(path.join(clone, 'node_modules/playwright'));
(async () => {
  const browser = await chromium.launch();
  const out = {};
  for (const colorScheme of ['light', 'dark']) for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 1, colorScheme });
    const page = await context.newPage();
    await page.goto(base + '/');
    const link = page.getByRole('banner').getByRole('link', { name: 'Poke Life', exact: true });
    await link.waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    out[`${colorScheme} ${width}`] = await link.evaluate((a) => {
      const m = a.previousElementSibling; const b = m.getBoundingClientRect();
      const s = (sel) => { const e = m.querySelector(sel); return e ? getComputedStyle(e) : null; };
      return { mark: m.tagName.toLowerCase(), ariaHidden: m.getAttribute('aria-hidden'), size: [b.width, b.height], letterFill: s('path').fill, salmonFill: s('rect').fill, salmonOutline: s('rect').stroke, leafFill: m.querySelectorAll('path')[3] ? getComputedStyle(m.querySelectorAll('path')[3]).fill : null, leafOutline: m.querySelectorAll('path')[3] ? getComputedStyle(m.querySelectorAll('path')[3]).stroke : null };
    });
    fs.writeFileSync(path.join(art, `live-dev-header-${width}-${colorScheme}.png`), await page.getByRole('banner').screenshot());
    await context.close();
  }
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
