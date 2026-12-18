import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, newContext, outDir, stepLogger, setView, startDemo, capture, CLONE } from './lib.mjs';

const MODE = process.env.MODE ?? 'head';
const L = outDir(`compare-${MODE}`);
const step = stepLogger(L);
const devPassword = /^DEV_ACCOUNT_PASSWORD=(.*)$/m.exec(readFileSync(join(CLONE, '.env.example'), 'utf8'))?.[1]?.trim();
const browser = await launch();
const ipBase = MODE === 'main' ? '2001:db8:66:10' : '2001:db8:66:11';
let ipN = 0;
const fresh = async (opts = {}) => {
  ipN += 1;
  const ctx = await newContext(browser, `${ipBase}::${ipN}`, opts);
  const page = await ctx.newPage();
  await page.goto('/');
  await setView(page, { width: 390, scheme: 'light', lang: 'en' });
  return { ctx, page };
};
const section = async (name, page, fn) => {
  try {
    await fn();
  } catch (e) {
    step(`${name}-error`, { message: String(e?.stack ?? e).slice(0, 1500) });
    if (page) await capture(page, L, `${name}-error`).catch(() => {});
  }
};
const orderPosts = (page) => {
  const list = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (r.method() === 'POST' && (u.pathname === '/api/v1/orders' || u.pathname.includes('/payments/'))) {
      const h = r.headers();
      list.push({
        method: r.method(),
        path: u.pathname.replace(/[0-9a-f-]{36}/, ':id'),
        bodyKeys: Object.keys(JSON.parse(r.postData() ?? '{}')).sort(),
        body: u.pathname === '/api/v1/orders' ? JSON.parse(r.postData() ?? '{}') : JSON.parse(r.postData() ?? '{}'),
        idempotencyKey: h['idempotency-key'] ?? null,
        headerNames: Object.keys(h).filter((k) => !['user-agent', 'sec-ch-ua', 'sec-ch-ua-mobile', 'sec-ch-ua-platform', 'referer', 'accept-language', 'cf-connecting-ip'].includes(k)).sort(),
      });
    }
  });
  return list;
};
const count = (page) => page.locator('[data-testid="cart-count"]').textContent();
const fill = async (page) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Add to cart: Classic Salmon' }).click();
  await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
  await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
  await page.goto('/checkout');
  await page.getByTestId('checkout-form').waitFor();
};
const shape = (posts) =>
  posts.map((p) => ({ ...p, idempotencyKey: p.idempotencyKey ? 'uuid' : null, body: undefined, lines: p.body?.lines }));

