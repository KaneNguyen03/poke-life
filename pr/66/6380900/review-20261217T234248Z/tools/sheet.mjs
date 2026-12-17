import { launch, outDir } from './lib.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const [, , out, scale, ...files] = process.argv;
const dir = outDir('sheets');
const imgs = files
  .map((f) => {
    const b64 = readFileSync(f).toString('base64');
    return `<figure><figcaption>${f.split('/').pop()}</figcaption><img src="data:image/png;base64,${b64}" style="zoom:${scale}"></figure>`;
  })
  .join('');
const html = `<!doctype html><body style="margin:0;background:#888;display:flex;gap:8px;align-items:flex-start;font:12px sans-serif">${imgs}</body>`;
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
await page.setContent(html);
await page.screenshot({ path: join(dir, out), fullPage: true });
await browser.close();
console.log(join(dir, out));
