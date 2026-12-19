const L = require('./lib.cjs');
const out = process.argv[2];
const { log, results, save, cap } = L.logger(out);

const STATUS = {
  en: { PLACED: 'Placed', PREPARING: 'Preparing', OUT_FOR_DELIVERY: 'Out for delivery', DELIVERED: 'Delivered', CANCELLED: 'Cancelled' },
  vi: { PLACED: 'Đã đặt', PREPARING: 'Đang chuẩn bị', OUT_FOR_DELIVERY: 'Đang giao', DELIVERED: 'Đã giao', CANCELLED: 'Đã hủy' },
};
const MOVE = {
  en: { PREPARING: 'Start preparing', OUT_FOR_DELIVERY: 'Send out for delivery', DELIVERED: 'Mark delivered', CANCELLED: 'Cancel' },
  vi: { PREPARING: 'Bắt đầu chuẩn bị', OUT_FOR_DELIVERY: 'Bắt đầu giao hàng', DELIVERED: 'Đánh dấu đã giao', CANCELLED: 'Hủy' },
};

async function setLang(page, code) {
  await page.getByRole('group', { name: /Language|Ngôn ngữ/ }).locator(`button[lang="${code}"]`).click();
  await page.waitForFunction((c) => document.documentElement.lang === c, code);
}

