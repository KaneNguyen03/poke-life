import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const [clone, WEB, OUT] = process.argv.slice(2);
const require = createRequire(join(clone, 'package.json'));
const { chromium } = require('playwright');
mkdirSync(join(OUT, 'shots'), { recursive: true });
const R = { requests: [], errors: [], api: [], steps: {} };
const log = (k, v) => {
  R.steps[k] = v;
  console.log(k, typeof v === 'string' ? v : JSON.stringify(v).slice(0, 600));
};
const origin = new URL(WEB).origin;

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
const watch = (p, tag) => {
  p.on('request', (r) => R.requests.push({ tag, url: r.url(), type: r.resourceType() }));
  p.on('response', (r) => {
    const u = new URL(r.url());
    if (u.pathname.startsWith('/api/')) R.api.push({ tag, method: r.request().method(), path: u.pathname, status: r.status() });
    if (r.status() >= 400) R.errors.push(`${tag} http ${r.status()} ${r.request().method()} ${u.pathname}`);
  });
  p.on('console', (m) => { if (m.type() === 'error') R.errors.push(`${tag} console ${m.text().slice(0, 200)}`); });
  p.on('pageerror', (e) => R.errors.push(`${tag} pageerror ${String(e).slice(0, 200)}`));
};
watch(page, 'main');

const cdp = await context.newCDPSession(page);
await cdp.send('DOM.enable');
await cdp.send('CSS.enable');

async function settle(p = page) {
  await p.waitForLoadState('networkidle').catch(() => {});
  await p.evaluate(() => document.fonts.ready.then(() => true));
}
async function setLang(lang, p = page) {
  const btn = p.getByRole('banner').getByRole('button', { name: lang, exact: true });
  if ((await btn.getAttribute('aria-pressed')) !== 'true') await btn.click();
  await p.waitForFunction((l) => document.documentElement.lang === l, lang);
}
async function setView(width, scheme, p = page) {
  await p.setViewportSize({ width, height: width === 390 ? 844 : 900 });
  await p.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
}
async function families(selector) {
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
  const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector });
  const fams = {};
  for (const nodeId of nodeIds) {
    try {
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
      for (const f of fonts) fams[`${f.familyName}${f.isCustomFont ? '' : ' (system)'}`] = (fams[`${f.familyName}${f.isCustomFont ? '' : ' (system)'}`] ?? 0) + f.glyphCount;
    } catch {}
  }
  return fams;
}

const shots = [];
async function capture(name, p = page) {
  const file = join(OUT, 'shots', `${name}.png`);
  await p.screenshot({ path: file, fullPage: true });
  shots.push(name);
}

