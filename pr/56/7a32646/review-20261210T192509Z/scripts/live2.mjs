import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const [clone, WEB, OUT, MODE = 'head'] = process.argv.slice(2);
const require = createRequire(join(clone, 'package.json'));
const { chromium } = require('playwright');
const SHOTS = join(OUT, `shots-${MODE}`);
mkdirSync(SHOTS, { recursive: true });
const password = /^DEV_ACCOUNT_PASSWORD=(.*)$/m.exec(readFileSync(join(clone, '.env.example'), 'utf8'))?.[1]?.trim();
const R = { mode: MODE, steps: {}, errors: [] };
const log = (k, v) => { R.steps[k] = v; console.log(k, typeof v === 'string' ? v : JSON.stringify(v).slice(0, 900)); };
const browser = await chromium.launch();

async function settle(p) {
  await p.waitForLoadState('networkidle').catch(() => {});
  await p.evaluate(() => document.fonts.ready.then(() => true));
}

const overlapFn = () => {
  const h = document.querySelector('header');
  const els = [...h.querySelectorAll('a, button, [data-testid=current-user]')].concat([...h.querySelectorAll('span')].filter((s) => /view|xem|Giao diện/i.test(s.textContent) && !s.children.length));
  const box = (e) => { const r = e.getBoundingClientRect(); return { e, name: (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24), l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  const bs = els.map(box).filter((b) => b.r - b.l > 1);
  const hits = [];
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    const a = bs[i], b = bs[j];
    if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), hgt = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (w > 2 && hgt > 2) hits.push(`${a.name} x ${b.name}: ${Math.round(w)}x${Math.round(hgt)} px`);
  }
  const vw = document.documentElement.clientWidth;
  const out = bs.filter((b) => b.r > vw + 1).map((b) => `${b.name} right=${Math.round(b.r)}`);
  return { vw, scrollWidth: document.documentElement.scrollWidth, overlaps: hits, beyondViewport: out };
};

async function textScale(p, tag) {
  for (const [label, setup] of [
    ['text-only 200% at 390', async () => { await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => { document.documentElement.style.fontSize = '200%'; }); }],
    ['zoom 200% at 390 (195 css px)', async () => { await p.evaluate(() => { document.documentElement.style.fontSize = ''; }); await p.setViewportSize({ width: 195, height: 422 }); }],
    ['320 css px at 100%', async () => { await p.setViewportSize({ width: 320, height: 700 }); }],
  ]) {
    await setup();
    await p.waitForTimeout(400);
    const vw = (await p.viewportSize()).width;
    await p.screenshot({ path: join(SHOTS, `${tag}-${label.replace(/[^a-z0-9]+/gi, '-')}.png`), clip: { x: 0, y: 0, width: vw, height: Math.min(600, (await p.viewportSize()).height) } });
    log(`${tag} ${label}`, await p.evaluate(overlapFn));
  }
  await p.evaluate(() => { document.documentElement.style.fontSize = ''; });
  await p.setViewportSize({ width: 390, height: 844 });
}

const auditFn = () => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const over = (t, b) => [0, 1, 2].map((i) => t[i] * t[3] + b[i] * (1 - t[3])).concat(1);
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (x, y) => { const [a, b] = [lum(x), lum(y)].sort((p, q) => q - p); return (a + 0.05) / (b + 0.05); };
  const bgOf = (el) => { const st = []; for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const c = rgba(getComputedStyle(n).backgroundColor); if (c[3] > 0) st.push(c); if (c[3] >= 1) break; } let bg = [255, 255, 255, 1]; for (let i = st.length - 1; i >= 0; i--) bg = over(st[i], bg); return bg; };
  const hidden = (el) => { const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return true; for (let n = el; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.visibility === 'hidden' || s.display === 'none' || s.clipPath === 'inset(50%)') return true; } return false; };
  const low = []; let checked = 0;
  for (const el of document.body.querySelectorAll('*')) {
    const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ');
    if (!own || hidden(el)) continue;
    const s = getComputedStyle(el); checked++;
    let alpha = 1; for (let n = el; n; n = n.parentElement) alpha *= parseFloat(getComputedStyle(n).opacity);
    const disabled = !!el.closest(':disabled, [aria-disabled="true"], fieldset[disabled]');
    const bg = bgOf(el); const c = rgba(s.color); const fg = over([...c.slice(0, 3), c[3] * alpha], bg);
    const r = ratio(fg, bg); const size = parseFloat(s.fontSize), weight = parseInt(s.fontWeight, 10);
    const min = size >= 24 || (size >= 18.66 && weight >= 700) ? 3 : 4.5;
    if (r < min && !disabled) low.push({ text: own.slice(0, 50), ratio: Math.floor(r * 100) / 100, min });
  }
  const weak = [];
  for (const el of document.querySelectorAll('input:not([type=hidden]):not([type=radio]):not([type=checkbox]), textarea, select')) {
    if (hidden(el)) continue;
    const s = getComputedStyle(el); const pb = bgOf(el.parentElement); const bw = parseFloat(s.borderTopWidth);
    const own = rgba(s.backgroundColor); const fill = own[3] > 0 ? over(own, pb) : pb;
    const edge = Math.max(bw > 0 ? ratio(over(rgba(s.borderTopColor), pb), pb) : 0, ratio(fill, pb));
    if (edge < 3) weak.push({ name: el.name || el.id, edge: Math.floor(edge * 100) / 100 });
  }
  const square = [...document.querySelectorAll('main *')].filter((e) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return r.width > 200 && s.borderTopLeftRadius === '0px' && ((parseFloat(s.borderTopWidth) > 0 && parseFloat(s.borderRightWidth) > 0) || (s.boxShadow !== 'none' && s.backgroundColor !== 'rgba(0, 0, 0, 0)')); }).map((e) => `${e.tagName.toLowerCase()}.${String(e.getAttribute('class')).slice(0, 70)}`);
  return { checked, low, weak, square: square.slice(0, 5), scrollWidth: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth };
};
async function audit(p, tag) {
  const a = await p.evaluate(auditFn);
  R.steps[`audit ${tag}`] = a;
  console.log(`audit ${tag}: ${a.checked} texts, below min ${a.low.length}, weak inputs ${JSON.stringify(a.weak)}, square ${JSON.stringify(a.square)}, scrollWidth ${a.scrollWidth}/${a.vw}`);
  for (const x of a.low.slice(0, 5)) console.log('   low', JSON.stringify(x));
}
async function pages(p, list, tag) {
  for (const path of list) for (const s of ['light', 'dark']) for (const w of [390, 1440]) {
    await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
    await p.emulateMedia({ colorScheme: s, reducedMotion: 'reduce' });
    if (path) { await p.goto(`${WEB}${path}`); }
    await settle(p);
    const n = `${tag}${(path ?? 'current').replace(/\//g, '-')}-${w}-${s}`;
    await p.screenshot({ path: join(SHOTS, `${n}.png`), fullPage: true });
    await audit(p, n);
  }
  await p.emulateMedia({ colorScheme: 'light' });
}

