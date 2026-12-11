import { createRequire } from 'node:module';
import { join } from 'node:path';
const [clone, base] = process.argv.slice(2);
const { chromium } = createRequire(join(clone, 'package.json'))('playwright');
const b = await chromium.launch();
for (const width of [390, 1440]) for (const scheme of ['light', 'dark']) {
  const p = await b.newPage({ viewport: { width, height: 900 }, colorScheme: scheme });
  await p.goto(base + '/'); await p.waitForSelector('[data-testid=product-card] img');
  const r = await p.evaluate(() => {
    const pick = (kind) => [...document.querySelectorAll('[data-testid=product-card]')].find((c) => (kind === 'bowl' ? c.querySelector('img').alt.includes('poke bowl') : !c.querySelector('img').alt.includes('poke bowl')));
    const shadow = (c) => getComputedStyle(c.querySelector('span.rounded-full')).boxShadow.split(/,(?![^(]*\))/).map((s) => s.trim()).filter((s) => !s.startsWith('rgba(0, 0, 0, 0)')).join(' | ');
    return { line: getComputedStyle(document.documentElement).getPropertyValue('--color-line').trim(), bowl: `${pick('bowl').dataset.slug}: ${shadow(pick('bowl'))}`, side: `${pick('side').dataset.slug}: ${shadow(pick('side'))}` };
  });
  console.log(`${width} ${scheme} line=${r.line}\n  bowl ${r.bowl}\n  side ${r.side}`);
  await p.close();
}
await b.close();
