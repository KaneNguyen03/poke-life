import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from './lib13d.mjs';

const [CAPS, OUTDIR, ...names] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
for (const name of names) {
  const cells = [];
  for (const scheme of ['light', 'dark']) {
    for (const locale of ['en', 'vi']) {
      for (const width of [390, 1440]) {
        const file = `${name}-${width}-${scheme}-${locale}.png`;
        const data = readFileSync(`${CAPS}/${file}`).toString('base64');
        cells.push(`<figure style="margin:0;width:${width === 390 ? 150 : 420}px"><figcaption style="font:11px sans-serif">${file}</figcaption><img style="width:100%" src="data:image/png;base64,${data}"></figure>`);
      }
    }
  }
  writeFileSync(`${OUTDIR}/sheet-${name}.html`, `<body style="margin:8px;display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start;background:#888">${cells.join('')}</body>`);
  await page.goto(`file://${OUTDIR}/sheet-${name}.html`);
  await page.screenshot({ path: `${OUTDIR}/sheet-${name}.png`, fullPage: true });
}
await browser.close();
