import { createRequire } from 'node:module';
const [clone, base] = process.argv.slice(2);
const { chromium } = createRequire(`${clone}/package.json`)('playwright-core');
const b = await chromium.launch(); const c = await b.newContext(); const p = await c.newPage();
const blocked = []; p.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) blocked.push(m.text()); });
for (const path of ['/', '/build']) {
  await p.goto(base + path); await p.waitForLoadState('networkidle');
  const r = await p.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('.icon, .icon-before, .icon-after')) {
      for (const pseudo of [null, '::before', '::after']) {
        const s = getComputedStyle(el, pseudo); const m = s.maskImage || s.webkitMaskImage;
        if (m && m !== 'none') out.push({ data: m.startsWith('url("data:'), w: s.width, inCart: !!el.closest('a[href="/cart"]'), cls: [...el.classList].find((k) => k.startsWith('icon-') && !['icon-before','icon-after'].includes(k)) });
      }
    }
    return out;
  });
  const cart = r.filter((x) => x.inCart);
  console.log(`${path}: icon masks ${r.length}, all data: URLs ${r.every((x) => x.data)}, cart link icon ${cart.map((x) => x.cls + ' ' + x.w).join(',') || 'none'}`);
}
console.log(`CSP console messages: ${blocked.length}`); await b.close();
