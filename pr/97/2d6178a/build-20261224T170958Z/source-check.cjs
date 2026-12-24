const fs = require('node:fs');
const path = require('node:path');

const repo = process.env.REPO;
const { chromium } = require(path.join(repo, 'node_modules/playwright'));
const { PNG } = require(path.join(repo, 'node_modules/playwright-core/lib/utilsBundle'));
const out = process.env.OUT;

(async () => {
  const browser = await chromium.launch();
  let rendered;
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    await page.goto('file://' + path.join(repo, 'docs/design/logo/share.html'));
    await page.waitForLoadState('networkidle');
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((image) => image.decode()));
    });
    rendered = await page.screenshot();
    console.log('chromium', browser.version());
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(out, 'share-html-render.png'), rendered);

  const a = PNG.sync.read(fs.readFileSync(path.join(repo, 'apps/web/public/share.png')));
  const b = PNG.sync.read(rendered);
  if (a.width !== b.width || a.height !== b.height) throw new Error(`size ${a.width}x${a.height} vs ${b.width}x${b.height}`);
  const { width, height } = a;
  const at = (x, y) => (y * width + x) * 4;
  const edge = (x, y) => {
    let lo = [255, 255, 255];
    let hi = [0, 0, 0];
    for (let dy = -1; dy <= 1; dy += 1)
      for (let dx = -1; dx <= 1; dx += 1) {
        const nx = Math.min(width - 1, Math.max(0, x + dx));
        const ny = Math.min(height - 1, Math.max(0, y + dy));
        for (let c = 0; c < 3; c += 1) {
          const v = a.data[at(nx, ny) + c];
          lo[c] = Math.min(lo[c], v);
          hi[c] = Math.max(hi[c], v);
        }
      }
    return Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) >= 24;
  };
  const region = (x, y) => {
    const d = Math.hypot(x - 600, y - 240);
    if (Math.abs(d - 196) <= 3) return 'bowl rim (circle edge, within 3 px)';
    if (d < 196) return 'inside the photo';
    if (x >= 435 && x <= 765 && y >= 478 && y <= 560) return 'lockup box';
    if (x >= 626 && x <= 910 && y >= 18 && y <= 302) return 'mango shape box';
    if (d < 240) return 'shadow under the photo';
    return 'elsewhere';
  };
  const mark = new PNG({ width, height });
  const counts = {};
  let differing = 0;
  let onEdge = 0;
  let largest = 0;
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1) {
      const i = at(x, y);
      const diff = Math.max(
        Math.abs(a.data[i] - b.data[i]),
        Math.abs(a.data[i + 1] - b.data[i + 1]),
        Math.abs(a.data[i + 2] - b.data[i + 2]),
        Math.abs(a.data[i + 3] - b.data[i + 3]),
      );
      const grey = Math.round(0.3 * a.data[i] + 0.59 * a.data[i + 1] + 0.11 * a.data[i + 2]);
      const faded = Math.round(255 - (255 - grey) * 0.25);
      mark.data[i] = faded;
      mark.data[i + 1] = faded;
      mark.data[i + 2] = faded;
      mark.data[i + 3] = 255;
      if (diff === 0) continue;
      differing += 1;
      largest = Math.max(largest, diff);
      const isEdge = edge(x, y);
      if (isEdge) onEdge += 1;
      const key = `${region(x, y)}${isEdge ? ', on an edge' : ', not on an edge'}`;
      counts[key] = (counts[key] ?? 0) + 1;
      mark.data[i] = 220;
      mark.data[i + 1] = 0;
      mark.data[i + 2] = 0;
    }
  fs.writeFileSync(path.join(out, 'share-source-check-marked.png'), PNG.sync.write(mark));
  const total = width * height;
  console.log(JSON.stringify({ total, differing, percent: Number(((differing / total) * 100).toFixed(4)), largestChannelDifference: largest, onEdge, byRegion: counts }, null, 2));
})();
