import { launch, newContext, outDir, stepLogger, setView, startDemo, openAdminView, apiCall, capture } from './lib.mjs';
import { PROBE } from './probe.mjs';

const L = outDir(process.env.OUT ?? 'a11y');
const step = stepLogger(L);
const browser = await launch();
const context = await newContext(browser, process.env.IP ?? '2001:db8:66:d::1');
await context.addInitScript(PROBE);
const page = await context.newPage();
const P = (fn, arg) => page.evaluate(fn, arg);
const section = async (name, fn) => {
  try {
    await fn();
  } catch (e) {
    step(`${name}-error`, { message: String(e?.stack ?? e).slice(0, 2000) });
    await capture(page, L, `${name}-error`).catch(() => {});
  }
};
const small = () => P(() => window.__probe.small());
const focusWalk = async (max = 45) => {
  await page.evaluate(() => {
    document.activeElement?.blur();
    window.scrollTo(0, 0);
  });
  await page.locator('body').focus().catch(() => {});
  const seen = [];
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press('Tab');
    const f = await P(() => {
      const e = document.activeElement;
      if (!e || e === document.body) return null;
      const cs = getComputedStyle(e);
      const label = e.tagName === 'INPUT' && e.type === 'radio' ? e.closest('label') : null;
      return {
        tag: e.tagName.toLowerCase(),
        name: (e.getAttribute('aria-label') || e.textContent || e.name || '').trim().slice(0, 30),
        outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} offset ${cs.outlineOffset}`,
        focusVisible: e.matches(':focus-visible'),
        inMain: !!e.closest('main'),
        key: e.outerHTML.slice(0, 80),
      };
    });
    if (!f) break;
    if (seen.length && seen[0].key === f.key) break;
    seen.push(f);
  }
  return seen;
};
const pageCheck = async (label, opts = {}) => {
  await setView(page, { width: 390, scheme: 'light', lang: 'en' });
  const out = { label, small: await small() };
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.waitForTimeout(250);
    const walk = await focusWalk(opts.max);
    out[`focus-${scheme}`] = {
      stops: walk.length,
      inMain: walk.filter((w) => w.inMain).length,
      withoutRing: walk.filter((w) => !w.outline.startsWith('solid 3px')),
      outlines: [...new Set(walk.map((w) => w.outline))],
    };
  }
  await page.emulateMedia({ colorScheme: 'light' });
  step(`page-${label}`, out);
};

await page.goto('/');
await setView(page, { width: 390, scheme: 'light', lang: 'en' });

await section('signed-out', async () => {
  for (const [path, label] of [['/login', 'login'], ['/register', 'register'], ['/admin/login', 'admin-login'], ['/orders', 'orders-signed-out'], ['/orders/00000000-0000-4000-8000-000000000001', 'order-signed-out'], ['/checkout', 'checkout-empty-signed-out']]) {
    await page.goto(path);
    await page.locator('main h1').first().waitFor();
    await page.waitForTimeout(500);
    await pageCheck(label);
  }
});

let token = null;
await section('keyboard-register-signin', async () => {
  await page.goto('/register');
  await page.locator('main form').waitFor();
  const email = `kbd-${Date.now()}@example.test`;
  await page.locator('main input').first().focus();
  await page.keyboard.type('Keyboard Person');
  await page.keyboard.press('Tab');
  await page.keyboard.type(email);
  await page.keyboard.press('Tab');
  await page.keyboard.type('a-long-password-1');
  await page.keyboard.press('Enter');
  await page.waitForURL((u) => !u.pathname.startsWith('/register'), { timeout: 10000 });
  const afterRegister = page.url().replace(/^https?:\/\/[^/]+/, '');
  await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click();
  await page.goto('/login');
  await page.locator('main input').first().focus();
  await page.keyboard.type(email);
  await page.keyboard.press('Tab');
  await page.keyboard.type('a-long-password-1');
  await page.keyboard.press('Enter');
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 10000 });
  step('keyboard-register-signin', { afterRegister, afterSignIn: page.url().replace(/^https?:\/\/[^/]+/, '') });
  await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).waitFor();
});

let admin = null;
await section('demo', async () => {
  await page.goto('/');
  token = (await startDemo(page)).accessToken;
  await page.goto('/checkout');
  await page.locator('main h1').waitFor();
  await page.waitForTimeout(500);
  await pageCheck('checkout-empty');
  await page.goto('/orders');
  await page.getByTestId('orders-empty').waitFor();
  await pageCheck('orders-empty');
});

let cashId = null;
await section('keyboard-cash', async () => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Add to cart: Classic Salmon' }).click();
  await page.goto('/cart');
  await page.getByRole('link', { name: 'Checkout', exact: true }).waitFor();
  await page.getByRole('link', { name: 'Checkout', exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.getByTestId('checkout-form').waitFor();
  await pageCheck('checkout', { max: 60 });
  let reached = false;
  await page.locator('main input').first().focus();
  for (let i = 0; i < 30; i += 1) {
    await page.keyboard.press('Tab');
    if (await P(() => document.activeElement?.dataset?.action === 'place-order')) {
      reached = true;
      break;
    }
  }
  await page.keyboard.press('Enter');
  await page.waitForURL('**/order-placed/*');
  cashId = page.url().split('/').pop();
  await page.getByTestId('order-placed').waitFor();
  step('keyboard-cash', { reachedPlaceOrderByTab: reached, url: page.url().replace(/^https?:\/\/[^/]+/, '') });
  await pageCheck('order-placed');
  admin = await openAdminView(page, context);
  await page.bringToFront();
});

let cardId = null;
await section('keyboard-card', async () => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
  await page.goto('/checkout');
  await page.getByTestId('checkout-form').waitFor();
  await page.locator('input[value=CASH_ON_DELIVERY]').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Tab');
  let reached = false;
  for (let i = 0; i < 10; i += 1) {
    if (await P(() => document.activeElement?.dataset?.action === 'place-order')) {
      reached = true;
      break;
    }
    await page.keyboard.press('Tab');
  }
  await page.keyboard.press('Enter');
  await page.waitForURL('**/pay/*');
  cardId = page.url().split('/').pop();
  await page.getByTestId('pay').waitFor();
  await pageCheck('pay');
  await page.locator('[data-action=pay]').focus();
  await page.keyboard.press('Enter');
  await page.waitForURL('**/order-placed/*');
  step('keyboard-card', { reached, url: page.url().replace(/^https?:\/\/[^/]+/, ''), status: await page.getByTestId('order-placed').getAttribute('data-status') });
});

await section('order-page', async () => {
  await page.goto(`/orders/${cashId}`);
  await page.getByTestId('order').waitFor();
  await pageCheck('order-cancellable');
  await page.getByRole('button', { name: 'Cancel order' }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Yes, cancel it' }).waitFor();
  await pageCheck('order-asking-cancel');
  await page.getByRole('button', { name: 'Keep it' }).focus();
  await page.keyboard.press('Enter');
  await page.goto('/orders');
  await page.getByTestId('orders').waitFor();
  await pageCheck('orders');
});

await section('declined', async () => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
  await page.goto('/checkout');
  await page.getByTestId('checkout-form').waitFor();
  await page.getByLabel('Card (simulated)').check();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL('**/pay/*');
  await page.getByTestId('pay').waitFor();
  await page.locator('[data-action=decline]').focus();
  await page.keyboard.press('Enter');
  await page.locator('[data-testid=pay][data-state=declined]').waitFor();
  await pageCheck('pay-declined');
});

const rows = () =>
  P(() => [...document.querySelectorAll('[data-testid=timeline] li')].map((li) => `${li.dataset.status}${li.hasAttribute('data-arrived') ? '*' : ''}:${getComputedStyle(li).backgroundColor}`));
const newCashOrder = async () => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
  await page.goto('/checkout');
  await page.getByTestId('checkout-form').waitFor();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL('**/order-placed/*');
  return page.url().split('/').pop();
};
const openOrder = async (id) => {
  const joined = new Promise((resolve) => {
    const on = (ws) => {
      if (!ws.url().includes('/socket.io/')) return;
      ws.on('framereceived', (f) => {
        if (String(f.payload).startsWith('40/rt,')) resolve(true);
      });
    };
    page.once('websocket', on);
  });
  await page.goto(`/orders/${id}`);
  await page.getByTestId('order').waitFor();
  await Promise.race([joined, page.waitForTimeout(5000)]);
  await page.waitForTimeout(800);
};
const move = (id, to) => apiCall(admin.adminPage, 'POST', `/api/v1/admin/orders/${id}/transition`, admin.accessToken, { to });

await section('two-updates-in-one-hold', async () => {
  const id = await newCashOrder();
  await openOrder(id);
  await page.evaluate(() => {
    window.__s = [];
    const t0 = performance.now();
    const tick = () => {
      window.__s.push({ t: Math.round(performance.now() - t0), rows: [...document.querySelectorAll('[data-testid=timeline] li')].map((li) => `${li.dataset.status}${li.hasAttribute('data-arrived') ? '*' : ''}:${getComputedStyle(li).backgroundColor}`).join(' | ') });
      if (performance.now() - t0 < 5000) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await move(id, 'PREPARING');
  await page.locator('li[data-status=PREPARING]').waitFor();
  await page.waitForTimeout(400);
  await move(id, 'OUT_FOR_DELIVERY');
  await page.waitForTimeout(4800);
  const s = await page.evaluate(() => window.__s);
  const changes = s.filter((x, i) => i === 0 || x.rows !== s[i - 1].rows);
  step('two-updates-in-one-hold', { changes: changes.length > 60 ? [...changes.slice(0, 25), '...', ...changes.slice(-25)] : changes });
});

await section('background-tab', async () => {
  const id = await newCashOrder();
  await openOrder(id);
  const other = await context.newPage();
  await other.goto('/');
  await other.bringToFront();
  await page.waitForTimeout(500);
  const hiddenState = await page.evaluate(() => document.visibilityState);
  await move(id, 'PREPARING');
  await page.waitForTimeout(6000);
  const whileHidden = await rows();
  const rafRanWhileHidden = await page.evaluate(() => new Promise((r) => { let ran = false; requestAnimationFrame(() => { ran = true; }); setTimeout(() => r(ran), 300); }));
  await page.bringToFront();
  const back = [];
  const t0 = Date.now();
  for (const ms of [50, 500, 1000, 1500, 2500, 3500]) {
    await page.waitForTimeout(Math.max(0, ms - (Date.now() - t0)));
    back.push({ ms, rows: await rows() });
  }
  await other.close();
  step('background-tab', { visibilityStateOfBackgroundPage: hiddenState, whileHidden, rafRanWhileHidden, afterBringToFront: back });
});

await section('reload-mid-highlight', async () => {
  const id = await newCashOrder();
  await openOrder(id);
  await move(id, 'PREPARING');
  await page.locator('li[data-arrived]').waitFor();
  await page.waitForTimeout(400);
  const during = await rows();
  await page.reload();
  await page.getByTestId('order').waitFor();
  await page.waitForTimeout(1200);
  step('reload-mid-highlight', { during, afterReload: await rows(), arrivedAfterReload: await page.locator('li[data-arrived]').count() });
});

await section('first-load-several-rows', async () => {
  const id = await newCashOrder();
  await move(id, 'PREPARING');
  await move(id, 'OUT_FOR_DELIVERY');
  await openOrder(id);
  step('first-load-several-rows', { rows: await rows(), arrived: await page.locator('li[data-arrived]').count() });
});

await section('screen-reader', async () => {
  const id = await newCashOrder();
  await openOrder(id);
  const before = await page.getByTestId('order').ariaSnapshot();
  const liveRegions = await P(() => [...document.querySelectorAll('[aria-live], [role=status], [role=alert], [role=log]')].map((e) => `${e.tagName} ${e.getAttribute('role') ?? ''} ${e.getAttribute('aria-live') ?? ''} ${e.textContent.trim().slice(0, 30)}`));
  await page.evaluate(() => {
    window.__mut = [];
    const mo = new MutationObserver((ms) => {
      for (const m of ms) {
        const el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        const live = el?.closest('[aria-live], [role=status], [role=alert], [role=log]');
        if (live) window.__mut.push(`${live.tagName}:${live.getAttribute('role') ?? live.getAttribute('aria-live')}:${live.textContent.trim().slice(0, 40)}`);
      }
    });
    mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
  });
  await move(id, 'PREPARING');
  await page.locator('li[data-arrived]').waitFor();
  await page.waitForTimeout(100);
  const during = await page.getByTestId('order').ariaSnapshot();
  await page.waitForTimeout(3500);
  const after = await page.getByTestId('order').ariaSnapshot();
  step('screen-reader', { liveRegionsOnPage: liveRegions, mutationsInsideLiveRegions: await page.evaluate(() => window.__mut), duringEqualsAfter: during === after, before, during });
});

step('done', { cashId, cardId });
await browser.close();
