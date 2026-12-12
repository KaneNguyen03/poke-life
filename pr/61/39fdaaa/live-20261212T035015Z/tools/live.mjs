import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const repo = process.env.REPO;
const require = createRequire(`${repo}/package.json`);
const { chromium } = require('playwright');
const base = process.env.WEB;
const out = process.env.OUT;
const capture = process.env.CAPTURE !== '0';
const heights = { 390: 844, 1440: 900, 1200: 900 };
const VARIANTS = [];
for (const width of [390, 1440]) for (const scheme of ['light', 'dark']) for (const lang of ['en', 'vi']) VARIANTS.push({ width, scheme, lang });

const log = (step, data) => console.log(JSON.stringify({ step, ...data }));

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();

async function setLang(lang) {
  if ((await page.locator('html').getAttribute('lang')) === lang) return;
  await page.getByRole('banner').getByRole('button', { name: lang, exact: true }).click();
  await page.waitForFunction((l) => document.documentElement.lang === l, lang);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function view(width, scheme, lang, reducedMotion = 'reduce') {
  await page.setViewportSize({ width, height: heights[width] ?? 900 });
  await page.emulateMedia({ colorScheme: scheme, reducedMotion });
  await setLang(lang);
}

async function settle() {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += window.innerHeight / 2) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    window.scrollTo(0, 0);
    await Promise.all([...document.images].map((img) => (img.complete ? null : new Promise((r) => img.addEventListener('load', r, { once: true })))));
  });
  await page.waitForTimeout(250);
}

async function captureAll(name) {
  if (!capture) return;
  for (const { width, scheme, lang } of VARIANTS) {
    await view(width, scheme, lang);
    await settle();
    const file = `${out}/${name}-${width}-${scheme}-${lang}.png`;
    await page.screenshot({ path: file, fullPage: true });
    log('capture', { file });
  }
  await view(390, 'light', 'en');
}

function targetsUnder44() {
  return [...document.querySelectorAll('header a, header button, main a, main button, footer a, footer button')]
    .filter((el) => {
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) return false;
      if (el.closest('p') && el.tagName === 'A' && el.closest('p').textContent.trim() !== el.textContent.trim()) return false;
      return r.width < 44 || r.height < 44;
    })
    .map((el) => {
      const r = el.getBoundingClientRect();
      return `${el.getAttribute('aria-label') ?? el.textContent.trim().slice(0, 30)} ${r.width.toFixed(1)}x${r.height.toFixed(1)}`;
    });
}

function solidBrandActions() {
  const brand = getComputedStyle(document.documentElement).getPropertyValue('--color-brand').trim();
  const probe = document.createElement('span');
  probe.style.color = brand;
  document.body.append(probe);
  const brandRgb = getComputedStyle(probe).color;
  probe.remove();
  return [...document.querySelectorAll('a, button')]
    .filter((el) => el.getAttribute('aria-pressed') !== 'true')
    .filter((el) => el.getBoundingClientRect().width > 1 && getComputedStyle(el).backgroundColor === brandRgb)
    .map((el) => el.textContent.trim() || el.getAttribute('aria-label'));
}

async function mainActions(label) {
  for (const scheme of ['light', 'dark']) {
    for (const width of [390, 1440]) {
      await view(width, scheme, 'en');
      log('main-action', { page: label, scheme, width, solidBrand: await page.evaluate(solidBrandActions) });
    }
  }
  await view(390, 'light', 'en');
}

async function firstScreen(name, scheme, lang) {
  if (!capture) return;
  await view(390, scheme, lang);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(250);
  const file = `${out}/${name}-390-${scheme}-${lang}-first-screen.png`;
  await page.screenshot({ path: file });
  log('capture', { file });
  await view(390, 'light', 'en');
}

async function targets(label) {
  await view(390, 'light', 'en');
  log('targets-44', { page: label, width: 390, under44: await page.evaluate(targetsUnder44) });
}

