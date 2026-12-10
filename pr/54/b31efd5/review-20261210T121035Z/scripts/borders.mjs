import { createRequire } from 'node:module';

const [clone] = process.argv.slice(2);
const { chromium } = createRequire(`${clone}/package.json`)('@playwright/test');
const browser = await chromium.launch();
console.log(`browser version: ${browser.version()}`);
for (const dpr of [1, 2, 3]) {
  const ctx = await browser.newContext({ viewport: { width: 200, height: 100 }, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  await page.setContent(`<body style="margin:0;background:#fff">${[1, 1.5, 2].map((w, i) => `<div id="b${i}" style="position:absolute;left:${10 + i * 60}px;top:10px;width:40px;height:40px;box-sizing:border-box;border:${w}px solid #ff0000;background:#fff"></div>`).join('')}</body>`);
  const computed = await page.evaluate(() => [0, 1, 2].map((i) => getComputedStyle(document.getElementById(`b${i}`)).borderTopWidth));
  const png = await page.screenshot();
  const drawn = await page.evaluate(async ({ b64, dpr }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    return [0, 1, 2].map((i) => {
      const col = Math.round((10 + i * 60 + 20) * dpr);
      let red = 0;
      for (let y = 0; y < Math.round(30 * dpr); y++) {
        const [r, g, b] = x.getImageData(col, y, 1, 1).data;
        if (r > 200 && g < 80 && b < 80) red++;
      }
      return red;
    });
  }, { b64: png.toString('base64'), dpr });
  console.log(`DPR ${dpr}: CSS 1px / 1.5px / 2px -> computed ${computed.join(' / ')}; drawn device px ${drawn.join(' / ')} (= CSS px ${drawn.map((d) => (d / dpr).toFixed(2)).join(' / ')})`);
  await ctx.close();
}
await browser.close();
