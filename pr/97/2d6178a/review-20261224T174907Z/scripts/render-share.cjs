const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const [repo, out] = process.argv.slice(2);
const { chromium } = require(path.join(repo, 'node_modules/playwright'));
const { PNG } = require(path.join(repo, 'node_modules/playwright-core/lib/utilsBundle'));

(async () => {
  const browser = await chromium.launch();
  const requests = [];
  let shot;
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    page.on('request', (r) => requests.push(r.url()));
    page.on('requestfailed', (r) => requests.push('FAILED ' + r.url()));
    await page.goto('file://' + path.join(repo, 'docs/design/logo/share.html'), { waitUntil: 'load' });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => i.decode()));
    });
    const fonts = await page.evaluate(() => [...document.fonts].map((f) => `${f.family} ${f.weight} ${f.status}`));
    shot = await page.screenshot({ type: 'png' });
    console.log(JSON.stringify({ chromium: browser.version(), fonts, requests: requests.map((u) => u.replace(repo, '<clone>')) }, null, 1));
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(out, 'my-render-of-share-html.png'), shot);
  const a = PNG.sync.read(fs.readFileSync(path.join(repo, 'apps/web/public/share.png')));
  const b = PNG.sync.read(shot);
  if (a.width !== b.width || a.height !== b.height) throw new Error(`size ${a.width}x${a.height} vs ${b.width}x${b.height}`);
  const diff = new PNG({ width: a.width, height: a.height });
  let differing = 0;
  let largest = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    let d = 0;
    for (let c = 0; c < 4; c += 1) d = Math.max(d, Math.abs(a.data[i + c] - b.data[i + c]));
    const g = Math.round(255 - (255 - (0.3 * a.data[i] + 0.59 * a.data[i + 1] + 0.11 * a.data[i + 2])) * 0.25);
    diff.data.set(d ? [255, 0, 255, 255] : [g, g, g, 255], i);
    if (d) differing += 1;
    largest = Math.max(largest, d);
  }
  fs.writeFileSync(path.join(out, 'my-diff-render-vs-share-png-magenta-marks.png'), PNG.sync.write(diff));
  const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
  console.log(JSON.stringify({
    size: `${a.width}x${a.height}`,
    pixels: a.width * a.height,
    differing,
    largestChannelDifference: largest,
    renderSha256: sha(shot),
    sharePngSha256: sha(fs.readFileSync(path.join(repo, 'apps/web/public/share.png'))),
  }, null, 1));
})();