await page.goto(base + '/build');
await page.locator('li[data-slug="brown-rice"]').waitFor();
await page.evaluate(() => document.fonts.ready.then(() => undefined));
const row = (slug) => page.locator(`li[data-slug="${slug}"]`);
for (const slug of ['brown-rice', 'salmon', 'edamame', 'avocado', 'cucumber', 'spicy-mayo', 'crispy-onion']) await row(slug).locator('[data-action=add]').click();
await row('salmon').locator('[data-action=increment]').click();
await row('cucumber').locator('[data-action=increment]').click();
await row('cucumber').locator('[data-action=increment]').click();
const summary = page.getByTestId('bowl-summary');
log('reference-bowl', {
  kcal: await summary.locator('[data-field=kcal]').textContent(),
  price: await summary.locator('[data-field=price]').textContent(),
  cucumberPlusDisabled: await row('cucumber').locator('[data-action=increment]').isDisabled(),
  cucumberMaxPill: (await row('cucumber').getByText(/^Max 3$/).count()) === 1,
  addToCartEnabled: await summary.getByRole('button', { name: 'Add to cart', exact: true }).isEnabled(),
});

await view(390, 'light', 'en');
log('scroll-padding', await page.evaluate(() => ({
  html: getComputedStyle(document.documentElement).scrollPaddingBottom,
  bar: Math.round(document.querySelector('[data-testid="bowl-summary"]').getBoundingClientRect().height),
})));
await page.evaluate(() => window.scrollTo(0, 0));
await page.locator('header a').first().focus();
const hidden = [];
const stops = [];
let tabs = 0;
for (; tabs < 200; tabs += 1) {
  await page.keyboard.press('Tab');
  const state = await page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return { done: true };
    const bar = document.querySelector('[data-testid="bowl-summary"]');
    const r = el.getBoundingClientRect();
    const b = bar.getBoundingClientRect();
    const inBar = bar.contains(el);
    const inFooter = !!el.closest('footer');
    return {
      done: inFooter,
      name: el.getAttribute('aria-label') ?? el.textContent.trim().slice(0, 30),
      covered: !inBar && r.bottom > b.top + 0.5 && r.top < b.bottom,
      offscreen: r.bottom > window.innerHeight || r.top < 0,
    };
  });
  stops.push(state.name ?? (state.done ? '(end)' : ''));
  if (state.done) break;
  if (state.covered || state.offscreen) hidden.push(state.name);
}
log('tab-under-bar', { width: 390, tabStops: tabs, hiddenOrCovered: hidden, stops });

await targets('/build');
await mainActions('/build');

await view(390, 'light', 'en');
log('disc-ring-light', await page.evaluate(() =>
  ['rice', 'tofu'].map((slug) => {
    const disc = document.querySelector(`li[data-slug="${slug}"] span.ring-1`);
    return { slug, boxShadow: getComputedStyle(disc).boxShadow };
  }),
));

for (const scheme of ['light', 'dark']) {
  await view(1440, scheme, 'en');
  log('card-shadow', {
    scheme,
    summaryCard: await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="bowl-summary"]')).boxShadow),
  });
}

for (const reducedMotion of ['reduce', 'no-preference']) {
  await view(390, 'light', 'en', reducedMotion);
  log('motion', {
    reducedMotion,
    ingredientAdd: await page.evaluate(() => getComputedStyle(document.querySelector('[data-action=add]')).transitionDuration),
    addToCart: await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="bowl-summary"] button')).transitionDuration),
  });
}

await captureAll('build');
await firstScreen('build', 'light', 'en');

await view(390, 'light', 'en');
await summary.getByRole('button', { name: 'Add to cart', exact: true }).click();
await page.waitForURL('**/cart');
await page.goto(base + '/');
await page.getByTestId('product-card').first().waitFor();
await page.getByRole('button', { name: 'Add to cart: Classic Salmon' }).click();
log('cart-count', { count: await page.getByTestId('cart-count').textContent() });

