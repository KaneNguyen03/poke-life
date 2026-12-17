import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

// usage: pill.mjs <clone> <base> <label> <outDir>: signed out, en, 320 px: the language group's and
// buttons' boxes, the sign-in link's box, its pointer-events, and what elementFromPoint returns at
// its centre; plus a small capture of the header's right side.
const [clone, base, label, outDir] = process.argv.slice(2);
const require = createRequire(clone + '/package.json');
const { chromium } = require('@playwright/test');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 320, height: 800 } });
await page.goto(base + '/');
await page.getByRole('banner').locator('a[href="/login"]').waitFor();
if (process.env.PILL_LANG) await page.getByRole('banner').getByRole('button', { name: process.env.PILL_LANG, exact: true }).click();
await page.evaluate(() => document.fonts.ready.then(() => undefined));
await page.waitForTimeout(200);
const r = await page.evaluate(() => {
  const box = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map((v) => +v.toFixed(1)); };
  const group = document.querySelector('header [role="group"]');
  const buttons = [...group.querySelectorAll('button')].map((b) => { const r = b.getBoundingClientRect(); const at = (x, y) => { const h = document.elementFromPoint(x, y); return h === b || b.contains(h) ? 'button' : (h ? h.tagName.toLowerCase() + (h === group ? '(group)' : '') : 'none'); }; return { name: b.textContent, box: box(b), pressed: b.getAttribute('aria-pressed'), leftEdge: at(r.left + 1, r.top + r.height / 2), rightEdge: at(r.right - 1, r.top + r.height / 2), topEdge: at(r.left + r.width / 2, r.top + 1), bottomEdge: at(r.left + r.width / 2, r.bottom - 1) }; });
  const link = document.querySelector('header a[href="/login"]');
  const lb = link.getBoundingClientRect();
  const hit = document.elementFromPoint(lb.left + lb.width / 2, lb.top + lb.height / 2);
  return {
    group: { box: box(group), overflow: getComputedStyle(group).overflow },
    buttons,
    signIn: { box: box(link), pointerEvents: getComputedStyle(link).pointerEvents, visible: link.checkVisibility({ visibilityProperty: true }), hitAtCentre: hit ? `${hit.tagName.toLowerCase()}${hit === link ? ' (the link)' : link.contains(hit) ? ' (inside the link)' : ''}` : null },
  };
});
const g = r.group.box;
await page.screenshot({ path: `${outDir}/header-right-${label}.png`, clip: { x: Math.max(0, g[0] - 130), y: Math.max(0, g[1] - 6), width: Math.min(320 - Math.max(0, g[0] - 130), 230), height: 58 } });
await browser.close();
writeFileSync(`${outDir}/pill-${label}.json`, JSON.stringify(r, null, 1));
console.log(label, JSON.stringify(r));
