const { createRequire } = require('node:module');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = createRequire(join(process.env.REPO, 'package.json'))('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const name of readdirSync(process.env.A).filter((f) => f.startsWith('section-')).sort()) {
    const a = readFileSync(join(process.env.A, name)).toString('base64');
    const b = readFileSync(join(process.env.B, name)).toString('base64');
    const r = await page.evaluate(async ([a, b]) => {
      const load = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = `data:image/png;base64,${s}`; });
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      if (ia.width !== ib.width || ia.height !== ib.height) return { size: `${ia.width}x${ia.height} vs ${ib.width}x${ib.height}` };
      const px = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
      const [da, db] = [px(ia), px(ib)];
      let diff = 0;
      for (let i = 0; i < da.length; i += 4) if (da[i] !== db[i] || da[i + 1] !== db[i + 1] || da[i + 2] !== db[i + 2] || da[i + 3] !== db[i + 3]) diff += 1;
      return { size: `${ia.width}x${ia.height}`, pixels: ia.width * ia.height, differing: diff };
    }, [a, b]);
    console.log(name, JSON.stringify(r));
  }
  await browser.close();
})();