await targets('/');
await mainActions('/ (no session)');
for (const scheme of ['light', 'dark']) {
  await view(1440, scheme, 'en');
  log('card-shadow', {
    scheme,
    bowlCard: await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="product-card"]')).boxShadow),
  });
}
for (const reducedMotion of ['reduce', 'no-preference']) {
  await view(390, 'light', 'en', reducedMotion);
  log('motion', {
    reducedMotion,
    bowlCard: await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="product-card"]')).transitionDuration),
    tryTheDemo: await page.evaluate(() => getComputedStyle([...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Try the demo')).transitionDuration),
  });
}
await captureAll('menu');
await firstScreen('menu', 'dark', 'en');
await firstScreen('menu', 'light', 'vi');

await page.goto(base + '/cart');
await page.getByTestId('cart-line').first().waitFor();
log('cart', {
  lines: await page.getByTestId('cart-line').locator('[data-field=name]').allTextContents(),
  subtotal: await page.getByTestId('cart-subtotal').textContent(),
});
await targets('/cart');
await mainActions('/cart');
for (const scheme of ['light', 'dark']) {
  await view(1440, scheme, 'en');
  log('card-shadow', {
    scheme,
    cartLinesCard: await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="cart-line"]').parentElement).boxShadow),
  });
}
await captureAll('cart');

await page.goto(base + '/');
await view(1280, 'light', 'en');
await page.getByRole('button', { name: 'Try the demo' }).click();
await page.getByTestId('current-user').waitFor();
await page.getByRole('button', { name: 'Open admin view' }).waitFor();
await mainActions('/ (demo running)');
log('demo-panel', { openAdminView: await page.evaluate(() => getComputedStyle([...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Open admin view')).backgroundColor) });

function headerRow() {
  const banner = document.querySelector('header');
  const badge = [...banner.querySelectorAll('span')].find((el) => getComputedStyle(el).pointerEvents === 'none');
  const items = [...banner.querySelectorAll('a, button, [data-testid="current-user"]'), badge].filter((el) => el.getBoundingClientRect().width > 1);
  const boxes = items.map((el) => ({ el, name: el.textContent.trim().slice(0, 24), r: el.getBoundingClientRect() }));
  const centers = boxes.map(({ r }) => r.top + r.height / 2);
  const overlaps = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) =>
    !a.el.contains(b.el) && !b.el.contains(a.el) &&
    !(a.el.matches('a[href="/"]') && b.el === badge) &&
    Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 1 &&
    Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 1).map((b) => `${a.name} / ${b.name}`));
  const user = banner.querySelector('[data-testid="current-user"]');
  return {
    oneRow: Math.max(...centers) - Math.min(...centers) < 12,
    centerSpreadPx: Math.round(Math.max(...centers) - Math.min(...centers)),
    overlaps,
    name: user.querySelector('[aria-hidden="true"]').textContent,
    accessibleText: user.textContent.replace(user.querySelector('[aria-hidden="true"]').textContent, ''),
    nameWidthPx: Math.round(user.getBoundingClientRect().width),
    ellipsis: user.scrollWidth > user.clientWidth && getComputedStyle(user).textOverflow === 'ellipsis',
    nameLines: Math.round(user.getBoundingClientRect().height / parseFloat(getComputedStyle(user).lineHeight)),
    email: /@/.test(banner.textContent),
  };
}

async function headerCells(label) {
  for (const lang of ['en', 'vi']) {
    for (const width of [1200, 1440]) {
      await view(width, 'light', lang);
      log('header', { name: label, lang, width, ...(await page.evaluate(headerRow)) });
      if (capture) await page.screenshot({ path: `${out}/header-${label.replace(/\W+/g, '-')}-${width}-${lang}.png`, clip: { x: 0, y: 0, width, height: 90 } });
    }
  }
  await view(1280, 'light', 'en');
}

await headerCells('short');
execFileSync('scripts/docker.sh', ['compose', '-f', 'infra/compose.dev.yml', 'exec', '-T', 'db', 'psql', '-U', 'poke', '-d', process.env.DB, '-qc',
  "update users set name = 'Nguyễn Thị Minh Khai' where role = 'CUSTOMER' and sandbox_id is not null"], { cwd: repo });
await page.reload();
await page.getByTestId('current-user').waitFor();
await headerCells('long');

await browser.close();
