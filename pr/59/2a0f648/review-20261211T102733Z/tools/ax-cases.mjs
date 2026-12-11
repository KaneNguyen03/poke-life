import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const [clone, dump] = process.argv.slice(2);
const { chromium } = createRequire(join(clone, 'package.json'))('playwright');
const b = await chromium.launch(); const p = await b.newPage();
await p.route('**/*', (r) => r.request().url().startsWith('data:') ? r.continue() : r.abort());
for (const [id, html] of JSON.parse(readFileSync(dump, 'utf8'))) {
  await p.setContent(`<main>${html}</main>`);
  const snap = await p.locator('main').ariaSnapshot();
  const cdp = await p.context().newCDPSession(p);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const imgs = nodes.filter((n) => !n.ignored && ['image', 'img', 'graphics-document'].includes(n.role?.value)).map((n) => `${n.role.value}:${JSON.stringify(n.name?.value ?? '')}`);
  console.log(`${id}\taria: ${snap.replace(/\n/g, ' | ')}\tcdp images: ${imgs.join(',') || 'none'}`);
}
await b.close();
