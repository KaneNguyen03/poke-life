import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { launch, newContext, outDir, stepLogger, setView, startDemo, openAdminView, apiCall, capture, CLONE, envValue } from './lib.mjs';
import { PROBE } from './probe.mjs';

const L = outDir(process.env.OUT ?? 'measure');
const C = outDir('captures');
const step = stepLogger(L);
const browser = await launch();
const context = await newContext(browser, process.env.IP ?? '2001:db8:66:c::1');
await context.addInitScript(PROBE);
const page = await context.newPage();
const P = (fn, arg) => page.evaluate(fn, arg);
const DB = envValue('POKE_DB_NAME');
const psql = (sql) =>
  execFileSync(join(CLONE, 'scripts/docker.sh'), ['compose', '-f', 'infra/compose.dev.yml', 'exec', '-T', 'db', 'psql', '-U', 'poke', '-d', DB, '-At', '-c', sql], {
    cwd: CLONE,
    encoding: 'utf8',
    env: { ...process.env },
  }).trim();

const section = async (name, fn) => {
  try {
    await fn();
  } catch (e) {
    step(`${name}-error`, { message: String(e?.stack ?? e).slice(0, 2000) });
    await capture(page, L, `${name}-error`).catch(() => {});
  }
};
const both = async (fn) => {
  const out = {};
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.waitForTimeout(400);
    out[scheme] = await fn(scheme);
  }
  await page.emulateMedia({ colorScheme: 'light' });
  return out;
};
const keyRequests = [];
page.on('request', (r) => {
  const u = new URL(r.url());
  if (u.pathname === '/api/v1/orders' && r.method() === 'POST')
    keyRequests.push({ key: r.headers()['idempotency-key'], body: JSON.parse(r.postData() ?? '{}') });
});

await page.goto('/');
await setView(page, { width: 390, scheme: 'light', lang: 'en' });
const demo = await startDemo(page);
step('demo', { status: demo.status });
const token = demo.accessToken;

