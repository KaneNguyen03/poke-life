import { createRequire } from 'node:module';
import { join } from 'node:path';
const [clone, base, path, width, scale, lang] = process.argv.slice(2);
const { chromium } = createRequire(join(clone, 'package.json'))('playwright');
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: Number(width), height: 844 } });
await p.goto(base + path); await p.waitForLoadState('networkidle');
if (lang === 'vi') { await p.locator('[role=group] button[lang="vi"]').first().click(); }
await p.evaluate((s) => { document.documentElement.style.fontSize = `${s}%`; }, Number(scale));
await p.waitForTimeout(300);
const r = await p.evaluate(() => { const vw = document.documentElement.clientWidth; const out = []; for (const e of document.querySelectorAll('main *')) { const b = e.getBoundingClientRect(); if (b.right > vw + 0.5 && b.width > 0) out.push({ tag: e.tagName.toLowerCase(), cls: (e.className?.baseVal ?? e.className ?? '').toString().slice(0, 90), right: Math.round(b.right), w: Math.round(b.width), text: (e.textContent || '').trim().slice(0, 30) }); } return { vw, sw: document.documentElement.scrollWidth, widest: out.sort((a, b) => b.right - a.right).slice(0, 6) }; });
console.log(JSON.stringify(r, null, 1));
await b.close();