async function main() {
  const browser = await L.chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    extraHTTPHeaders: { 'cf-connecting-ip': '2001:db8:68:1::1' },
  });
  const page = await context.newPage();
  await L.startDemo(page);
  const { admin } = await L.openAdmin(page, context);
  const adminNavs = [];
  admin.on('framenavigated', (f) => { if (f === admin.mainFrame()) adminNavs.push(new URL(f.url()).pathname); });
  const adminFrames = [];
  admin.on('websocket', (ws) => ws.on('framereceived', (f) => adminFrames.push({ t: Date.now(), p: String(f.payload).slice(0, 200) })));
  const boardGets = [];
  admin.on('request', (r) => { const u = new URL(r.url()); if (r.method() === 'GET' && u.pathname === '/api/v1/admin/orders') boardGets.push({ t: Date.now(), q: u.search }); });

  const nav = admin.getByRole('navigation', { name: 'Admin' });
  results.nav = {
    links: await nav.getByRole('link').evaluateAll((as) => as.map((a) => `${a.textContent} ${a.getAttribute('href')} ${a.getAttribute('aria-current') ?? ''}`)),
    h1OnHome: await L.h1s(admin),
  };
  const joined = L.socketJoined(admin);
  await nav.getByRole('link', { name: 'Orders board' }).click();
  await admin.waitForURL('**/admin/orders');
  await admin.locator('section[data-status="PLACED"]').waitFor();
  await joined;
  results.nav.onBoard = await nav.getByRole('link').evaluateAll((as) => as.map((a) => `${a.textContent} ${a.getAttribute('aria-current') ?? ''}`));
  results.boardH1 = await L.h1s(admin);
  results.headings = await admin.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3, main h4')].map((h) => `${h.tagName} ${h.textContent.trim()}`));
  results.solidEmpty = await L.solidActions(admin);
  log('nav', results.nav, 'h1', results.boardH1, 'solid empty', results.solidEmpty);
  await admin.screenshot({ path: cap('01-board-empty-1440'), fullPage: true });
  const navsBefore = adminNavs.length;

  const one = await L.placeOrder(page, 'cash');
  results.orderBody = one.body;
  const card1 = admin.locator(`section[data-status="PLACED"] li[data-order-id="${one.id}"]`);
  await card1.waitFor({ timeout: 15000 });
  results.arrival = { ms: Date.now() - one.clickedAt, adminNavigationsSince: adminNavs.length - navsBefore, column: 'PLACED' };
  log('arrival', results.arrival);
  results.placedButtons = await card1.locator('button:not(dialog button)').allTextContents();
  log('placed card buttons', results.placedButtons);
  await admin.screenshot({ path: cap('02-board-arrival-1440'), fullPage: true });

  const custJoined = L.socketJoined(page);
  await page.getByRole('link', { name: 'See this order' }).click();
  await page.waitForURL(`**/orders/${one.id}`);
  await page.locator('[data-testid="order"]').waitFor();
  await custJoined;
  await page.waitForTimeout(500);
  results.customerFirst = { status: await page.locator('[data-testid="order"] [data-field="status"]').textContent(), live: await L.liveRegions(page), h1: await L.h1s(page) };
  log('customer first load', results.customerFirst);

  results.steps = [];
  for (const to of ['PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED']) {
    const card = admin.locator(`li[data-order-id="${one.id}"]`);
    const t0 = Date.now();
    await card.getByRole('button', { name: MOVE.en[to], exact: true }).click();
    await page.waitForFunction(
      ([w]) => document.querySelector('[data-testid="order"] [data-field="status"]')?.textContent === w,
      [STATUS.en[to]], { timeout: 10000 },
    );
    const ms = Date.now() - t0;
    await page.waitForTimeout(300);
    const live = await L.liveRegions(page);
    const column = await admin.locator(`li[data-order-id="${one.id}"]`).evaluate((li) => li.closest('section').dataset.status);
    results.steps.push({ to, customerMs: ms, live, adminColumn: column });
    log('step', to, ms, 'ms', JSON.stringify(live), 'column', column);
  }
  const delivered = admin.locator(`li[data-order-id="${one.id}"]`);
  results.deliveredButtons = await delivered.locator('button').count();
  log('delivered card buttons', results.deliveredButtons);
  await page.screenshot({ path: cap('03-customer-delivered-1440'), fullPage: true });

  await page.reload();
  await page.locator('[data-testid="order"]').waitFor();
  await page.waitForTimeout(800);
  results.customerReload = await L.liveRegions(page);
  log('after reload', results.customerReload);
  save();

  await page.goto(`${L.WEB}/`);
  const two = await L.placeOrder(page, 'cash');
  await admin.locator(`section[data-status="PLACED"] li[data-order-id="${two.id}"]`).waitFor();
  const custJoined2 = L.socketJoined(page);
  await page.getByRole('link', { name: 'See this order' }).click();
  await page.locator('[data-testid="order"]').waitFor();
  await custJoined2;
  await setLang(page, 'vi');
  await page.waitForTimeout(500);
  results.vi = { first: await L.liveRegions(page), steps: [] };
  const adminLang = await admin.evaluate(() => document.documentElement.lang);
  results.vi.adminLangAfterCustomerSwitch = adminLang;
  for (const to of ['PREPARING', 'OUT_FOR_DELIVERY']) {
    await admin.locator(`li[data-order-id="${two.id}"]`).getByRole('button', { name: MOVE[adminLang === 'vi' ? 'vi' : 'en'][to], exact: true }).click();
    await page.waitForFunction(
      ([w]) => document.querySelector('[data-testid="order"] [data-field="status"]')?.textContent === w,
      [STATUS.vi[to]], { timeout: 10000 },
    );
    await page.waitForTimeout(300);
    results.vi.steps.push({ to, live: await L.liveRegions(page) });
  }
  log('vi live region', results.vi);
  results.solidWithOrders = await L.solidActions(admin);
  save();

  results.captures = [];
  for (const lang of ['vi', 'en']) {
    await setLang(page, lang);
    if ((await admin.evaluate(() => document.documentElement.lang)) !== lang) await setLang(admin, lang);
    for (const [name, p] of [['board', admin], ['order', page]]) {
      await p.setViewportSize({ width: 390, height: 844 });
      await p.waitForTimeout(400);
      const m = await p.evaluate(() => {
        const root = document.documentElement;
        const badges = [...document.querySelectorAll('[data-field="status"]')].map((b) => {
          const holder = b.closest('li[data-order-id], [data-testid="order"], section');
          const r = b.getBoundingClientRect();
          const h = holder.getBoundingClientRect();
          return { text: b.textContent, inside: r.left >= h.left - 0.5 && r.right <= h.right + 0.5, width: Math.round(r.width), height: Math.round(r.height), whiteSpace: getComputedStyle(b).whiteSpace };
        });
        return { over: root.scrollWidth - root.clientWidth, badges };
      });
      await p.screenshot({ path: cap(`04-${name}-390-${lang}`), fullPage: true });
      results.captures.push({ name, lang, ...m });
      log('capture', name, lang, JSON.stringify(m));
    }
  }
  save();

  await setLang(admin, 'en');
  await setLang(page, 'en');
  const card2 = admin.locator(`li[data-order-id="${two.id}"]`);
  results.ofdButtons = await card2.locator('button:not(dialog button)').allTextContents();
  await admin.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
  await admin.focus('body');
  let tabs = 0;
  const seq = [];
  for (; tabs < 60; tabs++) {
    await admin.keyboard.press('Tab');
    const f = await L.focused(admin);
    seq.push(f);
    const isTarget = await card2.getByRole('button', { name: 'Cancel', exact: true }).evaluate((b) => b === document.activeElement);
    if (isTarget) { tabs++; break; }
  }
  results.keyboard = { tabsToOfdCancel: tabs, sequence: seq };
  const kb = [];
  await admin.keyboard.press('Enter');
  await admin.waitForTimeout(300);
  const dlg = admin.locator('dialog[open]');
  const dialogName = await admin.evaluate(() => {
    const d = document.querySelector('dialog[open]');
    const id = d?.getAttribute('aria-labelledby');
    return id ? document.getElementById(id)?.textContent : null;
  });
  kb.push(`Enter -> open=${await dlg.count()} name="${dialogName}" focus=${await L.focused(admin)}`);
  results.solidDialog = await L.solidActions(admin);
  results.dialogButtons = await dlg.evaluate((d) => [...d.querySelectorAll('button')].map((b) => {
    const cs = getComputedStyle(b);
    return `${b.textContent.trim()} color=${cs.color} bg=${cs.backgroundColor} border=${cs.borderTopColor} ${cs.borderTopWidth} before-mask=${getComputedStyle(b, '::before').maskImage !== 'none'}`;
  }));
  await admin.screenshot({ path: cap('05-dialog-390-en') });
  for (const key of ['Tab', 'Tab', 'Tab', 'Tab', 'Shift+Tab']) {
    await admin.keyboard.press(key);
    kb.push(`${key} -> ${await L.focused(admin)}`);
  }
  await admin.keyboard.press('Escape');
  await admin.waitForTimeout(200);
  kb.push(`Escape -> open=${await admin.locator('dialog[open]').count()} focus=${await L.focused(admin)} isCancel=${await card2.getByRole('button', { name: 'Cancel', exact: true }).evaluate((b) => b === document.activeElement)}`);
  await admin.keyboard.press('Enter');
  await admin.waitForTimeout(200);
  kb.push(`Enter -> open=${await admin.locator('dialog[open]').count()} focus=${await L.focused(admin)}`);
  await admin.keyboard.press('Enter');
  await admin.waitForTimeout(300);
  const err = await admin.evaluate(() => {
    const input = document.querySelector('dialog[open] input[name=reason]');
    const ids = (input.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
    return { invalid: input.getAttribute('aria-invalid'), describedBy: ids.map((id) => document.getElementById(id)?.textContent), focusIsInput: document.activeElement === input, open: Boolean(document.querySelector('dialog[open]')) };
  });
  kb.push(`Enter on blank -> ${JSON.stringify(err)}`);
  await admin.screenshot({ path: cap('06-dialog-error-390-en') });
  await admin.keyboard.type('The rider could not reach the address');
  const posts = [];
  admin.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/transition')) posts.push(r.postData()); });
  await admin.keyboard.press('Enter');
  await admin.locator(`section[data-status="CANCELLED"] li[data-order-id="${two.id}"]`).waitFor({ timeout: 10000 });
  kb.push(`typed reason, Enter -> CANCELLED buttons=${await admin.locator(`li[data-order-id="${two.id}"] button`).count()} focus=${await L.focused(admin)} posts=${JSON.stringify(posts)}`);
  await page.waitForFunction(() => document.querySelector('[data-testid="order"] [data-field="status"]')?.textContent === 'Cancelled', null, { timeout: 10000 });
  await page.waitForTimeout(300);
  kb.push(`customer: status Cancelled, live=${JSON.stringify(await L.liveRegions(page))}, reason line=${await page.getByText('Reason: The rider could not reach the address').count()}`);
  results.dialogKeyboard = kb;
  log('dialog keyboard', kb);
  await page.screenshot({ path: cap('07-customer-cancelled-390-en'), fullPage: true });

  await page.goto(`${L.WEB}/`);
  await page.setViewportSize({ width: 1440, height: 900 });
  const three = await L.placeOrder(page, 'cash');
  const card3 = admin.locator(`li[data-order-id="${three.id}"]`);
  await card3.waitFor();
  results.placedGap390 = await card3.evaluate((li) => {
    const [a, b] = [...li.querySelectorAll(':scope > div > button')];
    const ra = a.getBoundingClientRect();
    const rb = b.getBoundingClientRect();
    return { a: a.textContent, b: b.textContent, aRect: [ra.x, ra.y, ra.width, ra.height].map(Math.round), bRect: [rb.x, rb.y, rb.width, rb.height].map(Math.round), gapX: Math.round(rb.left - ra.right), gapY: Math.round(rb.top - ra.bottom) };
  });
  log('placed card gap at 390', results.placedGap390);
  await card3.screenshot({ path: cap('08-placed-card-390-en') });
  results.ids = { one: one.id, two: two.id, three: three.id };
  results.adminFrames = adminFrames.filter((f) => f.p.includes('order.updated')).length;
  results.boardGets = boardGets.length;
  save();
  await browser.close();
}

main().then(() => { save(); log('done'); }, (e) => { save(); log('FAILED', String(e && e.stack || e)); process.exit(1); });
