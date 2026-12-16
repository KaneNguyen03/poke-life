import { CAPS, capture, chromium, pageMetrics, save, setLang, setState, step } from './lib.mjs';

const BASE = process.env.BASE;
const LONG = 'Nguyễn Thị Minh Khai';
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: BASE, reducedMotion: 'reduce' });
const page = await context.newPage();

const label = () =>
  page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    return (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ');
  });

const focusInfo = (barSel) =>
  page.evaluate((sel) => {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    const r = el.getBoundingClientRect();
    const bar = sel ? document.querySelector(sel) : null;
    const b = bar?.getBoundingClientRect();
    const inBar = bar ? bar.contains(el) : false;
    const s = getComputedStyle(el);
    return {
      name: (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50),
      covered: Boolean(b) && !inBar && r.bottom > b.top + 0.5 && r.top < b.bottom,
      coveredPx: b && !inBar ? Math.max(0, Math.round(Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top))) : 0,
      h: Math.round(r.height),
      offscreen: r.bottom > window.innerHeight + 0.5 || r.top < -0.5,
      ring: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`,
    };
  }, barSel);

const trail = [];
async function tabTo(target, barSel = null) {
  for (let i = 0; i < 300; i++) {
    await page.keyboard.press('Tab');
    const info = await focusInfo(barSel);
    if (info) trail.push(info);
    if ((await label()) === target) return i + 1;
  }
  throw new Error(`no Tab stop named ${target}`);
}
async function press(target, barSel = null) {
  const n = await tabTo(target, barSel);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(120);
  return n;
}

async function walkFromTop(barSel) {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    document.querySelector('header a').focus();
  });
  const stops = [];
  for (let i = 0; i < 120; i++) {
    const info = await focusInfo(barSel);
    if (!info) break;
    stops.push(info);
    await page.keyboard.press('Tab');
    if (stops.length > 3 && (await label()) === stops[0].name) break;
  }
  return { stops: stops.length, covered: stops.filter((s) => s.covered), noRing: stops.filter((s) => !s.ring.startsWith('solid 3px')) };
}

async function solids(tag) {
  const out = {};
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.waitForTimeout(80);
    out[scheme] = (await pageMetrics(page)).solid.filter((s) => s.pressed !== 'true').map((s) => s.name);
  }
  await page.emulateMedia({ colorScheme: 'light' });
  return { state: tag, ...out };
}

const boxShadow = (loc) => loc.first().evaluate((el) => getComputedStyle(el).boxShadow);
async function shadowBoth(entries) {
  const out = {};
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.waitForTimeout(80);
    out[scheme] = {};
    for (const [n, loc] of entries) out[scheme][n] = (await loc.count()) ? (await boxShadow(loc)).replace(/rgba\(0, 0, 0, 0\) 0px 0px 0px 0px, /g, '') : 'absent';
  }
  await page.emulateMedia({ colorScheme: 'light' });
  return out;
}

// A: the session is being checked (refresh held)
await step('21-session-unknown', async () => {
  let release;
  const gate = new Promise((r) => { release = r; });
  await page.route('**/api/v1/auth/refresh', async (route) => {
    await gate;
    await route.continue().catch(() => undefined);
  });
  await page.goto('/');
  await page.waitForTimeout(800);
  const banner = page.getByRole('banner');
  const aria = await banner.ariaSnapshot();
  const held = await banner.evaluate((b) => {
    const spans = [...b.querySelectorAll('span')].filter((s) => s.textContent === 'Sign in' || s.textContent.includes('Checking'));
    return spans.map((s) => ({ text: s.textContent, cls: s.className.slice(0, 80), visibility: getComputedStyle(s).visibility, ariaHidden: s.getAttribute('aria-hidden'), tabIndex: s.tabIndex, w: Math.round(s.getBoundingClientRect().width), h: Math.round(s.getBoundingClientRect().height) }));
  });
  await page.evaluate(() => document.querySelector('header a').focus());
  const stops = [];
  for (let i = 0; i < 12; i++) {
    stops.push(await label());
    await page.keyboard.press('Tab');
  }
  const headerHeight = await banner.evaluate((b) => b.getBoundingClientRect().height);
  release();
  await page.waitForTimeout(500);
  await page.unroute('**/api/v1/auth/refresh').catch(() => undefined);
  await page.getByRole('banner').locator('a[href="/login"]').waitFor();
  const after = await banner.evaluate((b) => b.getBoundingClientRect().height);
  return { aria, held, stops, headerHeightWhileChecking: headerHeight, headerHeightAfter: after };
});

// B: builder empty, by keyboard; then the reference bowl by keyboard alone
await step('22-builder-empty', async () => {
  await page.goto('/build');
  await page.locator('[data-category]').first().waitFor();
  return solids('builder empty');
});

await step('23-keyboard-flow', async () => {
  await page.goto('/');
  await page.locator('[data-slug="classic-salmon"]').waitFor();
  trail.length = 0;
  const log = [];
  log.push(['menu add Classic Salmon', await press('Add to cart: Classic Salmon')]);
  log.push(['header Build a bowl', await press('Build a bowl')]);
  await page.waitForURL('**/build');
  await page.locator('[data-category]').first().waitFor();
  const bar = '[data-testid="bowl-summary"]';
  for (const [kind, name] of [
    ['Add', 'Brown rice'], ['Add', 'Salmon'], ['more', 'Salmon'], ['Add', 'Edamame'], ['Add', 'Avocado'],
    ['Add', 'Cucumber'], ['more', 'Cucumber'], ['more', 'Cucumber'], ['Add', 'Spicy mayo'], ['Add', 'Crispy onion'],
  ]) {
    const target = kind === 'Add' ? `Add ${name}` : `One more portion of ${name}`;
    log.push([target, await press(target, bar)]);
  }
  const s = page.getByTestId('bowl-summary');
  const quote = [await s.locator('[data-field="kcal"]').textContent(), await s.locator('[data-field="price"]').textContent()];
  const coveredOnBuild = trail.filter((t) => t.covered);
  const builderValid = await solids('builder valid bowl');
  const walk100 = await walkFromTop(bar);
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await page.waitForTimeout(100);
  const walk200 = await walkFromTop(bar);
  const barAt200 = await s.evaluate((el) => Math.round(el.getBoundingClientRect().height));
  const spbAt200 = await page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingBottom);
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  const bottomBar = await shadowBoth([['bottom bar 390', s]]);
  await page.setViewportSize({ width: 1440, height: 900 });
  const desk = await shadowBoth([
    ['summary card 1440', s],
    ['ingredient selected', page.locator('li[data-slug="salmon"]')],
    ['ingredient unselected', page.locator('li[data-slug="rice"]')],
  ]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => document.querySelector('header a').focus());
  trail.length = 0;
  log.push(['Add to cart', await press('Add to cart', bar)]);
  await page.waitForURL('**/cart');
  await page.getByTestId('cart-line').nth(1).waitFor();
  const cartLines = await solids('cart with lines');
  log.push(['cart more Custom bowl', await press('One more Custom bowl')]);
  const qty = await page.locator('[data-kind="CUSTOM_BOWL"] [data-field="quantity"]').textContent();
  const lessLabel = await page.locator('[data-kind="CUSTOM_BOWL"] [data-action="decrement"]').getAttribute('aria-label');
  log.push(['cart remove Classic Salmon', await press('Remove Classic Salmon')]);
  const linesLeft = await page.getByTestId('cart-line').count();
  const focusAfterRemove = await label();
  log.push(['Checkout', await press('Checkout')]);
  await page.waitForURL('**/checkout');
  return { log, quote, coveredOnBuild, builderValid, walk100, walk200, barAt200, spbAt200, bottomBar, desk, cartLines, qty, lessLabel, linesLeft, focusAfterRemove, url: page.url().replace(BASE, '') };
});

// C: cart empty
await step('24-cart-empty', async () => {
  await page.goto('/cart');
  await page.getByTestId('cart-line').first().waitFor();
  await page.locator('[data-action="remove"]').first().click();
  await page.getByRole('link', { name: 'Build a bowl' }).last().waitFor();
  const r = await solids('cart empty');
  await capture(page, 'cart-390-light-en-empty', false);
  return r;
});

// D: menu without a session, shadows and main action under reduced motion
await step('25-menu-reduce', async () => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try the demo' }).waitFor();
  const noSession = await solids('menu no session');
  await page.setViewportSize({ width: 1440, height: 900 });
  const sh = await shadowBoth([
    ['bowl card', page.locator('[data-slug="classic-salmon"]')],
    ['side card', page.locator('[data-slug="miso-soup"]')],
  ]);
  await page.setViewportSize({ width: 390, height: 844 });
  return { noSession, shadows: sh };
});

// E: one demo, then the 320 px 200 % cell with the short and the long name
await step('26-demo-and-320', async () => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole('button', { name: 'Try the demo' }).click();
  await page.getByTestId('current-user').waitFor();
  await page.getByRole('button', { name: 'Open admin view' }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  const demoRunning = await solids('menu with a demo running');
  const probe = () =>
    page.evaluate(() => {
      const div = document.querySelector('[data-testid="current-user"]').parentElement;
      const kids = [...div.children].map((c) => ({ tag: c.tagName, text: c.textContent.slice(0, 30), w: Math.round(c.getBoundingClientRect().width), right: Math.round(c.getBoundingClientRect().right), minW: getComputedStyle(c).minWidth, ws: getComputedStyle(c).whiteSpace }));
      const container = div.parentElement;
      return {
        scrollWidth: document.documentElement.scrollWidth,
        div: { w: Math.round(div.getBoundingClientRect().width), right: Math.round(div.getBoundingClientRect().right), flexWrap: getComputedStyle(div).flexWrap },
        container: { w: Math.round(container.getBoundingClientRect().width), right: Math.round(container.getBoundingClientRect().right) },
        kids,
      };
    });
  const cells = {};
  for (const lang of ['en', 'vi']) {
    await setLang(page, lang);
    for (const width of [320, 340, 360]) {
      await page.setViewportSize({ width, height: 844 });
      for (const size of ['175%', '200%']) {
        await page.evaluate((s) => { document.documentElement.style.fontSize = s; }, size);
        await page.waitForTimeout(60);
        cells[`short ${lang} ${width} ${size}`] = await probe();
      }
    }
  }
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  await setLang(page, 'en');
  await page.route('**/api/v1/**', async (route) => {
    const response = await route.fetch();
    const type = response.headers()['content-type'] ?? '';
    if (!type.includes('json')) return route.fulfill({ response });
    const body = (await response.text()).replaceAll('"name":"Demo guest"', `"name":"${LONG}"`);
    return route.fulfill({ response, body });
  });
  await page.reload();
  await page.getByTestId('current-user').waitFor();
  for (const lang of ['en', 'vi']) {
    await setLang(page, lang);
    for (const width of [320, 340]) {
      await page.setViewportSize({ width, height: 844 });
      for (const size of ['175%', '200%']) {
        await page.evaluate((s) => { document.documentElement.style.fontSize = s; }, size);
        await page.waitForTimeout(60);
        cells[`long ${lang} ${width} ${size}`] = await probe();
      }
    }
  }
  await page.setViewportSize({ width: 320, height: 844 });
  await setLang(page, 'en');
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; window.scrollTo(0, 0); });
  await page.getByRole('banner').screenshot({ path: `${CAPS}/header-long-320-200pct-en.png` });
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.getByRole('banner').screenshot({ path: `${CAPS}/header-long-1200-en-recheck.png` });
  return { demoRunning, cells };
});

await browser.close();
