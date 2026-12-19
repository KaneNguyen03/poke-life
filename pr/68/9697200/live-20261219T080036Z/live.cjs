const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PW_MODULE);

const [web, out] = process.argv.slice(2);
const caps = path.join(out, 'captures');
fs.mkdirSync(caps, { recursive: true });
const results = {};
const log = (...parts) => {
  const line = parts.map((p) => (typeof p === 'string' ? p : JSON.stringify(p))).join(' ');
  console.log(line);
  fs.appendFileSync(path.join(out, 'scenario.txt'), `${line}\n`);
};
const BOWL = ['rice', 'salmon', 'edamame', 'shoyu'];

async function placeOrder(page) {
  await page.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
  for (const slug of BOWL)
    await page.locator(`li[data-slug="${slug}"]`).locator('[data-action="add"]').click();
  await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await page.waitForURL('**/cart');
  await page.getByRole('link', { name: 'Checkout', exact: true }).click();
  await page.getByLabel('Cash on delivery').check();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL(/\/order-placed\/[0-9a-f-]{36}$/);
  return /\/order-placed\/([0-9a-f-]{36})$/.exec(page.url())[1];
}

function socketJoined(page) {
  return new Promise((resolve) => {
    page.on('websocket', (socket) => {
      socket.on('framereceived', (frame) => {
        if (String(frame.payload).startsWith('40/rt,')) resolve();
      });
    });
  });
}

async function liveRegion(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  const byId = new Map(nodes.map((n) => [n.nodeId, n]));
  const text = (n) =>
    n.role?.value === 'StaticText'
      ? (n.name?.value ?? '')
      : (n.childIds ?? []).map((id) => byId.get(id)).filter(Boolean).map(text).join('');
  return nodes
    .filter(
      (n) =>
        n.role?.value === 'paragraph' &&
        (n.properties ?? []).some((p) => p.name === 'live' && p.value.value === 'polite'),
    )
    .map((n) => ({ role: n.role.value, live: 'polite', text: text(n) }));
}

const card = (admin, id) => admin.locator(`li[data-order-id="${id}"]`);

async function move(admin, id, label) {
  await card(admin, id).getByRole('button', { name: label, exact: true }).click();
}

async function setLocale(page, locale) {
  await page.evaluate((l) => localStorage.setItem('poke-locale', l), locale);
}

async function solidActions(page) {
  return page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.backgroundColor = 'var(--color-brand)';
    document.body.append(probe);
    const brand = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return [...document.querySelectorAll('a, button')]
      .filter((el) => getComputedStyle(el).backgroundColor === brand)
      .filter((el) => !el.hasAttribute('aria-pressed'))
      .filter((el) => el.checkVisibility())
      .map((el) => el.textContent.trim());
  });
}

