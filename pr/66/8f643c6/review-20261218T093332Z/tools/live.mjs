import {
  launch, newContext, outDir, stepLogger, setView, startDemo, openAdminView, apiCall, captureAll, capture,
} from './lib.mjs';

const L = outDir(process.env.LIVE_DIR ?? 'live');
const C = outDir(process.env.CAP_DIR ?? 'captures');
const step = stepLogger(L);
const browser = await launch();
const context = await newContext(browser, '2001:db8:66:a0::1');
const page = await context.newPage();

const solid = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('main a, main button')]
      .filter((el) => el.classList.contains('bg-brand') && el.offsetParent !== null)
      .map((el) => el.textContent.trim()),
  );
const h1s = () => page.evaluate(() => [...document.querySelectorAll('h1')].map((h) => h.textContent.trim()));
const cartCount = () => page.locator('[data-testid="cart-count"]').textContent();
const requests = [];
page.on('request', (r) => {
  const u = new URL(r.url());
  if (u.pathname.startsWith('/api/v1/') && r.method() !== 'GET' && !u.pathname.includes('socket'))
    requests.push({
      method: r.method(),
      path: u.pathname,
      bodyKeys: r.postData() ? Object.keys(JSON.parse(r.postData())).sort() : null,
      idempotencyKey: Object.keys(r.headers()).filter((h) => h.toLowerCase().includes('idempotency')),
    });
});

