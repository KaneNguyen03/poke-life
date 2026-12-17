import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
const require = createRequire(`${process.env.REPO}/package.json`);
const { chromium } = require('playwright');
const [ours, reference, out] = process.argv.slice(2);
const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;display:flex;gap:16px;background:#888;font:14px sans-serif}figure{margin:0;width:1440px}img{display:block;width:1440px}figcaption{color:#fff;padding:6px}</style>
<figure><figcaption>13c head: /build at 1440, light, English</figcaption><img src="${pathToFileURL(ours)}"></figure>
<figure><figcaption>reference: builder-1440.png</figcaption><img src="${pathToFileURL(reference)}"></figure>`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 2896, height: 1000 } });
const htmlFile = out.replace(/\.png$/, '.html');
writeFileSync(htmlFile, html);
await page.goto(pathToFileURL(htmlFile).href, { waitUntil: 'load' });
await page.screenshot({ path: out, clip: { x: 0, y: 0, width: 2896, height: 1000 } });
await browser.close();
console.log(out);