try {
  if (MODE !== 'pay') {
  const probe = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const pp = await probe.newPage();
  const refresh = [];
  pp.on('response', (r) => { const u = new URL(r.url()); if (u.pathname.startsWith('/api/v1/auth/')) refresh.push(`${r.request().method()} ${u.pathname} ${r.status()}`); });
  for (let i = 0; i < 3; i++) { if (i === 0) await pp.goto(`${WEB}/`); else await pp.reload(); await settle(pp); await pp.waitForTimeout(500); }
  log('signed-out: auth calls over 3 loads of /', refresh);
  await textScale(pp, 'signed-out');
  if (MODE === 'head') await pages(pp, ['/login', '/register', '/cart', '/checkout', '/orders', '/no-such-page', '/admin/login'], 'so');
  await probe.close();
  }

  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  await p.goto(`${WEB}/login`);
  await settle(p);
  await p.getByLabel('Email').fill('customer@dev.poke');
  await p.getByLabel('Password').fill(password);
  await p.locator('main').getByRole('button', { name: 'Sign in' }).click();
  await p.getByTestId('current-user').waitFor();
  await settle(p);
  log('signed in as', (await p.getByTestId('current-user').innerText()).replace(/\s+/g, ' '));
  await p.goto(`${WEB}/orders`);
  await settle(p);
  if (MODE !== 'pay') await textScale(p, 'signed-in');

  if (MODE === 'head' || MODE === 'pay') {
    await p.goto(`${WEB}/build`);
    await settle(p);
    for (const slug of ['rice', 'salmon', 'edamame', 'shoyu']) await p.locator(`li[data-slug="${slug}"]`).locator('[data-action="add"]').click();
    await p.getByRole('button', { name: 'Add to cart', exact: true }).click();
    await p.waitForURL('**/cart');
    await p.getByRole('link', { name: 'Checkout', exact: true }).click();
    await p.waitForURL('**/checkout');
    await settle(p);
    for (const [label, value] of [['Name', 'Dev Customer'], ['Phone', '0901234567'], ['Delivery address', '1 Test Street']]) { const f = p.getByLabel(label, { exact: true }); if (!(await f.inputValue())) await f.fill(value); }
    await p.getByLabel('Card (simulated)').check();
    await p.getByRole('button', { name: 'Place order', exact: true }).click();
    await p.waitForURL(/\/pay\/[0-9a-f-]{36}$/);
    await settle(p);
    log('pay page', new URL(p.url()).pathname.replace(/[0-9a-f-]{36}/, ':id'));
    await pages(p, [null], 'pay');
    await pages(p, ['/orders'], 'orders-list');

    await p.goto(`${WEB}/`);
    await settle(p);
    for (const s of ['light', 'dark']) {
      await p.emulateMedia({ colorScheme: s });
      await p.evaluate(() => {
        const names = ['arrow', 'bag', 'bag-plus', 'bike', 'card', 'check', 'clock', 'drumstick', 'fish', 'flame', 'info', 'leaf', 'lock', 'minus', 'pan', 'plus', 'ring', 'sprout', 'x'];
        document.getElementById('gallery')?.remove();
        const g = document.createElement('div');
        g.id = 'gallery';
        g.style.cssText = 'position:fixed;inset:0;z-index:99;background:var(--color-canvas);color:var(--color-ink);padding:12px;display:grid;grid-template-columns:repeat(5,72px);gap:8px;font:12px sans-serif';
        for (const n of names) {
          const c = document.createElement('div');
          c.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:4px';
          c.innerHTML = `<span class="icon icon-${n}"></span><span class="icon icon-${n}" style="width:48px;height:48px"></span><span>${n}</span>`;
          g.append(c);
        }
        document.body.append(g);
      });
      await p.screenshot({ path: join(SHOTS, `icons-${s}.png`), clip: { x: 0, y: 0, width: 420, height: 380 } });
    }
  }
  await ctx.close();
} catch (e) {
  R.errors.push(String(e.stack));
  console.log('SCRIPT ERROR', e.stack);
} finally {
  writeFileSync(join(OUT, `results2-${MODE}.json`), JSON.stringify(R, null, 1));
  await browser.close();
}