try {
  await page.goto('/');
  await setView(page, { width: 390, scheme: 'light', lang: 'en' });
  const demo = await startDemo(page);
  step('try-demo', { status: demo.status });

  await page.getByRole('button', { name: 'Add to cart: Classic Salmon' }).click();
  await page.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
  for (const slug of ['brown-rice', 'salmon', 'edamame', 'avocado', 'cucumber', 'spicy-mayo', 'crispy-onion'])
    await page.locator(`li[data-slug="${slug}"] [data-action="add"]`).click();
  await page.locator('li[data-slug="salmon"] [data-action="increment"]').click();
  await page.locator('li[data-slug="cucumber"] [data-action="increment"]').click();
  await page.locator('li[data-slug="cucumber"] [data-action="increment"]').click();
  const summary = (await page.getByTestId('bowl-summary').innerText()).replace(/\s+/g, ' ');
  step('bowl', { summary, has924: summary.includes('924'), has186: summary.includes('186,000') });
  await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await page.waitForURL('**/cart');
  await page.goto('/');
  await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
  await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
  await page.getByRole('banner').getByRole('link', { name: /^Cart/ }).click();
  await page.getByRole('link', { name: 'Checkout', exact: true }).click();
  await page.getByTestId('checkout-form').waitFor();
  step('checkout', {
    total: await page.getByTestId('checkout-total').textContent(),
    solid: await solid(),
    h1s: await h1s(),
    cartCount: await cartCount(),
    defaultChecked: await page.locator('input[type=radio]:checked').getAttribute('value'),
  });
  const checkoutShots = await captureAll(page, C, 'checkout');

  await page.getByLabel('Cash on delivery').check();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL('**/order-placed/*');
  const orderId = page.url().split('/').pop();
  await page.getByTestId('order-placed').waitFor();
  step('order-placed', {
    orderId,
    status: await page.getByTestId('order-placed').getAttribute('data-status'),
    total: await page.locator('[data-field="total"]').textContent(),
    solid: await solid(),
    h1s: await h1s(),
    cartCount: await cartCount(),
    requests: requests.slice(),
  });
  await captureAll(page, C, 'order-placed');
  const { adminPage, accessToken } = await openAdminView(page, context);
  await page.bringToFront();

  const joined = new Promise((resolve) => {
    page.on('websocket', (ws) => {
      if (!ws.url().includes('/socket.io/')) return;
      ws.on('framereceived', (f) => {
        if (String(f.payload).startsWith('40/rt,')) resolve(true);
      });
    });
  });
  await page.getByRole('link', { name: 'See this order' }).click();
  await page.getByTestId('order').waitFor();
  await joined;
  await page.waitForTimeout(800);
  const order = page.getByTestId('order');
  step('order-page', {
    total: await order.locator('[data-field="total"]').textContent(),
    delivery: await order.locator('[data-field="delivery"]').textContent(),
    status: await order.locator('[data-field="status"]').textContent(),
    arrivedOnFirstLoad: await page.locator('li[data-arrived]').count(),
    events: await order.locator('[data-field="event-status"]').allTextContents(),
    by: await order.locator('[data-field="event-by"]').allTextContents(),
    cancelShown: await page.locator('[data-action="cancel"]').count(),
    solid: await solid(),
    h1s: await h1s(),
    cartCount: await cartCount(),
  });
  await captureAll(page, C, 'order-before');

  const sampler = (limitMs) =>
    page.evaluate((limit) => {
      window.__samples = [];
      const t0 = performance.now();
      const tick = () => {
        const li = document.querySelector('[data-testid="timeline"] li[data-arrived]');
        window.__samples.push({
          t: Math.round(performance.now() - t0),
          status: document.querySelector('[data-testid="order"] [data-field="status"]')?.textContent,
          arrived: li?.dataset.status ?? null,
          bg: li ? getComputedStyle(li).backgroundColor : null,
          layer: li ? `${getComputedStyle(li, '::before').backgroundColor}@${getComputedStyle(li, '::before').opacity}` : null,
          opacity: li ? Number(getComputedStyle(li, '::before').opacity) : null,
          transition: li ? `${getComputedStyle(li, '::before').transitionProperty}|${getComputedStyle(li, '::before').transitionDelay}|${getComputedStyle(li, '::before').transitionDuration}|row:${getComputedStyle(li).transitionProperty}:${getComputedStyle(li).transitionDuration}` : null,
        });
        if (performance.now() - t0 < limit) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, limitMs);
  const condense = (samples) => {
    const first = samples.find((s) => s.arrived);
    if (!first) return { first: null, n: samples.length };
    const at = (ms) => samples.findLast((s) => s.t <= first.t + ms) ?? null;
    const lastFull = samples.findLast((s) => s.arrived && s.opacity === 1);
    const clear = samples.find((s) => s.t > first.t && s.arrived && s.opacity === 0);
    return {
      firstArrivedAtMs: first.t,
      firstLayer: first.layer,
      rowBg: first.bg,
      transition: samples.findLast((s) => s.transition)?.transition,
      lastFullAfterMs: lastFull ? lastFull.t - first.t : null,
      transparentAfterMs: clear ? clear.t - first.t : null,
      checkpoints: Object.fromEntries(
        [0, 500, 900, 1000, 1100, 1500, 2000, 2500, 3000, 3200, 3500].map((ms) => [ms, at(ms)?.layer]),
      ),
    };
  };

  await sampler(4500);
  const started = Date.now();
  const moved = await apiCall(adminPage, 'POST', `/api/v1/admin/orders/${orderId}/transition`, accessToken, { to: 'PREPARING' });
  await page.locator('[data-testid="order"] [data-field="status"]').filter({ hasText: 'Preparing' }).waitFor({ timeout: 5000 });
  const shownMs = Date.now() - started;
  await page.waitForTimeout(4700);
  const samples = await page.evaluate(() => window.__samples);
  step('preparing', {
    moved: moved.status,
    shownAfterMs: shownMs,
    cancelShown: await page.locator('[data-action="cancel"]').count(),
    arrived: await page.locator('li[data-arrived]').getAttribute('data-status'),
    ...condense(samples),
    sampleCount: samples.length,
  });
  await captureAll(page, C, 'order-after');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => {
    window.__rm = [];
  });
  const moved2 = await apiCall(adminPage, 'POST', `/api/v1/admin/orders/${orderId}/transition`, accessToken, { to: 'OUT_FOR_DELIVERY' });
  await page.locator('li[data-arrived][data-status="OUT_FOR_DELIVERY"]').waitFor({ timeout: 5000 });
  const t0 = Date.now();
  const rm = [];
  for (const ms of [0, 1000, 2000, 3200, 5000, 10000, 20000]) {
    await page.waitForTimeout(Math.max(0, ms - (Date.now() - t0)));
    rm.push({
      ms,
      layer: await page.locator('li[data-arrived]').evaluate((li) => `${getComputedStyle(li, '::before').backgroundColor}@${getComputedStyle(li, '::before').opacity}`),
      transitionDuration: await page.locator('li[data-arrived]').evaluate((li) => getComputedStyle(li, '::before').transitionDuration),
    });
  }
  step('reduced-motion', { moved: moved2.status, samples: rm });
  for (const view of [{ width: 390, scheme: 'light', lang: 'en' }, { width: 1440, scheme: 'light', lang: 'en' }, { width: 390, scheme: 'dark', lang: 'en' }, { width: 390, scheme: 'light', lang: 'vi' }]) {
    await setView(page, view);
    await capture(page, C, `order-highlight-${view.width}-${view.scheme}-${view.lang}`);
  }
  await setView(page, { width: 390, scheme: 'light', lang: 'en' });
  const moved3 = await apiCall(adminPage, 'POST', `/api/v1/admin/orders/${orderId}/transition`, accessToken, { to: 'DELIVERED' });
  await page.locator('li[data-arrived][data-status="DELIVERED"]').waitFor({ timeout: 5000 });
  await page.waitForTimeout(500);
  step('reduced-next-update', {
    moved: moved3.status,
    rows: await page.locator('[data-testid="timeline"] li').evaluateAll((lis) =>
      lis.map((li) => ({ status: li.dataset.status, arrived: li.hasAttribute('data-arrived'), bg: getComputedStyle(li).backgroundColor, layer: `${getComputedStyle(li, '::before').content}|${getComputedStyle(li, '::before').backgroundColor}@${getComputedStyle(li, '::before').opacity}` })),
    ),
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  await page.getByRole('banner').getByRole('link', { name: 'Orders' }).click();
  await page.getByTestId('orders').waitFor();
  step('orders-one', { cards: await page.locator('[data-testid="orders"] > li').count(), solid: await solid(), h1s: await h1s() });
  await captureAll(page, C, 'orders-1');

  await page.goto('/');
  await page.getByRole('button', { name: 'Add to cart: Classic Salmon' }).click();
  await page.getByRole('banner').getByRole('link', { name: /^Cart/ }).click();
  await page.getByRole('link', { name: 'Checkout', exact: true }).click();
  await page.getByTestId('checkout-form').waitFor();
  const before = requests.length;
  await page.getByLabel('Card (simulated)').check();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL('**/pay/*');
  const cardId = page.url().split('/').pop();
  await page.getByTestId('pay').waitFor();
  step('pay', {
    cardId,
    state: await page.getByTestId('pay').getAttribute('data-state'),
    amount: await page.getByTestId('pay-amount').textContent(),
    cartCount: await cartCount(),
    solid: await solid(),
    h1s: await h1s(),
    requests: requests.slice(before),
  });
  await captureAll(page, C, 'pay');
  await page.getByRole('button', { name: 'Decline', exact: true }).click();
  await page.locator('[data-testid="pay"][data-state="declined"]').waitFor();
  step('declined', {
    text: await page.locator('[data-field="state"]').textContent(),
    tryAgain: await page.getByRole('link', { name: 'Try again' }).count(),
    cartCount: await cartCount(),
    solid: await solid(),
    requests: requests.slice(before),
  });
  await captureAll(page, C, 'pay-declined');

  await page.getByRole('banner').getByRole('link', { name: 'Orders' }).click();
  await page.getByTestId('orders').waitFor();
  await captureAll(page, C, 'orders-2');

  for (const [path, base] of [['/login', 'login-demo'], ['/register', 'register-demo'], ['/admin/login', 'admin-login-demo']]) {
    await page.goto(path);
    await page.locator('main form').waitFor();
    step(base, { h1s: await h1s(), solid: await solid(), header: (await page.getByRole('banner').innerText()).replace(/\s+/g, ' ') });
    await captureAll(page, C, base);
  }

  await page.goto('/orders');
  await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).waitFor();
  for (const [path, base] of [['/login', 'login'], ['/register', 'register'], ['/admin/login', 'admin-login'], ['/orders', 'orders-signed-out'], [`/orders/${orderId}`, 'order-signed-out'], ['/checkout', 'checkout-signed-out']]) {
    await page.goto(path);
    await page.locator('main form').first().waitFor();
    step(base, { h1s: await h1s(), h2s: await page.evaluate(() => [...document.querySelectorAll('main h2')].map((h) => h.textContent.trim())), solid: await solid() });
    await captureAll(page, C, base);
  }
  step('done', { orderId, cardId, requests });
} catch (error) {
  step('error', { message: String(error?.stack ?? error) });
  await capture(page, L, 'error').catch(() => {});
} finally {
  await browser.close();
}