const auditFn = () => {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const rgba = (c) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000';
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const over = (top, bottom) => {
    const a = top[3];
    return [0, 1, 2].map((i) => top[i] * a + bottom[i] * (1 - a)).concat(1);
  };
  const lum = ([r, g, b]) => {
    const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (x, y) => { const [a, b] = [lum(x), lum(y)].sort((p, q) => q - p); return (a + 0.05) / (b + 0.05); };
  const bgOf = (el) => {
    const stack = [];
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const c = rgba(getComputedStyle(n).backgroundColor);
      if (c[3] > 0) stack.push(c);
      if (c[3] >= 1) break;
    }
    let bg = rgba(getComputedStyle(document.body).backgroundColor);
    if (bg[3] < 1) bg = [255, 255, 255, 1];
    for (let i = stack.length - 1; i >= 0; i--) bg = over(stack[i], bg);
    return bg;
  };
  const hidden = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return true;
    for (let n = el; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.visibility === 'hidden' || s.display === 'none' || (s.clip === 'rect(0px, 0px, 0px, 0px)') || s.clipPath === 'inset(50%)') return true;
    }
    return false;
  };
  const low = [];
  let checked = 0;
  for (const el of document.body.querySelectorAll('*')) {
    const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ');
    if (!own || hidden(el)) continue;
    const s = getComputedStyle(el);
    if (parseFloat(s.fontSize) < 1) continue;
    checked++;
    let alpha = 1;
    for (let n = el; n; n = n.parentElement) alpha *= parseFloat(getComputedStyle(n).opacity);
    const disabled = !!el.closest(':disabled, [aria-disabled="true"], fieldset[disabled]');
    const bg = bgOf(el);
    const fg = over([...rgba(s.color).slice(0, 3), rgba(s.color)[3] * alpha], bg);
    const r = ratio(fg, bg);
    const size = parseFloat(s.fontSize), weight = parseInt(s.fontWeight, 10);
    const min = size >= 24 || (size >= 18.66 && weight >= 700) ? 3 : 4.5;
    if (r < min) low.push({ text: own.slice(0, 50), ratio: Math.floor(r * 100) / 100, min, color: s.color, bg: `rgb(${bg.slice(0, 3).map(Math.round).join(',')})`, disabled, tag: el.tagName.toLowerCase() });
  }
  const controls = [];
  for (const el of document.querySelectorAll('input:not([type=hidden]), textarea, select')) {
    if (hidden(el)) continue;
    const s = getComputedStyle(el);
    const parentBg = bgOf(el.parentElement);
    const border = rgba(s.borderTopColor);
    const bw = parseFloat(s.borderTopWidth);
    const own = rgba(s.backgroundColor);
    const fill = own[3] > 0 ? over(own, parentBg) : parentBg;
    const edge = Math.max(bw > 0 ? ratio(over(border, parentBg), parentBg) : 0, ratio(fill, parentBg));
    if (el.type !== 'radio' && el.type !== 'checkbox' && edge < 3) controls.push({ name: el.name || el.id, type: el.type, edge: Math.floor(edge * 100) / 100, border: s.borderTopColor, bw });
  }
  const vw = document.documentElement.clientWidth;
  const overflow = [];
  for (const el of document.body.querySelectorAll('*')) {
    if (hidden(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right > vw + 1 || r.left < -1) overflow.push({ tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 60), text: (el.textContent || '').trim().slice(0, 40), left: Math.round(r.left), right: Math.round(r.right) });
  }
  return { checked, low, controls, scrollWidth: document.documentElement.scrollWidth, vw, overflow: overflow.slice(0, 12), squareCards: [...document.querySelectorAll('main *')].filter((e) => { const s = getComputedStyle(e); return parseFloat(s.borderTopWidth) > 0 && s.borderTopLeftRadius === '0px' && e.getBoundingClientRect().width > 200 && !['HR', 'FIELDSET', 'LI', 'TR', 'TD', 'TH', 'DL', 'DT', 'DD', 'TABLE', 'TBODY', 'UL', 'OL', 'SECTION', 'DIV'].includes(e.tagName) || (parseFloat(s.borderTopWidth) > 0 && s.borderTopLeftRadius === '0px' && s.borderRightWidth !== '0px' && e.getBoundingClientRect().width > 200); }).map((e) => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 50)}`).slice(0, 6) };
};

async function audit(tag, p = page) {
  const a = await p.evaluate(auditFn);
  R.steps[`audit ${tag}`] = a;
  const bad = a.low.filter((x) => !x.disabled);
  console.log(`audit ${tag}: ${a.checked} texts, below min ${bad.length} (+${a.low.length - bad.length} disabled), weak inputs ${a.controls.length}, scrollWidth ${a.scrollWidth}/${a.vw}, overflow ${a.overflow.length}, square bordered ${a.squareCards.length}`);
  for (const x of bad.slice(0, 6)) console.log('   low', JSON.stringify(x));
  for (const x of a.controls.slice(0, 4)) console.log('   input', JSON.stringify(x));
  for (const x of a.overflow.slice(0, 4)) console.log('   overflow', JSON.stringify(x));
  for (const x of a.squareCards.slice(0, 4)) console.log('   square', x);
  return a;
}

const headerFn = () => {
  const h = document.querySelector('header');
  const items = [...h.querySelectorAll('a, button, [role=group], [data-testid=current-user], span')].filter((e) => e.matches('a, button, [role=group], [data-testid=current-user]') || /view|xem/i.test(e.textContent || '') && e.children.length === 0);
  return items.map((e) => {
    const r = e.getBoundingClientRect();
    return { tag: e.tagName.toLowerCase(), name: (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40), x: Math.round(r.left * 100) / 100, y: Math.round(r.top * 100) / 100, w: Math.round(r.width * 100) / 100, h: Math.round(r.height * 100) / 100 };
  });
};

const typeFn = () => {
  const pick = (label, el) => {
    if (!el) return [label, null];
    const s = getComputedStyle(el);
    return [label, { family: s.fontFamily.split(',')[0], size: s.fontSize, lh: s.lineHeight, lhRatio: Math.round((parseFloat(s.lineHeight) / parseFloat(s.fontSize)) * 1000) / 1000, weight: s.fontWeight, tracking: s.letterSpacing, fvs: s.fontVariationSettings, numeric: s.fontVariantNumeric, radius: s.borderTopLeftRadius, border: `${s.borderTopWidth} ${s.borderTopColor}`, bg: s.backgroundColor, color: s.color, shadow: s.boxShadow === 'none' ? 'none' : s.boxShadow.slice(0, 60), transition: `${s.transitionProperty.slice(0, 40)} ${s.transitionDuration.slice(0, 30)}` }];
  };
  const h = document.querySelector('header');
  const q = (sel) => h.querySelector(sel);
  const links = [...h.querySelectorAll('a')];
  return Object.fromEntries([
    pick('body', document.body),
    pick('h1', document.querySelector('h1')),
    pick('h2', document.querySelector('main h2')),
    pick('wordmark', links.find((a) => a.textContent.trim() === 'Poke Life')),
    pick('slot badge', [...h.querySelectorAll('span')].find((s) => /view|xem/i.test(s.textContent) && !s.children.length)),
    pick('nav Build a bowl', links.find((a) => a.getAttribute('href') === '/build')),
    pick('nav current', h.querySelector('[aria-current=page]')),
    pick('cart link', links.find((a) => a.getAttribute('href') === '/cart')),
    pick('cart count', q('[data-testid=cart-count]')),
    pick('lang en', q('[role=group] button[lang=en]')),
    pick('lang group', q('[role=group]')),
    pick('sign in', links.find((a) => /sign in|đăng nhập/i.test(a.textContent))),
    pick('sign out', [...h.querySelectorAll('button')].find((b) => /sign out|đăng xuất/i.test(b.textContent))),
    pick('user name', q('[data-testid=current-user] > span:first-child')),
    pick('user email', q('[data-testid=current-user] > span:last-child')),
    pick('header', h),
    pick('current bar ::after', null),
  ].concat([['current bar', (() => { const c = h.querySelector('[aria-current=page]'); if (!c) return null; const s = getComputedStyle(c, '::after'); return { h: s.height, bg: s.backgroundColor, bottom: s.bottom, content: s.content }; })()]]));
};

async function typeProbe(tag, p = page) {
  for (const motion of ['no-preference', 'reduce']) {
    await p.emulateMedia({ reducedMotion: motion });
    log(`type ${tag} motion=${motion}`, await p.evaluate(typeFn));
  }
  await p.emulateMedia({ reducedMotion: 'reduce' });
}

async function tabThrough(tag, p = page) {
  await p.goto(`${WEB}/`);
  await settle(p);
  await p.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
  await p.locator('body').focus().catch(() => {});
  const seen = [];
  for (let i = 0; i < 12; i++) {
    await p.keyboard.press('Tab');
    const f = await p.evaluate(() => {
      const e = document.activeElement;
      if (!e || e === document.body) return null;
      const s = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      return { inHeader: !!e.closest('header'), skip: e.getAttribute('href') === '#main', tag: e.tagName.toLowerCase(), name: (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' '), fv: e.matches(':focus-visible'), outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`, offset: s.outlineOffset, w: Math.round(r.width), h: Math.round(r.height), visible: r.width > 0 && r.height > 0 && r.top >= 0 };
    });
    if (!f) break;
    if (!f.inHeader && !f.skip) break;
    seen.push(f);
    if (i < 9) await p.screenshot({ path: join(OUT, 'shots', `focus-${tag}-${i}.png`), clip: { x: 0, y: 0, width: (await p.viewportSize()).width, height: 200 } });
  }
  log(`tab ${tag}`, seen);
  return seen;
}

