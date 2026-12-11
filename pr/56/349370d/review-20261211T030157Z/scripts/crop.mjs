import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const [clone, outDir, ...specs] = process.argv.slice(2);
const require = createRequire(join(clone, 'package.json'));
const { chromium } = require('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
for (const spec of specs) {
  const [file, x, y, w, h, name, scale] = spec.split('|');
  const b64 = readFileSync(file).toString('base64');
  await page.setViewportSize({ width: Math.max(Number(w) + Number(x), 100), height: Math.max(Number(h) + Number(y), 100) });
  await page.setContent(`<body style="margin:0"><img id="i" src="data:image/png;base64,${b64}" style="display:block"></body>`);
  await page.waitForFunction(() => document.getElementById('i').complete);
  await page.screenshot({ path: join(outDir, `${name}.png`), clip: { x: Number(x), y: Number(y), width: Number(w), height: Number(h) }, scale: scale === 'css' ? 'css' : 'device' });
  console.log('cropped', name);
}
await browser.close();
