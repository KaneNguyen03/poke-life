// Measure the header row at wide widths from the SSR markup, the built CSS and the real fonts.
// usage: node measure.mjs <clone> <markup dir>
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const [clone, markupDir] = process.argv.slice(2);
const require = createRequire(join(clone, 'package.json'));
const { chromium } = require('playwright-core');
const dist = join(clone, 'apps/web/dist');
const css = readdirSync(join(dist, 'assets')).find((f) => f.endsWith('.css'));

const page = (lang, header) => `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/assets/${css}"></head><body>${header}<main style="height:200px"></main></body></html>`;

const browser = await chromium.launch();
const ctx = await browser.newContext();
const p = await ctx.newPage();
let current = '';
await p.route('http://measure.local/**', (route) => {
  const path = new URL(route.request().url()).pathname;
  if (path === '/') return route.fulfill({ contentType: 'text/html', body: current });
  return route.fulfill({ path: join(dist, path) });
});

const NAME_ALONE = (prefix, name) => `
  const cu = document.querySelector('[data-testid=current-user]');
  cu.innerHTML = '<span class="font-semibold" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap">${prefix} </span>${name}</span>';
`;

async function measure() {
  return p.evaluate(() => {
    const box = document.querySelector('header > div');
    const controls = [
      ...box.querySelectorAll('a, button, [data-testid=current-user]'),
      box.children[0].children[1],
    ].filter((e) => e && e.getBoundingClientRect().width > 1);
    const rows = () => {
      const r = controls.map((e) => e.getBoundingClientRect());
      return Math.max(...r.map((x) => x.top)) < Math.min(...r.map((x) => x.bottom)) ? 1 : 2;
    };
    const oneRow = rows() === 1;
    const nameSpan = document.querySelector('[data-testid=current-user] > span');
    const truncated = nameSpan ? nameSpan.scrollWidth > nameSpan.clientWidth : null;
    const pr = parseFloat(getComputedStyle(box).paddingRight);
    let lo = 0;
    let hi = 600;
    if (oneRow) {
      while (hi - lo > 0.5) {
        const mid = (lo + hi) / 2;
        box.style.paddingRight = `${pr + mid}px`;
        if (rows() === 1) lo = mid;
        else hi = mid;
      }
      box.style.paddingRight = '';
    }
    const cs = getComputedStyle(box);
    const content = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    return {
      oneRow,
      spare: oneRow ? Math.round(lo) : null,
      content: Math.round(content),
      truncated,
      session: document.querySelector('[data-testid=current-user]')?.textContent ?? null,
      boxes: controls.map((e) => { const r = e.getBoundingClientRect(); return `${(e.getAttribute('data-testid') || e.textContent).slice(0, 14)}:${Math.round(r.left)}-${Math.round(r.right)}/${Math.round(r.top)}-${Math.round(r.bottom)}`; }).join(' '),
    };
  });
}

const variants = [
  ['en', 'out', null],
  ['vi', 'out', null],
  ['en', 'in', null],
  ['vi', 'in', null],
  ['en', 'in', ['Signed in as', 'Demo guest']],
  ['vi', 'in', ['Đã đăng nhập:', 'Demo guest']],
  ['vi', 'in', ['Đã đăng nhập:', 'Demo admin']],
  ['vi', 'in', ['Đã đăng nhập:', 'Nguyễn Thị Minh Khai']],
  ['en', 'in', ['Signed in as', 'Alexandra Montgomery-Smith']],
];
for (const width of [1200, 1240, 1440]) {
  await p.setViewportSize({ width, height: 600 });
  for (const [lang, state, alone] of variants) {
    current = page(lang, readFileSync(join(markupDir, `${lang}-${state}.html`), 'utf8'));
    await p.goto('http://measure.local/');
    if (alone) await p.evaluate(NAME_ALONE(alone[0], alone[1]));
    await p.evaluate(() => document.fonts.ready);
    const fontsOk = await p.evaluate(
      () =>
        document.fonts.check('600 14px "Be Vietnam Pro"', document.documentElement.lang === 'vi' ? 'Đã' : 'Cart') &&
        document.fonts.check('650 26px Fraunces', 'Poke'),
    );
    const m = await measure();
    console.log(
      JSON.stringify({ width, lang, state, mode: alone ? `name alone: ${alone[1]}` : 'as on main', fontsOk, ...m }),
    );
  }
}
await browser.close();