async function sweep(admin, second, results, browser) {
  results.largeText = [];
  for (const locale of ['en', 'vi']) {
    await setLocale(admin, locale);
    await admin.reload();
    await card(admin, second).waitFor();
    for (const width of [320, 340, 360, 375, 390]) {
      await admin.setViewportSize({ width, height: 800 });
      for (const scale of [100, 150, 175, 200]) {
        const cell = await admin.evaluate((s) => {
          document.documentElement.style.fontSize = `${s}%`;
          const root = document.documentElement;
          const over = root.scrollWidth - root.clientWidth;
          const offenders = over > 0
            ? [...document.querySelectorAll('body *')].filter((el) => el.getBoundingClientRect().right > root.clientWidth + 0.5).slice(0, 3).map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)}`)
            : [];
          return { over, offenders };
        }, scale);
        results.largeText.push({ locale, width, scale, ...cell });
      }
      await admin.evaluate(() => { document.documentElement.style.fontSize = ''; });
    }
  }
  log('large text:', results.largeText.filter((c) => c.over > 0).length, 'cells scroll sideways of', results.largeText.length);

  if (browser) { fs.writeFileSync(path.join(out, 'sweep.json'), JSON.stringify(results.largeText, null, 1)); await browser.close(); }
}

async function main() {
  const browser = await chromium.launch();
  const context = await browser.newContext({ extraHTTPHeaders: { 'cf-connecting-ip': '2001:db8:14:1::1' }, viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const navigations = [];

  await page.goto(`${web}/`);
  const key = await page.evaluate(() =>
    Object.keys(localStorage).find((k) => k.includes('locale')) ?? null,
  );
  log('locale storage key', key);
  await page.getByRole('button', { name: 'Try the demo' }).click();
  await page.getByRole('button', { name: 'Open admin view' }).waitFor();
  const opened = context.waitForEvent('page');
  await page.getByRole('button', { name: 'Open admin view' }).click();
  const admin = await opened;
  await admin.waitForURL('**/admin');
  await admin.getByTestId('admin-layout').waitFor();
  log('step 1: demo started, admin tab at', new URL(admin.url()).pathname);

  const adminJoined = socketJoined(admin);
  await admin.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Orders board' }).click();
  await admin.waitForURL('**/admin/orders');
  await adminJoined;
  await admin.locator('section[data-status="PLACED"]').getByText('No orders').waitFor();
  results.emptySolid = await solidActions(admin);
  log('board empty, solid brand actions:', results.emptySolid);
  admin.on('framenavigated', (frame) => {
    if (frame === admin.mainFrame()) navigations.push(frame.url());
  });

  const first = await placeOrder(page);
  const started = Date.now();
  await card(admin, first).waitFor();
  const firstColumn = await card(admin, first).evaluate((el) => el.closest('section').dataset.status);
  log('step 2: order', first.slice(0, 8), 'appeared in column', firstColumn, 'after', Date.now() - started, 'ms; admin navigations since board load:', navigations.length);
  results.arrival = { column: firstColumn, navigations: navigations.length };

  const customerJoined = socketJoined(page);
  await page.getByRole('link', { name: 'See this order' }).click();
  await page.waitForURL(`**/orders/${first}`);
  await customerJoined;
  await page.getByTestId('order').waitFor();
  results.region = [{ step: 'first load', status: await page.locator('[data-field="status"]').textContent(), region: await liveRegion(page) }];
  log('step 3: customer on /orders/:id, live region on first load:', results.region[0]);

  for (const [label, word] of [
    ['Start preparing', 'Preparing'],
    ['Send out for delivery', 'Out for delivery'],
    ['Mark delivered', 'Delivered'],
  ]) {
    const t0 = Date.now();
    await move(admin, first, label);
    await page.locator('[data-testid="order"] [data-field="status"]').filter({ hasText: word }).waitFor();
    await page.waitForFunction((w) => document.querySelector('[aria-live="polite"].sr-only')?.textContent === w, word);
    const entry = { step: label, status: word, ms: Date.now() - t0, region: await liveRegion(page) };
    results.region.push(entry);
    log('step 4:', label, '-> customer shows', word, 'in', entry.ms, 'ms; AX live region:', entry.region);
  }
  await card(admin, first).and(admin.locator('[data-status="DELIVERED"]')).waitFor();
  results.deliveredButtons = await card(admin, first).getByRole('button').count();
  log('step 5: delivered card buttons:', results.deliveredButtons, 'admin navigations:', navigations.length);

  await page.goto(`${web}/`);
  const second = await placeOrder(page);
  await card(admin, second).waitFor();
  await move(admin, second, 'Start preparing');
  await card(admin, second).and(admin.locator('[data-status="PREPARING"]')).waitFor();
  await move(admin, second, 'Send out for delivery');
  await card(admin, second).and(admin.locator('[data-status="OUT_FOR_DELIVERY"]')).waitFor();
  results.secondButtons = await card(admin, second).locator(':scope > div > button').allTextContents();
  log('step 6: second order', second.slice(0, 8), 'out for delivery, its buttons:', results.secondButtons);
  results.fullSolid = await solidActions(admin);
  log('board with orders, solid brand actions:', results.fullSolid);
  await page.goto(`${web}/`);
  const third = await placeOrder(page);
  await card(admin, third).waitFor();
  const thirdPosts = [];
  admin.on('request', (r) => { if (r.method() === 'POST' && r.url().includes(`/admin/orders/${third}/transition`)) thirdPosts.push(r.postData()); });
  await card(admin, third).getByRole('button', { name: 'Cancel', exact: true }).click();
  const placedDialog = card(admin, third).locator('dialog');
  await admin.waitForTimeout(500);
  results.placedCancel = {
    dialogOpen: await placedDialog.evaluate((d) => d.open),
    label: await placedDialog.locator('label').textContent(),
    required: await placedDialog.locator('input[name="reason"]').evaluate((i) => i.required),
    requestsBeforeConfirm: thirdPosts.length,
  };
  await admin.screenshot({ path: path.join(caps, 'cancel-dialog-from-placed-1440-light-en.png') });
  await placedDialog.getByRole('button', { name: 'Cancel order', exact: true }).click();
  await card(admin, third).and(admin.locator('[data-status="CANCELLED"]')).waitFor();
  results.placedCancel.requests = thirdPosts.slice();
  results.placedCancel.buttonsAfter = await card(admin, third).locator(':scope > div > button').count();
  log('step 6b: cancel from Placed:', results.placedCancel);
  results.ids = { first, second, third };
  fs.writeFileSync(path.join(out, 'ids.json'), JSON.stringify(results.ids));

  const shot = async (target, name, width) => {
    await target.setViewportSize({ width, height: 900 });
    await target.waitForTimeout(300);
    const file = path.join(caps, `${name}.png`);
    await target.screenshot({ path: file, fullPage: true });
    const overflow = await target.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const badges = await target.evaluate(() =>
      [...document.querySelectorAll('[data-field="status"]')].map((badge) => {
        const box = badge.getBoundingClientRect();
        const holder = (badge.closest('li[data-order-id]') ?? badge.closest('[data-testid="order"]')).getBoundingClientRect();
        return box.left >= holder.left - 0.5 && box.right <= holder.right + 0.5;
      }),
    );
    log('capture', name, 'overflow', overflow, 'badges inside', badges.every(Boolean), badges.length);
    return { name, overflow, badgesInside: badges.every(Boolean) };
  };

  const orderPage = await context.newPage();
  results.captures = [];
  if (process.env.ONLY_SWEEP) { await orderPage.close(); return sweep(admin, second, results, browser); }
  const early = [];
  for (const locale of ['en', 'vi']) {
    await setLocale(admin, locale);
    await admin.reload();
    await card(admin, second).waitFor();
    for (const width of [1440, 390]) early.push(await shot(admin, `board-${width}-light-${locale}`, width));
  }
  fs.writeFileSync(path.join(out, 'early.json'), JSON.stringify(early, null, 1));
  log('early captures written');

  for (const scheme of ['light', 'dark']) {
    await admin.emulateMedia({ colorScheme: scheme });
    await orderPage.emulateMedia({ colorScheme: scheme });
    for (const locale of ['en', 'vi']) {
      await setLocale(admin, locale);
      await admin.reload();
      await card(admin, second).waitFor();
      for (const width of [1440, 390]) {
        results.captures.push(await shot(admin, `board-${width}-${scheme}-${locale}`, width));
        for (const [tag, id] of [['order1', first], ['order2', second]]) {
          await orderPage.goto(`${web}/orders/${id}`);
          await orderPage.getByTestId('order').waitFor();
          results.captures.push(await shot(orderPage, `${tag}-${width}-${scheme}-${locale}`, width));
        }
      }
    }
    if (scheme === 'light' || scheme === 'dark') {
      await setLocale(admin, 'en');
      await admin.reload();
      await card(admin, second).waitFor();
      results[`shadow-${scheme}`] = await card(admin, second).evaluate((el) => getComputedStyle(el).boxShadow);
      log('card box-shadow', scheme, results[`shadow-${scheme}`]);
    }
  }
  await admin.emulateMedia({ colorScheme: 'light' });
  await orderPage.close();
  await sweep(admin, second, results, null);

  await setLocale(admin, 'en');
  await admin.reload();
  await admin.setViewportSize({ width: 390, height: 844 });
  await card(admin, second).waitFor();
  results.targets = await admin.evaluate(() =>
    [...document.querySelectorAll('main a, main button, main input, dialog input, dialog button')]
      .filter((el) => el.checkVisibility())
      .map((el) => {
        const box = el.getBoundingClientRect();
        return { label: (el.textContent || el.getAttribute('name') || '').trim().slice(0, 30), w: Math.round(box.width * 10) / 10, h: Math.round(box.height * 10) / 10 };
      }),
  );
  log('targets at 390 (board):', results.targets.filter((t) => t.w < 44 || t.h < 44).length, 'under 44 of', results.targets.length);

  results.focus = [];
  await admin.evaluate(() => document.activeElement?.blur());
  for (let i = 0; i < 80; i += 1) {
    await admin.keyboard.press('Tab');
    const f = await admin.evaluate((id) => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      return {
        inMain: !!el.closest('main'),
        label: el.textContent.trim().slice(0, 30),
        outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} offset ${s.outlineOffset}`,
        target: el.closest('li[data-order-id]')?.dataset.orderId === id && el.textContent.trim() === 'Cancel',
      };
    }, second);
    if (f?.inMain) results.focus.push(f);
    if (f?.target) break;
  }
  log('focus ring in main:', results.focus);

  const cancelOfSecond = card(admin, second).getByRole('button', { name: 'Cancel', exact: true });
  const focusedIsCancel = await cancelOfSecond.evaluate((el) => el === document.activeElement);
  log('Cancel of the out-for-delivery card focused by Tab:', focusedIsCancel);
  const active = () => admin.evaluate(() => {
    const el = document.activeElement;
    return `${el.tagName.toLowerCase()}${el.getAttribute('name') ? `[name=${el.getAttribute('name')}]` : ''} "${el.textContent.trim().slice(0, 20)}" inDialog=${!!el.closest('dialog')}`;
  });
  const dialog = card(admin, second).locator('dialog');
  results.dialog = [];
  await admin.keyboard.press('Enter');
  results.dialog.push(`Enter -> open=${await dialog.evaluate((d) => d.open)} modal=${await dialog.evaluate((d) => d.matches(':modal'))} focus=${await active()}`);
  results.dialogSolid = await solidActions(admin);
  results.dialogTargets = await dialog.evaluate((d) => [...d.querySelectorAll('input, button')].map((el) => { const b = el.getBoundingClientRect(); return `${(el.textContent || el.name).trim()} ${Math.round(b.width)}x${Math.round(b.height)} outline-when-focused`; }));
  for (const keys of ['Tab', 'Tab', 'Tab', 'Tab', 'Shift+Tab']) {
    await admin.keyboard.press(keys);
    const ring = await admin.evaluate(() => { const s = getComputedStyle(document.activeElement); return `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} offset ${s.outlineOffset}`; });
    results.dialog.push(`${keys} -> ${await active()} ring ${ring}`);
  }
  await admin.keyboard.press('Escape');
  results.dialog.push(`Escape -> open=${await dialog.evaluate((d) => d.open)} focus=${await active()} isCancel=${await cancelOfSecond.evaluate((el) => el === document.activeElement)}`);
  await admin.keyboard.press('Enter');
  results.dialog.push(`Enter -> open=${await dialog.evaluate((d) => d.open)} focus=${await active()}`);
  await admin.keyboard.press('Enter');
  const invalid = await dialog.locator('input[name="reason"]').getAttribute('aria-invalid');
  const message = await dialog.locator('input[name="reason"]').evaluate((el) => document.getElementById(el.getAttribute('aria-describedby') ?? '')?.textContent ?? null);
  results.dialog.push(`Enter on an empty reason -> open=${await dialog.evaluate((d) => d.open)} aria-invalid=${invalid} message="${message}" focus=${await active()}`);
  await admin.screenshot({ path: path.join(caps, 'dialog-empty-reason-390-light-en.png') });
  await admin.keyboard.type('The rider could not reach the address');
  const customer2 = page;
  const rejoined = socketJoined(customer2);
  await customer2.goto(`${web}/orders/${second}`);
  await rejoined;
  await customer2.getByTestId('order').waitFor();
  await admin.keyboard.press('Enter');
  await card(admin, second).and(admin.locator('[data-status="CANCELLED"]')).waitFor();
  results.dialog.push(`typed a reason, Enter -> card in CANCELLED, buttons=${await card(admin, second).getByRole('button').count()}`);
  await customer2.locator('[data-testid="order"] [data-field="status"]').filter({ hasText: 'Cancelled' }).waitFor();
  results.cancelled = { region: await liveRegion(customer2), reasonLine: await customer2.getByText('Reason: The rider could not reach the address').count() };
  log('dialog by keyboard:', results.dialog);
  log('dialog open, solid brand actions:', results.dialogSolid, 'dialog controls at 390:', results.dialogTargets);
  log('customer tab after the cancel:', results.cancelled);
  log('admin navigations during the whole run:', navigations.length);
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 1));
  await browser.close();
}

main().catch((error) => {
  log('FAILED', error.stack);
  process.exit(1);
});
