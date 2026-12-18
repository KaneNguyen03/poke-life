import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, fillCart, REFERENCE_BOWL, setLocale, WEB } from './lib13d.mjs';

const LOG = process.argv[2];
const CAPS = `${LOG}/captures`;
mkdirSync(CAPS, { recursive: true });
const VISITOR = process.argv[3] ?? '198.51.100.50';
const redact = (value) => JSON.parse(JSON.stringify(value).replaceAll(WEB, '<web>'));
const log = (name, value) => {
  writeFileSync(`${LOG}/${name}.json`, `${JSON.stringify(redact(value), null, 1)}\n`);
  console.log(name, JSON.stringify(redact(value)).slice(0, 400));
};
const BRAND = { light: 'rgb(196, 71, 31)', dark: 'rgb(242, 128, 92)' };
const HIGHLIGHT_LIGHT = 'rgb(255, 241, 201)';

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  colorScheme: 'light',
  extraHTTPHeaders: { 'cf-connecting-ip': VISITOR },
});
const page = await context.newPage();

async function settle(p = page) {
  await p.waitForLoadState('networkidle');
  await p.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));
}

async function solidActions(p = page, scheme = 'light') {
  return p.evaluate((brand) =>
    [...document.querySelectorAll('a, button')]
      .filter((el) => el.getAttribute('aria-pressed') !== 'true' && getComputedStyle(el).backgroundColor === brand && el.getBoundingClientRect().width > 0)
      .map((el) => el.textContent.trim()),
  BRAND[scheme]);
}

const captured = [];
async function captureAll(name, path, p = page) {
  for (const scheme of ['light', 'dark']) {
    for (const locale of ['en', 'vi']) {
      for (const width of [390, 1440]) {
        await p.setViewportSize({ width, height: width === 390 ? 844 : 900 });
        await p.emulateMedia({ colorScheme: scheme });
        if (path) await p.goto(`${WEB}${path}`);
        await setLocale(p, locale);
        await settle(p);
        const file = `${name}-${width}-${scheme}-${locale}.png`;
        await p.screenshot({ path: `${CAPS}/${file}`, fullPage: true });
        captured.push(file);
      }
    }
  }
  await p.emulateMedia({ colorScheme: 'light' });
  await setLocale(p, 'en');
  await p.setViewportSize({ width: 390, height: 844 });
}

const sandbox = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/demo/sandboxes');
await page.goto(`${WEB}/`);
await page.getByRole('button', { name: 'Try the demo' }).click();
log('03-try-demo', { status: (await sandbox).status() });
await page.getByRole('button', { name: 'Try the demo' }).waitFor({ state: 'hidden' });

const header = page.getByRole('banner');
await header.getByRole('link', { name: 'Build a bowl' }).click();
for (const [slug, count] of REFERENCE_BOWL) {
  const row = page.locator(`li[data-slug="${slug}"]`);
  await row.locator('[data-action="add"]').click();
  for (let i = 1; i < count; i += 1) await row.locator('[data-action="increment"]').click();
}
const bowlSummary = (await page.getByTestId('bowl-summary').innerText()).replace(/\s+/g, ' ');
log('04-reference-bowl', { summary: bowlSummary, has924: bowlSummary.includes('924 kcal'), has186000: bowlSummary.includes('186,000') });
await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
await page.waitForURL('**/cart');
await page.goto(`${WEB}/`);
await page.locator('[data-slug="classic-salmon"] [data-action="add-to-cart"]').click();
await page.locator('[data-slug="miso-soup"] [data-action="add-to-cart"]').click();
await page.locator('[data-slug="miso-soup"] [data-action="add-to-cart"]').click();

await page.goto(`${WEB}/checkout`);
await settle();
log('05-checkout-signed-in', { solid: await solidActions() });
await captureAll('checkout', '/checkout');

await page.goto(`${WEB}/checkout`);
await page.getByLabel('Cash on delivery').check();
await page.getByRole('button', { name: 'Place order', exact: true }).click();
await page.waitForURL('**/order-placed/*');
const orderId = page.url().split('/').at(-1);
await settle();
log('06-order-placed', { status: await page.getByTestId('order-placed').getAttribute('data-status'), solid: await solidActions() });
await captureAll('order-placed', `/order-placed/${orderId}`);

await page.goto(`${WEB}/orders/${orderId}`);
await settle();
const field = (name) => page.locator(`[data-testid="order"] [data-field="${name}"]`).first().innerText();
log('07-order-page', {
  total: await field('total'),
  delivery: await field('delivery'),
  subtotal: await field('subtotal'),
  status: await field('status'),
  cancelShown: await page.locator('[data-action="cancel"]').isVisible(),
  solid: await solidActions(),
});
await page.locator('[data-action="cancel"]').click();
log('07b-order-asking-cancel', { solid: await solidActions(), buttons: await page.locator('main button').allInnerTexts() });
await page.locator('[data-action="keep"]').click();
await captureAll('order-before', `/orders/${orderId}`);
await captureAll('orders', '/orders');
await page.goto(`${WEB}/orders`);
await settle();
log('08-orders', { solid: await solidActions() });

await page.goto(`${WEB}/orders/${orderId}`);
await settle();
const refreshed = new Promise((resolve) => {
  const take = (response) => {
    const request = response.request();
    if (request.method() === 'POST' && new URL(response.url()).pathname === '/api/v1/auth/refresh' && request.headers()['x-poke-slot'] === 'admin' && response.ok()) {
      context.off('response', take);
      void response.json().then((body) => resolve(body.accessToken));
    }
  };
  context.on('response', take);
});
const opened = context.waitForEvent('page');
await page.goto(`${WEB}/`);
await page.getByRole('button', { name: 'Open admin view' }).click();
const adminPage = await opened;
const adminToken = await refreshed;
await adminPage.waitForURL('**/admin');
log('09-open-admin-view', { adminUrl: adminPage.url(), solidOnMenuWithDemo: await solidActions() });

