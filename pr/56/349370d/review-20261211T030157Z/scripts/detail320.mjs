import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
const [clone, WEB, OUT, TAG = 'head'] = process.argv.slice(2);
const require = createRequire(join(clone, 'package.json'));
const { chromium } = require('playwright');
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 320, height: 800 } });
await p.goto(`${WEB}/`); await p.waitForLoadState('networkidle');
await p.getByRole('banner').getByRole('button', { name: 'vi', exact: true }).click();
await p.evaluate(() => document.fonts.ready.then(() => true));
for (const [w, pct, lang] of [[320, 200, 'vi'], [320, 175, 'vi'], [390, 200, 'vi'], [390, 200, 'en'], [375, 200, 'en']]) {
  if (lang === 'en') { const b = p.getByRole('banner').getByRole('button', { name: 'en', exact: true }); if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click(); }
  await p.setViewportSize({ width: w, height: 800 });
  await p.evaluate((x) => { document.documentElement.style.fontSize = `${x}%`; }, pct);
  await p.waitForTimeout(150);
  const r = await p.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const h = document.querySelector('header');
    const past = [...h.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > vw + 0.5; }).map((e) => `<${e.tagName.toLowerCase()}> "${(e.textContent || '').trim().slice(0, 24)}" right ${Math.round(e.getBoundingClientRect().right)} (vw ${vw})`);
    const link = [...h.querySelectorAll('a')].find((a) => a.textContent.trim() === 'Poke Life').getBoundingClientRect();
    const badge = [...h.querySelectorAll('span')].find((s) => !s.children.length && /view|Giao diện/.test(s.textContent)).getBoundingClientRect();
    const range = document.createRange(); range.selectNodeContents([...h.querySelectorAll('a')].find((a) => a.textContent.trim() === 'Poke Life')); const text = range.getBoundingClientRect();
    const main = [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > vw + 0.5).slice(0, 3).map((e) => `<${e.tagName.toLowerCase()} class="${String(e.getAttribute('class')).slice(0, 60)}">`);
    return { past, linkBox: `${Math.round(link.top)}..${Math.round(link.bottom)}`, linkText: `${Math.round(text.top)}..${Math.round(text.bottom)}`, badge: `${Math.round(badge.top)}..${Math.round(badge.bottom)}`, pageWidth: document.documentElement.scrollWidth, mainPast: main };
  });
  console.log(`${TAG} ${w}px ${pct}% ${lang}:`, JSON.stringify(r));
  await p.screenshot({ path: join(OUT, `${TAG}-header-${w}-${pct}-${lang}.png`), clip: { x: 0, y: 0, width: w, height: 420 } });
}
await browser.close();