{
  const { ctx, page } = await fresh();
  await section('money-cash-card', page, async () => {
    await startDemo(page);
    const posts = orderPosts(page);
    await fill(page);
    const cartBefore = await count(page);
    await page.getByRole('button', { name: 'Place order', exact: true }).click();
    await page.waitForURL('**/order-placed/*');
    await page.getByTestId('order-placed').waitFor();
    const cartAfterCash = await count(page);
    await fill(page);
    await page.getByLabel('Card (simulated)').check();
    await page.getByRole('button', { name: 'Place order', exact: true }).click();
    await page.waitForURL('**/pay/*');
    await page.getByTestId('pay').waitFor();
    const cartOnPay = await count(page);
    await page.getByRole('button', { name: 'Decline', exact: true }).click();
    await page.locator('[data-testid=pay][data-state=declined]').waitFor();
    const cartAfterDecline = await count(page);
    await page.getByRole('link', { name: 'Try again' }).click();
    await page.getByTestId('checkout-form').waitFor();
    const cartOnTryAgain = await count(page);
    await page.getByLabel('Card (simulated)').check();
    await page.getByRole('button', { name: 'Place order', exact: true }).click();
    await page.waitForURL('**/pay/*');
    await page.getByTestId('pay').waitFor();
    await page.getByRole('button', { name: 'Pay', exact: true }).click();
    await page.waitForURL('**/order-placed/*');
    await page.getByTestId('order-placed').waitFor();
    const cartAfterPay = await count(page);
    step('money-cash-card', { cartBefore, cartAfterCash, cartOnPay, cartAfterDecline, cartOnTryAgain, cartAfterPay, posts: shape(posts) });
  });
  await section('double-click', page, async () => {
    const posts = orderPosts(page);
    await fill(page);
    await page.locator('[data-action=place-order]').dblclick();
    await page.waitForURL('**/order-placed/*');
    await page.waitForTimeout(1500);
    const keys = posts.filter((p) => p.path === '/api/v1/orders').map((p) => p.idempotencyKey);
    step('double-click', { orderPosts: keys.length, distinctKeys: new Set(keys).size, url: new URL(page.url()).pathname.replace(/[0-9a-f-]{36}/, ':id') });
  });
  await section('5xx-retry', page, async () => {
    const posts = orderPosts(page);
    await fill(page);
    let n = 0;
    await page.route('**/api/v1/orders', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      n += 1;
      if (n === 1) {
        const real = await route.fetch();
        return route.fulfill({ status: 503, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: 'Service Unavailable', status: 503, code: 'INTERNAL' }), headers: { 'x-real-status': String(real.status()) } });
      }
      return route.fallback();
    });
    await page.getByRole('button', { name: 'Place order', exact: true }).click();
    await page.waitForTimeout(1500);
    const notice = await page.locator('[data-testid=checkout-form] [role=alert]').allTextContents();
    await page.getByRole('button', { name: 'Place order', exact: true }).click();
    await page.waitForURL('**/order-placed/*', { timeout: 10000 });
    await page.unroute('**/api/v1/orders');
    const keys = posts.filter((p) => p.path === '/api/v1/orders').map((p) => p.idempotencyKey);
    step('5xx-retry', { notice, orderPosts: keys.length, sameKey: keys.length === 2 && keys[0] === keys[1] });
  });
  await section('dropped-retry', page, async () => {
    const posts = orderPosts(page);
    await fill(page);
    let n = 0;
    await page.route('**/api/v1/orders', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      n += 1;
      if (n === 1) {
        await route.fetch();
        return route.abort('connectionreset');
      }
      return route.fallback();
    });
    await page.getByRole('button', { name: 'Place order', exact: true }).click();
    await page.waitForTimeout(1500);
    const notice = await page.locator('[data-testid=checkout-form] [role=alert]').allTextContents();
    await page.getByRole('button', { name: 'Place order', exact: true }).click();
    await page.waitForURL('**/order-placed/*', { timeout: 10000 });
    await page.unroute('**/api/v1/orders');
    const keys = posts.filter((p) => p.path === '/api/v1/orders').map((p) => p.idempotencyKey);
    step('dropped-retry', { notice, orderPosts: keys.length, sameKey: keys.length === 2 && keys[0] === keys[1] });
  });
  await section('form-error-focus', page, async () => {
    await fill(page);
    await page.getByLabel('Phone').fill('12');
    await page.getByLabel('Delivery address').fill('x'.repeat(301));
    await page.getByRole('button', { name: 'Place order', exact: true }).click();
    await page.waitForTimeout(500);
    step('form-error-focus', await page.evaluate(() => ({
      focused: document.activeElement?.getAttribute('name') ?? document.activeElement?.tagName,
      invalid: [...document.querySelectorAll('[aria-invalid=true]')].map((i) => ({ name: i.name, describedby: (i.getAttribute('aria-describedby') ?? '').split(' ').map((id) => { const e = document.getElementById(id); return e ? `${e.textContent.trim().slice(0, 40)} | ${getComputedStyle(e).color} ${getComputedStyle(e).fontSize}` : null; }) })),
    })));
  });
  await section('auth-pages-demo', page, async () => {
    const out = {};
    for (const path of ['/login', '/register']) {
      await page.goto(path);
      await page.locator('main h1').waitFor();
      await page.waitForTimeout(1500);
      out[path] = { url: new URL(page.url()).pathname, h1: await page.locator('main h1').allTextContents(), form: await page.locator('main form').count(), header: (await page.getByRole('banner').innerText()).replace(/\s+/g, ' ') };
    }
    step('auth-pages-demo-session', out);
  });
  await ctx.close();
}