await section('checkout', async () => {
  await page.getByRole('button', { name: 'Add to cart: Classic Salmon' }).click();
  await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
  await page.goto('/checkout');
  await page.getByTestId('checkout-form').waitFor();
  const look = await both(() =>
    P(() => {
      const p = window.__probe;
      const checked = document.querySelector('label:has(input:checked)');
      const unchecked = document.querySelector('label:has(input[type=radio]:not(:checked))');
      return {
        shadows: [
          p.shadow(document.querySelector('[data-testid=checkout-form]'), 'checkout form card'),
          p.shadow(checked, 'choice selected'),
          p.shadow(unchecked, 'choice not selected'),
          p.shadow(document.querySelector('aside'), 'order summary'),
        ],
        borders: [checked, unchecked].map((l) => ({ border: getComputedStyle(l).borderTopWidth + ' ' + getComputedStyle(l).borderTopColor, bg: getComputedStyle(l).backgroundColor })),
        contrast: [
          p.contrast(checked.querySelector('span span'), 'selected choice name'),
          p.contrast(checked.querySelector('span span + span'), 'selected choice note'),
          p.contrast(unchecked.querySelector('span span + span'), 'unselected choice note'),
          p.contrast(document.querySelector('[data-testid=sandbox-notice]'), 'demo note'),
        ],
        radio: [...document.querySelectorAll('input[type=radio]')].map((r) => ({ value: r.value, name: r.name, labelledby: r.getAttribute('aria-labelledby'), describedby: r.getAttribute('aria-describedby'), checked: r.checked })),
        legend: document.querySelector('fieldset legend')?.textContent,
        fieldsets: document.querySelectorAll('fieldset').length,
        nestedFieldset: !!document.querySelector('fieldset fieldset'),
      };
    }),
  );
  step('checkout-look', look);
  const tree = await page.locator('[data-testid=checkout-form] fieldset').last().ariaSnapshot();
  step('payment-group-aria', { tree });
  await page.locator('input[value=CASH_ON_DELIVERY]').focus();
  await page.keyboard.press('ArrowDown');
  const afterArrow = await P(() => ({ focused: document.activeElement.value, checked: document.querySelector('input[type=radio]:checked').value }));
  await page.keyboard.press('ArrowUp');
  step('payment-arrow-keys', { afterArrowDown: afterArrow, afterArrowUp: await P(() => document.querySelector('input[type=radio]:checked').value) });

  await page.getByLabel('Phone').fill('12');
  await page.getByLabel('Delivery address').fill('x'.repeat(301));
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForTimeout(400);
  const errors = await P(() => ({
    focused: document.activeElement?.getAttribute('name') ?? document.activeElement?.tagName,
    invalid: [...document.querySelectorAll('[aria-invalid=true]')].map((i) => {
      const ids = (i.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
      return { name: i.name, describedby: ids.map((id) => document.getElementById(id)?.textContent?.trim()), border: getComputedStyle(i).borderTopWidth + ' ' + getComputedStyle(i).borderTopColor };
    }),
  }));
  const errLook = await both(() =>
    P(() => {
      const i = document.querySelector('[aria-invalid=true]');
      const id = (i.getAttribute('aria-describedby') ?? '').split(' ').map((x) => document.getElementById(x)).find((e) => e && /Enter/.test(e.textContent));
      return window.__probe.contrast(id, 'field error text');
    }),
  );
  step('checkout-errors', { errors, errLook });
  for (const view of [{ width: 390, scheme: 'light', lang: 'en' }, { width: 390, scheme: 'dark', lang: 'vi' }]) {
    await setView(page, view);
    await capture(page, C, `checkout-errors-${view.width}-${view.scheme}-${view.lang}`);
  }
  await setView(page, { width: 390, scheme: 'light', lang: 'en' });
});
await section('restore-form', async () => {
  await page.goto('/checkout');
  await page.getByTestId('checkout-form').waitFor();
});

await section('stale', async () => {
  const before = psql("select price_vnd from products where slug='miso-soup'");
  psql("update products set price_vnd = price_vnd + 2000 where slug='miso-soup'");
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.getByTestId('cart-stale').waitFor({ timeout: 10000 });
  const panel = await P(() => {
    const el = document.querySelector('[data-testid=cart-stale]');
    const p = window.__probe;
    return {
      text: el.innerText.replace(/\s+/g, ' '),
      role: el.getAttribute('role'),
      bg: getComputedStyle(el).backgroundColor,
      radius: getComputedStyle(el).borderRadius,
      controls: [...el.querySelectorAll('a, button, input')].map((c) => ({ tag: c.tagName, text: c.textContent.trim(), solid: c.classList.contains('bg-brand'), cls: c.className.slice(0, 80) })),
      contrast: [p.contrast(el.querySelector('p'), 'stale text'), p.contrast(el.querySelector('a'), 'stale link')],
      solid: p.solid(),
      placeOrderVisible: !!document.querySelector('[data-action=place-order]'),
    };
  });
  step('stale-panel', { priceBefore: before, panel });
  for (const view of [{ width: 390, scheme: 'light', lang: 'en' }, { width: 1440, scheme: 'light', lang: 'en' }, { width: 390, scheme: 'dark', lang: 'en' }, { width: 390, scheme: 'light', lang: 'vi' }]) {
    await setView(page, view);
    await capture(page, C, `checkout-stale-${view.width}-${view.scheme}-${view.lang}`);
  }
  await setView(page, { width: 390, scheme: 'light', lang: 'en' });
  const darkPanel = await both(() => P(() => window.__probe.contrast(document.querySelector('[data-testid=cart-stale] p'), 'stale text')));
  await page.getByRole('button', { name: 'Confirm and place order' }).click();
  await page.waitForURL('**/order-placed/*');
  psql(`update products set price_vnd = ${before} where slug='miso-soup'`);
  step('stale-confirmed', { darkPanel, requests: keyRequests.map((r) => ({ key: r.key, expectedTotalVnd: r.body.expectedTotalVnd, keys: Object.keys(r.body).sort() })), priceRestored: psql("select price_vnd from products where slug='miso-soup'") });
});

await section('placed-and-demo', async () => {
  const look = await both(() =>
    P(() => {
      const p = window.__probe;
      return {
        detailsCard: p.shadow(document.querySelector('[data-testid=order-placed] dl'), 'order placed details card'),
        demoEntry: p.shadow(document.querySelector('[data-testid=demo-panel]')?.parentElement, 'demo entry panel'),
        demoText: p.contrast(document.querySelector('[data-testid=demo-panel] p'), 'demo entry text'),
        solid: p.solid(),
      };
    }),
  );
  step('placed-look', look);
});

let orderId = null;
let admin = null;
await section('order-page', async () => {
  orderId = page.url().split('/').pop();
  admin = await openAdminView(page, context);
  await page.bringToFront();
  await page.goto(`/orders/${orderId}`);
  await page.getByTestId('order').waitFor();
  await page.waitForTimeout(1500);
  await apiCall(admin.adminPage, 'POST', `/api/v1/admin/orders/${orderId}/transition`, admin.accessToken, { to: 'PREPARING' });
  await page.locator('li[data-arrived]').waitFor();
  await page.waitForTimeout(50);
  const atFull = await both(() =>
    P(() => {
      const p = window.__probe;
      const li = document.querySelector('li[data-arrived]');
      return [p.contrast(li.querySelector('strong'), 'arrived status word'), p.contrast(li.querySelector('[data-field=event-by]'), 'arrived by'), p.contrast(li.querySelector('time'), 'arrived time')];
    }),
  );
  step('highlight-full-contrast', atFull);
});

await section('order-look', async () => {
  await page.reload();
  await page.getByTestId('order').waitFor();
  await page.waitForTimeout(800);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const half = await P(() => {
    const p = window.__probe;
    const li = document.querySelector('[data-testid=timeline] li:last-child');
    const card = li.closest('section');
    const out = {};
    for (const alpha of [1, 0.55]) {
      li.style.backgroundColor = `rgba(255, 241, 201, ${alpha})`;
      out[alpha] = [p.contrast(li.querySelector('strong'), 'status word'), p.contrast(li.querySelector('[data-field=event-by]'), 'by'), p.contrast(li.querySelector('time'), 'time')];
    }
    li.style.backgroundColor = '';
    return { light: out, cardBg: getComputedStyle(card).backgroundColor };
  });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(300);
  const halfDark = await P(() => {
    const p = window.__probe;
    const li = document.querySelector('[data-testid=timeline] li:last-child');
    const out = {};
    for (const alpha of [1, 0.55]) {
      li.style.backgroundColor = `rgba(74, 60, 20, ${alpha})`;
      out[alpha] = [p.contrast(li.querySelector('strong'), 'status word'), p.contrast(li.querySelector('[data-field=event-by]'), 'by'), p.contrast(li.querySelector('time'), 'time')];
    }
    li.style.backgroundColor = '';
    return out;
  });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
  const look = await both(() =>
    P(() => {
      const p = window.__probe;
      const tl = document.querySelector('[data-testid=timeline]').closest('section');
      const items = [...document.querySelectorAll('[data-testid=order] section')].find((s) => s !== tl);
      return {
        shadows: [p.shadow(tl, 'timeline card'), p.shadow(items, 'items and totals card'), p.shadow(document.querySelector('[data-testid=order] dl:last-of-type'), 'details panel')],
        contrast: [
          p.contrast(document.querySelector('[data-testid=order] [data-field=status]'), 'status badge Preparing'),
          p.contrast(document.querySelector('[data-field=payment-status]'), 'Not paid yet'),
          p.contrast(document.querySelector('li:not([data-arrived]) [data-field=event-by]'), 'quiet by text'),
          p.contrast(document.querySelector('li:not([data-arrived]) time'), 'event time'),
        ],
        badge: { h: document.querySelector('[data-testid=order] [data-field=status]').getBoundingClientRect().height, ws: getComputedStyle(document.querySelector('[data-testid=order] [data-field=status]')).whiteSpace },
      };
    }),
  );
  step('order-look', { halfLight: half, halfDark, look });
});

await section('badges', async () => {
  const statuses = [];
  const place = async (method) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
    await page.goto('/checkout');
    await page.getByTestId('checkout-form').waitFor();
    await page.getByLabel(method).check();
    await page.getByRole('button', { name: 'Place order', exact: true }).click();
    await page.waitForURL(/\/(pay|order-placed)\//);
    return page.url().split('/').pop();
  };
  const awaiting = await place('Card (simulated)');
  const placed = await place('Cash on delivery');
  const out = await place('Cash on delivery');
  const cancelled = await place('Cash on delivery');
  const t = (id, to) => apiCall(admin.adminPage, 'POST', `/api/v1/admin/orders/${id}/transition`, admin.accessToken, { to });
  await t(out, 'PREPARING');
  await t(out, 'OUT_FOR_DELIVERY');
  await apiCall(page, 'POST', `/api/v1/orders/${cancelled}/cancel`, null).catch(() => {});
  await t(orderId, 'OUT_FOR_DELIVERY');
  await t(orderId, 'DELIVERED');
  await page.goto('/orders');
  await page.getByTestId('orders').waitFor();
  const cancelledNow = await page.locator(`[data-order-id="${cancelled}"]`).getAttribute('data-status');
  if (cancelledNow !== 'CANCELLED') {
    await page.goto(`/orders/${cancelled}`);
    await page.getByRole('button', { name: 'Cancel order' }).click();
    await page.getByRole('button', { name: 'Yes, cancel it' }).click();
    await page.locator('[data-testid=order][data-status=CANCELLED]').waitFor();
    await page.goto('/orders');
    await page.getByTestId('orders').waitFor();
  }
  await page.waitForTimeout(500);
  const look = await both(() =>
    P(() => {
      const p = window.__probe;
      return {
        badges: [...document.querySelectorAll('[data-testid=orders] > li')].map((li) => ({ status: li.dataset.status, ...p.contrast(li.querySelector('[data-field=status]'), 'badge'), icon: [...li.querySelector('[data-field=status]').classList].find((c) => /^icon-(?!before)/.test(c)) })),
        card: p.shadow(document.querySelector('[data-testid=orders] > li'), 'orders list card'),
        paymentStatus: p.contrast(document.querySelector('[data-testid=orders] [data-field=payment-status]'), 'list payment status'),
        number: p.contrast(document.querySelector('[data-testid=orders] [data-field=number]'), 'order number link'),
        solid: p.solid(),
      };
    }),
  );
  step('badges-and-list', { ids: { awaiting, placed, out, cancelled }, look });
  for (const view of [{ width: 1440, scheme: 'light', lang: 'en' }, { width: 1440, scheme: 'dark', lang: 'vi' }, { width: 390, scheme: 'light', lang: 'en' }]) {
    await setView(page, view);
    await capture(page, C, `orders-5-${view.width}-${view.scheme}-${view.lang}`);
  }
  await setView(page, { width: 390, scheme: 'light', lang: 'en' });
  for (let i = 0; i < 2; i += 1) await place('Cash on delivery');
  await page.goto('/orders');
  await page.getByTestId('orders').waitFor();
  for (const view of [{ width: 1440, scheme: 'light', lang: 'en' }, { width: 768, scheme: 'light', lang: 'en' }]) {
    await setView(page, view);
    await capture(page, C, `orders-7-${view.width}-${view.scheme}-${view.lang}`);
  }
  step('orders-7', { cards: await page.locator('[data-testid=orders] > li').count(), layout: await P(() => [...document.querySelectorAll('[data-testid=orders] > li')].map((li) => { const r = li.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width)]; })) });
  await setView(page, { width: 390, scheme: 'light', lang: 'en' });
  await page.goto(`/pay/${awaiting}`);
  await page.getByTestId('pay').waitFor();
  const payLook = await both(() => P(() => window.__probe.shadow(document.querySelector('[data-testid=pay] > div'), 'pay card')));
  await page.getByRole('button', { name: 'Decline', exact: true }).click();
  await page.locator('[data-testid=pay][data-state=declined]').waitFor();
  const declinedLook = await both(() => P(() => ({ card: window.__probe.shadow(document.querySelector('[data-testid=pay] > div'), 'declined card'), text: window.__probe.contrast(document.querySelector('[data-field=state]'), 'declined text') })));
  step('pay-look', { payLook, declinedLook });
});

await section('signin-look', async () => {
  await page.goto('/login');
  await page.locator('main form').waitFor();
  const look = await both(() => P(() => window.__probe.shadow(document.querySelector('main section'), 'sign-in card')));
  step('signin-look', look);
});

await section('reduced-transition', async () => {
  await page.goto('/orders');
  await page.getByTestId('orders').waitFor();
  const read = () => P(() => {
    const card = document.querySelector('[data-testid=orders] > li');
    const btn = document.querySelector('header button');
    return { card: getComputedStyle(card).transitionDuration, button: getComputedStyle(btn).transitionDuration, buttonClass: btn.className.slice(0, 60) };
  });
  const normal = await read();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const reduced = await read();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  step('reduced-transition', { normal, reduced });
});

step('done', { orderId });
await browser.close();