try {
  await page.goto(`${WEB}/`);
  await settle();
  log('initial lang', await page.evaluate(() => document.documentElement.lang));

  for (const path of ['/', '/build']) {
    for (const width of [390, 1440]) {
      for (const scheme of ['light', 'dark']) {
        for (const lang of ['en', 'vi']) {
          await setView(width, scheme);
          await page.goto(`${WEB}${path}`);
          await settle();
          await setLang(lang);
          await settle();
          const name = `${path === '/' ? 'menu' : 'builder'}-${width}-${scheme}-${lang}`;
          await capture(name);
          if (width === 390 && scheme === 'light') {
            R.steps[`fonts ${name} h1`] = await families('h1');
            R.steps[`fonts ${name} main p`] = await families('main p');
            R.steps[`fonts ${name} all`] = await families('body *');
            console.log(`fonts ${name}`, JSON.stringify({ h1: R.steps[`fonts ${name} h1`], p: R.steps[`fonts ${name} main p`], all: R.steps[`fonts ${name} all`] }));
          }
          if (lang === 'en' && width === 390) await audit(name);
          if (width === 1440 && lang === 'en') await audit(name);
        }
      }
    }
  }

  await setView(390, 'light');
  await page.goto(`${WEB}/`);
  await settle();
  await setLang('en');
  log('header signed-out 390 aria', await page.getByRole('banner').ariaSnapshot());
  log('header signed-out 390 boxes', await page.evaluate(headerFn));
  log('language buttons', await page.evaluate(() => [...document.querySelectorAll('header [role=group] button')].map((b) => ({ text: b.textContent, lang: b.getAttribute('lang'), pressed: b.getAttribute('aria-pressed') }))));
  log('language group name', await page.evaluate(() => document.querySelector('header [role=group]')?.getAttribute('aria-label')));
  for (const w of [390, 1440]) { await setView(w, 'light'); await page.goto(`${WEB}/build`); await settle(); await typeProbe(`signed-out-build-${w}`); }
  for (const w of [390, 1440]) { await setView(w, 'light'); await page.goto(`${WEB}/`); await settle(); await page.locator('header').screenshot({ path: join(OUT, 'shots', `header-signed-out-${w}-light.png`) }); }
  await setView(390, 'dark'); await page.goto(`${WEB}/`); await settle(); await page.locator('header').screenshot({ path: join(OUT, 'shots', 'header-signed-out-390-dark.png') });
  await setView(390, 'light');
  for (const scheme of ['light', 'dark']) for (const width of [390, 1440]) { await setView(width, scheme); await tabThrough(`signed-out-${width}-${scheme}`); }

  await setView(390, 'light');
  await page.goto(`${WEB}/build`);
  await settle();
  const mark = await page.locator('header svg').first().boundingBox();
  await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
  await page.waitForTimeout(500);
  log('click on bowl mark from /build goes to', new URL(page.url()).pathname);

  await page.goto(`${WEB}/`);
  await settle();
  const demo = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/demo/sandboxes');
  await page.getByRole('button', { name: 'Try the demo' }).click();
  log('demo POST status', (await demo).status());
  await page.getByTestId('current-user').waitFor();
  await settle();
  log('current-user', await page.getByTestId('current-user').innerText());

  for (const width of [390, 1440]) {
    for (const scheme of ['light', 'dark']) {
      for (const lang of ['en', 'vi']) {
        await setView(width, scheme);
        await page.goto(`${WEB}/orders`);
        await settle();
        await setLang(lang);
        await settle();
        const name = `orders-${width}-${scheme}-${lang}`;
        await capture(name);
        if (width === 390 && scheme === 'light') {
          R.steps[`fonts ${name} h1`] = await families('h1');
          R.steps[`fonts ${name} all`] = await families('body *');
          console.log(`fonts ${name}`, JSON.stringify({ h1: R.steps[`fonts ${name} h1`], all: R.steps[`fonts ${name} all`] }));
        }
        if (lang === 'en') await audit(name);
      }
    }
  }

  await setView(390, 'light');
  await setLang('en');
  await page.goto(`${WEB}/`);
  await settle();
  log('header signed-in 390 aria', await page.getByRole('banner').ariaSnapshot());
  log('header signed-in 390 boxes', await page.evaluate(headerFn));
  for (const w of [390, 1440]) { await setView(w, 'light'); await page.goto(`${WEB}/orders`); await settle(); await typeProbe(`signed-in-orders-${w}`); }
  await setView(390, 'light');
  await page.goto(`${WEB}/`);
  await settle();
  for (const scheme of ['light', 'dark']) for (const width of [390, 1440]) { await setView(width, scheme); await tabThrough(`signed-in-${width}-${scheme}`); }
  await setView(1100, 'light');
  await page.goto(`${WEB}/orders`);
  await settle();
  await capture('orders-1100-light-en-header');

  for (const [w, s, n] of [[390, 'light', 'signed-in-390'], [1440, 'light', 'signed-in-1440']]) {
    await setView(w, s);
    await page.goto(`${WEB}/orders`);
    await settle();
    await page.locator('header').screenshot({ path: join(OUT, 'shots', `header-${n}.png`) });
  }

  await setView(390, 'light');
  for (const [state, url] of [['signed-in', '/']]) {
    await page.goto(`${WEB}${url}`);
    await settle();
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(OUT, 'shots', `text200-390-${state}.png`), clip: { x: 0, y: 0, width: 390, height: 600 } });
    log(`text 200% 390 ${state}`, { boxes: await page.evaluate(headerFn), scrollWidth: await page.evaluate(() => document.documentElement.scrollWidth) });
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  }

  await setView(390, 'light');
  const summary = await (async () => {
    await page.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
    for (const slug of ['rice', 'salmon', 'edamame', 'shoyu']) await page.locator(`li[data-slug="${slug}"]`).locator('[data-action="add"]').click();
    return page.getByTestId('bowl-summary');
  })();
  await settle();
  log('bowl summary kcal', await summary.locator('[data-field="kcal"]').innerText());
  await capture('builder-390-light-en-selected');
  await audit('builder-390-light-en-selected');
  await setView(390, 'dark');
  await capture('builder-390-dark-en-selected');
  await audit('builder-390-dark-en-selected');
  await setView(390, 'light');
  await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await page.waitForURL('**/cart');
  await settle();
  log('cart count after add', await page.getByTestId('cart-count').innerText());
  for (const s of ['light', 'dark']) for (const w of [390, 1440]) { await setView(w, s); await settle(); await capture(`cart-${w}-${s}-en`); await audit(`cart-${w}-${s}-en`); }
  await setView(390, 'light');
  await page.getByRole('link', { name: 'Checkout', exact: true }).click();
  await page.waitForURL('**/checkout');
  await settle();
  for (const s of ['light', 'dark']) for (const w of [390, 1440]) { await setView(w, s); await settle(); await capture(`checkout-${w}-${s}-en`); await audit(`checkout-${w}-${s}-en`); }
  await setView(390, 'light');
  await page.getByLabel('Cash on delivery').check();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL(/\/order-placed\/[0-9a-f-]{36}$/);
  await settle();
  const placedUrl = new URL(page.url()).pathname;
  log('order placed page', { url: placedUrl, status: await page.getByTestId('order-placed').getAttribute('data-status'), text: (await page.getByTestId('order-placed').innerText()).replace(/\s+/g, ' ') });
  for (const s of ['light', 'dark']) for (const w of [390, 1440]) { await setView(w, s); await settle(); await capture(`order-placed-${w}-${s}-en`); await audit(`order-placed-${w}-${s}-en`); }
  await setView(390, 'light');
  await page.getByRole('link', { name: 'See this order' }).click();
  await page.waitForURL(/\/orders\/[0-9a-f-]{36}$/);
  await settle();
  log('order page', { url: new URL(page.url()).pathname, status: await page.getByTestId('status').innerText().catch(() => null), placedShown: await page.getByText('Placed', { exact: true }).first().isVisible().catch(() => false) });
  for (const s of ['light', 'dark']) for (const w of [390, 1440]) { await setView(w, s); await settle(); await capture(`order-${w}-${s}-en`); await audit(`order-${w}-${s}-en`); }

  await setView(390, 'light');
  await page.goto(`${WEB}/build`);
  await settle();
  for (const slug of ['rice', 'salmon']) await page.locator(`li[data-slug="${slug}"]`).locator('[data-action="add"]').click();
  await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await page.waitForURL('**/cart');
  await page.getByRole('link', { name: 'Checkout', exact: true }).click();
  await page.waitForURL('**/checkout');
  await page.getByLabel('Card (simulated)').check();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL(/\/pay\/[0-9a-f-]{36}$/);
  await settle();
  for (const s of ['light', 'dark']) for (const w of [390, 1440]) { await setView(w, s); await settle(); await capture(`pay-${w}-${s}-en`); await audit(`pay-${w}-${s}-en`); }
  await setView(390, 'light');
  await page.goto(`${WEB}/orders`);
  await settle();
  for (const s of ['light', 'dark']) { await setView(390, s); await settle(); await capture(`orders-list-390-${s}-en`); await audit(`orders-list-390-${s}-en`); }

  const fresh = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p2 = await fresh.newPage();
  watch(p2, 'signed-out');
  for (const path of ['/login', '/register', '/cart', '/checkout', '/orders', '/no-such-page', '/admin/login']) {
    for (const s of ['light', 'dark']) for (const w of [390, 1440]) {
      await setView(w, s, p2);
      await p2.goto(`${WEB}${path}`);
      await settle(p2);
      const n = `so${path.replace(/\//g, '-')}-${w}-${s}`;
      await capture(n, p2);
      await audit(n, p2);
    }
  }
  await fresh.close();
} catch (e) {
  R.errors.push(`script ${e.stack}`);
  console.log('SCRIPT ERROR', e.stack);
  await page.screenshot({ path: join(OUT, 'shots', 'script-error.png'), fullPage: true }).catch(() => {});
} finally {
  R.shots = shots;
  writeFileSync(join(OUT, 'results.json'), JSON.stringify(R, null, 1));
  const other = [...new Set(R.requests.map((r) => new URL(r.url).origin))].filter((o) => o !== origin && !o.startsWith('data:'));
  const fonts = R.requests.filter((r) => r.type === 'font' || /\.woff2?($|\?)/.test(r.url));
  console.log('requests', R.requests.length, 'origins other than the web app:', JSON.stringify(other));
  console.log('font requests:', fonts.length, JSON.stringify([...new Set(fonts.map((f) => f.url.replace(origin, '')))].sort()));
  console.log('font requests off origin or outside /fonts/:', fonts.filter((f) => !f.url.startsWith(`${origin}/fonts/`)).length);
  console.log('captures', shots.length);
  console.log('errors', JSON.stringify(R.errors, null, 1));
  await browser.close();
}