{
  const { ctx, page } = await fresh();
  await section('auth-pages-customer', page, async () => {
    await page.goto('/login');
    await page.locator('main input').first().fill('customer@dev.poke');
    await page.locator('main input[type=password]').fill(devPassword ?? '');
    await page.locator('main form button[type=submit]').click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'));
    const out = {};
    for (const path of ['/login', '/register']) {
      await page.goto(path);
      await page.locator('main h1').waitFor();
      await page.waitForTimeout(1500);
      out[path] = { url: new URL(page.url()).pathname, h1: await page.locator('main h1').allTextContents(), form: await page.locator('main form').count(), header: (await page.getByRole('banner').innerText()).replace(/\s+/g, ' ') };
    }
    step('auth-pages-signed-in-customer', out);
    await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click();
    await page.waitForTimeout(800);
    const out2 = {};
    for (const path of ['/login', '/register']) {
      await page.goto(path);
      await page.locator('main h1').waitFor();
      await page.waitForTimeout(1000);
      out2[path] = { url: new URL(page.url()).pathname, h1: await page.locator('main h1').allTextContents(), form: await page.locator('main form').count(), header: (await page.getByRole('banner').innerText()).replace(/\s+/g, ' ') };
    }
    step('auth-pages-signed-out', out2);
  });
  await section('admin-home-session-check', page, async () => {
    await page.goto('/admin/login');
    await page.locator('main input').first().fill('admin@dev.poke');
    await page.locator('main input[type=password]').fill(devPassword ?? '');
    await page.locator('main form button[type=submit]').click();
    await page.waitForURL('**/admin');
    await page.getByRole('button', { name: /Check/ }).first().waitFor();
    const sizes = await page.evaluate(() => {
      const b = [...document.querySelectorAll('main button')].find((x) => /Check/.test(x.textContent));
      const wrap = b.parentElement;
      return { wrapper: getComputedStyle(wrap).fontSize, button: getComputedStyle(b).fontSize, buttonBox: [b.getBoundingClientRect().width, b.getBoundingClientRect().height], wrapBox: [wrap.getBoundingClientRect().width, wrap.getBoundingClientRect().height] };
    });
    await page.getByRole('button', { name: /Check/ }).first().click();
    await page.getByTestId('session-check').waitFor();
    const line = await page.getByTestId('session-check').evaluate((e) => ({ fontSize: getComputedStyle(e).fontSize, lineHeight: getComputedStyle(e).lineHeight, h: e.getBoundingClientRect().height }));
    step('admin-home-session-check', { sizes, line });
  });
  await ctx.close();
}

{
  const { ctx, page } = await fresh();
  await section('menu-session-line', page, async () => {
    const out = {};
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: width >= 1024 ? 900 : 844 });
      await page.goto('/');
      await page.getByTestId('demo-panel').waitFor();
      await page.waitForTimeout(1500);
      const panel = page.getByTestId('demo-panel').locator('xpath=..');
      const last = await panel.evaluate((p) => {
        const l = p.lastElementChild;
        return { tag: l.tagName, text: l.textContent.trim().slice(0, 40), fontSize: getComputedStyle(l).fontSize, lineHeight: getComputedStyle(l).lineHeight, box: [Math.round(p.getBoundingClientRect().width), Math.round(p.getBoundingClientRect().height)] };
      });
      const shot = await panel.screenshot();
      out[`signed-out-${width}`] = { ...last, sha256: createHash('sha256').update(shot).digest('hex').slice(0, 16) };
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await startDemo(page);
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: width >= 1024 ? 900 : 844 });
      await page.goto('/');
      await page.getByTestId('demo-panel').waitFor();
      await page.waitForTimeout(1500);
      const panel = page.getByTestId('demo-panel').locator('xpath=..');
      const last = await panel.evaluate((p) => {
        const l = p.lastElementChild;
        return { tag: l.tagName, text: l.textContent.trim().slice(0, 40), fontSize: getComputedStyle(l).fontSize, children: [...l.querySelectorAll('*')].map((c) => `${c.tagName}:${getComputedStyle(c).fontSize}`), box: [Math.round(p.getBoundingClientRect().width), Math.round(p.getBoundingClientRect().height)] };
      });
      const shot = await panel.screenshot();
      out[`demo-${width}`] = { ...last, sha256: createHash('sha256').update(shot).digest('hex').slice(0, 16) };
    }
    step('menu-session-line', out);
  });
  await ctx.close();
}
await browser.close();