const motion = page;
const still = await context.newPage();
await still.emulateMedia({ reducedMotion: 'reduce' });
for (const p of [motion, still]) {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(`${WEB}/orders/${orderId}`);
  await settle(p);
}

const sampler = (p) =>
  p.evaluate(
    () =>
      new Promise((resolve) => {
        const started = performance.now();
        const samples = [];
        let seenAt = null;
        const tick = () => {
          const t = Math.round(performance.now() - started);
          const li = document.querySelector('[data-testid="timeline"] li[data-arrived]');
          const status = document.querySelector('[data-testid="order"] [data-field="status"]')?.textContent;
          if (li && seenAt === null) seenAt = t;
          if (li) {
            const layer = getComputedStyle(li, '::before');
            samples.push({ t, sinceArrival: t - seenAt, status: li.dataset.status, row: getComputedStyle(li).backgroundColor, bg: layer.content === 'none' ? 'no layer' : layer.backgroundColor, opacity: Number(layer.opacity), header: status, cancel: !!document.querySelector('[data-action="cancel"]') });
          }
          if (t > 6000) resolve({ seenAt, samples });
          else setTimeout(tick, 100);
        };
        tick();
      }),
  );
const watchMotion = sampler(motion);
const watchStill = sampler(still);
const moved = await adminPage.evaluate(
  async ({ id, token }) => {
    const started = performance.now();
    const response = await fetch(`/api/v1/admin/orders/${id}/transition`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ to: 'PREPARING' }),
    });
    return { status: response.status, ms: Math.round(performance.now() - started) };
  },
  { id: orderId, token: adminToken },
);
const [withMotion, reduced] = await Promise.all([watchMotion, watchStill]);
const pick = (run, at) => run.samples.find((s) => s.sinceArrival >= at) ?? null;
log('10-preparing-live', {
  transition: moved,
  motion: { arrivedAfterMs: withMotion.seenAt, at0: pick(withMotion, 0), at900: pick(withMotion, 900), at1500: pick(withMotion, 1500), at2000: pick(withMotion, 2000), at2500: pick(withMotion, 2500), at3200: pick(withMotion, 3200), at4000: pick(withMotion, 4000) },
  reducedMotion: { arrivedAfterMs: reduced.seenAt, at0: pick(reduced, 0), at3200: pick(reduced, 3200), at5000: pick(reduced, 5000) },
  highlightLight: HIGHLIGHT_LIGHT,
});
writeFileSync(`${LOG}/10b-samples.json`, JSON.stringify({ withMotion, reduced }, null, 1));
await captureAll('order-after', null, motion);
await captureAll('order-after-reduced-motion', null, still);

await fillCart(page);
await page.goto(`${WEB}/checkout`);
await page.getByLabel('Card (simulated)').check();
await page.getByRole('button', { name: 'Place order', exact: true }).click();
await page.waitForURL('**/pay/*');
const cardId = page.url().split('/').at(-1);
await settle();
log('11-pay-before', { state: await page.getByTestId('pay').getAttribute('data-state'), amount: await page.getByTestId('pay-amount').innerText(), solid: await solidActions() });
await captureAll('pay', `/pay/${cardId}`);
await page.goto(`${WEB}/order-placed/${cardId}`);
await settle();
log('11b-order-placed-awaiting', { solid: await solidActions() });
await page.goto(`${WEB}/orders/${cardId}`);
await settle();
log('11c-order-awaiting', { solid: await solidActions() });
await page.goto(`${WEB}/pay/${cardId}`);
await settle();
await page.getByRole('button', { name: 'Decline', exact: true }).click();
await page.getByText('The card was declined, and the order is cancelled.').waitFor();
log('12-declined', { state: await page.getByTestId('pay').getAttribute('data-state'), text: await page.locator('[data-field="state"]').innerText(), solid: await solidActions() });
await page.screenshot({ path: `${CAPS}/pay-declined-390-light-en.png`, fullPage: true });
captured.push('pay-declined-390-light-en.png');

await captureAll('login', '/login');
await captureAll('register', '/register');
for (const [name, path] of [['13-login', '/login'], ['13b-admin-login', '/admin/login'], ['13c-register', '/register']]) {
  await page.goto(`${WEB}${path}`);
  await settle();
  log(name, { solid: await solidActions() });
}
await page.evaluate(() => localStorage.removeItem('poke-cart'));
await page.goto(`${WEB}/checkout`);
await settle();
log('14-checkout-empty', { solid: await solidActions(), text: await page.locator('main').innerText() });

const out = await browser.newContext({ viewport: { width: 390, height: 844 }, extraHTTPHeaders: { 'cf-connecting-ip': VISITOR } });
const visitor = await out.newPage();
await visitor.goto(`${WEB}/`);
await visitor.locator('[data-slug="classic-salmon"] [data-action="add-to-cart"]').click();
const signedOut = {};
for (const scheme of ['light', 'dark']) {
  await visitor.emulateMedia({ colorScheme: scheme });
  for (const path of ['/checkout', '/orders', `/orders/${orderId}`]) {
    await visitor.goto(`${WEB}${path}`);
    await settle(visitor);
    signedOut[`${scheme} ${path.replace(orderId, ':id')}`] = { solid: await solidActions(visitor, scheme), signIn: await visitor.locator('main button[type="submit"]').evaluate((el) => getComputedStyle(el).backgroundColor) };
  }
}
log('15-signed-out', signedOut);
log('16-captures', { count: captured.length, files: captured });
await browser.close();
