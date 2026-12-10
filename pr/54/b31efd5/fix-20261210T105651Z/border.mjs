import { chromium } from '$REPO/node_modules/playwright/index.mjs';
const b = await chromium.launch();
console.log('chromium', b.version());
for (const dpr of [1, 2, 3]) {
  const c = await b.newContext({ viewport: { width: 390, height: 300 }, deviceScaleFactor: dpr });
  const p = await c.newPage();
  await p.goto('file://$MOCKUP/direction-1/menu.html');
  const r = await p.evaluate(() => {
    const d = document.createElement('div');
    d.style.cssText = 'border: 1.5px solid red; width: 10px; height: 10px; box-sizing: content-box; position: absolute';
    document.body.append(d);
    const q = document.querySelector('.btn-quiet');
    return { computed: getComputedStyle(d).borderTopWidth, boxWidth: d.getBoundingClientRect().width, quiet: getComputedStyle(q).borderTopWidth, dpr: devicePixelRatio };
  });
  console.log(`dpr ${dpr}: ${JSON.stringify(r)}`);
  await c.close();
}
await b.close();
