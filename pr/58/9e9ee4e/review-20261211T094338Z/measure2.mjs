// Header at 1200 px: item max-content widths, and the spare width for the name-alone session block
// with main's classes and with two candidate class changes 13c could make.
// usage: node measure2.mjs <clone> <markup dir>
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const [clone, markupDir] = process.argv.slice(2);
const require = createRequire(join(clone, 'package.json'));
const { chromium } = require('playwright-core');
const dist = join(clone, 'apps/web/dist');
const css = readdirSync(join(dist, 'assets')).find((f) => f.endsWith('.css'));
const page = (lang, header) =>
  `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><link rel="stylesheet" href="/assets/${css}"></head><body>${header}</body></html>`;

const browser = await chromium.launch();
const p = await (await browser.newContext()).newPage();
let current = '';
await p.route('http://measure.local/**', (route) => {
  const path = new URL(route.request().url()).pathname;
  if (path === '/') return route.fulfill({ contentType: 'text/html', body: current });
  return route.fulfill({ path: join(dist, path) });
});

// mode: "main" = main's markup; "alone" = email removed, name only, main's classes;
// "alone+nowrap" = also wrapper flex-nowrap and the name span flex-basis auto;
// "alone+cap" = also the name capped at 10rem with an ellipsis.
async function run(lang, mode, name) {
  current = page(lang, readFileSync(join(markupDir, `${lang}-in.html`), 'utf8'));
  await p.goto('http://measure.local/');
  await p.evaluate(
    ({ mode, name, prefix }) => {
      const cu = document.querySelector('[data-testid=current-user]');
      if (mode === 'main') return;
      cu.innerHTML = `<span class="font-semibold" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block"><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap">${prefix} </span>${name}</span>`;
      if (mode.includes('nowrap') || mode.includes('cap')) {
        cu.parentElement.style.flexWrap = 'nowrap';
        cu.style.flexBasis = 'auto';
      }
      if (mode.includes('cap')) cu.style.maxWidth = '10rem';
    },
    { mode, name, prefix: lang === 'vi' ? 'Đã đăng nhập:' : 'Signed in as' },
  );
  await p.evaluate(() => document.fonts.ready);
  return p.evaluate(() => {
    const box = document.querySelector('header > div');
    const items = [...box.children];
    const controls = [
      ...box.querySelectorAll('a, button, [data-testid=current-user]'),
      items[0].children[1],
    ];
    const oneRow = () => {
      const r = controls.map((e) => e.getBoundingClientRect());
      return Math.max(...r.map((x) => x.top)) < Math.min(...r.map((x) => x.bottom));
    };
    const ok = oneRow();
    const pr = parseFloat(getComputedStyle(box).paddingRight);
    let lo = 0;
    let hi = 600;
    if (ok) {
      while (hi - lo > 0.5) {
        const mid = (lo + hi) / 2;
        box.style.paddingRight = `${pr + mid}px`;
        if (oneRow()) lo = mid;
        else hi = mid;
      }
      box.style.paddingRight = '';
    }
    const widths = items.map((e) => {
      const s = e.getAttribute('style') ?? '';
      e.style.width = 'max-content';
      e.style.flex = 'none';
      const w = e.getBoundingClientRect().width;
      e.setAttribute('style', s);
      return Math.round(w);
    });
    const cu = document.querySelector('[data-testid=current-user] > span');
    return {
      oneRow: ok,
      spare: ok ? Math.round(lo) : null,
      itemMaxContent: widths.join('+'),
      gap: getComputedStyle(box).columnGap,
      nameTruncated: cu ? cu.scrollWidth > cu.clientWidth : null,
    };
  });
}

await p.setViewportSize({ width: 1200, height: 600 });
const rows = [];
for (const lang of ['en', 'vi'])
  for (const [mode, name] of [
    ['main', 'Demo guest'],
    ['alone', 'Demo guest'],
    ['alone+nowrap', 'Demo guest'],
    ['alone+nowrap', 'Demo admin'],
    ['alone+nowrap', 'Nguyễn Thị Minh Khai'],
    ['alone+cap', 'Nguyễn Thị Minh Khai Phương'],
  ])
    rows.push({ width: 1200, lang, mode, name, ...(await run(lang, mode, name)) });
for (const r of rows) console.log(JSON.stringify(r));
await browser.close();
