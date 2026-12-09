import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const [clone, out, src, name] = process.argv.slice(2);
const { chromium } = createRequire(`${clone}/package.json`)('@playwright/test');
let lines = '';
for (let i = 0; i <= 20; i++) { const p = i * 5; lines += `<div style="position:absolute;left:${p}%;top:0;bottom:0;border-left:1px solid ${i % 2 ? 'rgba(0,0,255,.35)' : 'rgba(255,0,0,.7)'}"></div><div style="position:absolute;top:${p}%;left:0;right:0;border-top:1px solid ${i % 2 ? 'rgba(0,0,255,.35)' : 'rgba(255,0,0,.7)'}"></div>`; }
const html = `<body style="margin:0"><div style="position:relative;width:800px;height:800px"><img src="file://${src}" style="width:800px;height:800px">${lines}</div>`;
writeFileSync(`${out}/grid.html`, html);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 800, height: 800 } });
await p.goto(`file://${out}/grid.html`); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/grid-${name}.png` }); await b.close();
