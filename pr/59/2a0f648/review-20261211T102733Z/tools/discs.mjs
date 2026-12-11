import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
const [clone, base, capsDir, outFile] = process.argv.slice(2);
const { chromium } = createRequire(join(clone, 'package.json'))('playwright');
mkdirSync(join(capsDir, 'discs'), { recursive: true });
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const lines = [];
const shots = [];
for (const scheme of ['dark', 'light']) {
  await p.emulateMedia({ colorScheme: scheme });
  await p.goto(base + '/build'); await p.waitForLoadState('networkidle');
  const rows = await p.$$('li:has([data-field=name])');
  for (const row of rows) {
    const name = (await row.$eval('[data-field=name]', (e) => e.textContent)).trim();
    const disc = await row.$('span[aria-hidden=true]');
    await disc.scrollIntoViewIfNeeded();
    const info = await disc.evaluate((d) => { const svg = d.querySelector('svg'); const ov = d.querySelector('span'); const cs = getComputedStyle(d); return { plate: cs.backgroundColor, size: d.getBoundingClientRect().width, svgColor: getComputedStyle(svg).color, tint: ov ? getComputedStyle(ov).backgroundColor : null, tintOpacity: ov ? getComputedStyle(ov).opacity : null, cardBg: getComputedStyle(d.closest('li')).backgroundColor, fills: [...svg.querySelectorAll('[class*=fill-],[class*=stroke-]')].map((e) => getComputedStyle(e).fill + '|' + getComputedStyle(e).stroke).slice(0, 3) }; });
    const png = await disc.screenshot();
    shots.push({ scheme, name, b64: png.toString('base64') });
    lines.push(`${scheme}\t${name}\t${JSON.stringify(info)}`);
  }
}
writeFileSync(outFile, lines.join('\n') + '\n');
const cells = shots.map((s) => `<figure style="margin:0;text-align:center;background:${s.scheme === 'dark' ? '#262019' : '#ffffff'};padding:6px"><img style="width:112px" src="data:image/png;base64,${s.b64}"><figcaption style="color:${s.scheme === 'dark' ? '#f8f0e6' : '#2a1f1a'};font:11px sans-serif;width:120px">${s.name}</figcaption></figure>`).join('');
await p.setContent(`<body style="margin:0;background:#555;display:grid;grid-template-columns:repeat(10,132px);gap:4px;padding:4px">${cells}</body>`);
await p.setViewportSize({ width: 1360, height: 700 });
await p.screenshot({ path: join(capsDir, 'discs-sheet.png'), fullPage: true });
await b.close();
console.log(lines.length, 'discs');
