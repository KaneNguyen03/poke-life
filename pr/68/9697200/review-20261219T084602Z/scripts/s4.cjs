const L = require('./lib.cjs');
const out = process.argv[2];
const { log, results, save, cap } = L.logger(out);

async function apiPost(page, token, path, body, extra = {}) {
  return page.evaluate(async ({ path, token, body, extra }) => {
    const r = await fetch(path, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...extra }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => null);
    return { status: r.status, id: j?.id };
  }, { path, token, body, extra });
}

async function main() {
  const browser = await L.chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-connecting-ip': process.env.IP || '2001:db8:6807:1::1' } });
  const page = await context.newPage();
  const ct = await L.startDemo(page);
  const { admin, adminToken: at } = await L.openAdmin(page, context);
  await admin.goto(`${L.WEB}/admin/orders`);
  await admin.locator('section[data-status="PLACED"]').waitFor();
  const first = await L.placeOrder(page, 'cash');
  const place = async () => (await apiPost(page, ct, '/api/v1/orders', first.body, { 'idempotency-key': await page.evaluate(() => crypto.randomUUID()) })).id;
  const prep = await place();
  await apiPost(admin, at, `/api/v1/admin/orders/${prep}/transition`, { to: 'PREPARING' });
  await admin.setViewportSize({ width: 390, height: 844 });
  await admin.locator(`section[data-status="PREPARING"] li[data-order-id="${prep}"]`).waitFor();
  const posts = [];
  admin.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/transition')) posts.push(r.postData()); });
  results.cases = [];
  for (const [status, id, next] of [['PLACED', first.id, 'Start preparing'], ['PREPARING', prep, 'Send out for delivery']]) {
    const card = admin.locator(`li[data-order-id="${id}"]`);
    const gap = await card.evaluate((li, n) => {
      const bs = [...li.querySelectorAll('button')].filter((b) => !b.closest('dialog'));
      const a = bs.find((b) => b.textContent === n);
      const c = bs.find((b) => b.textContent === 'Cancel');
      const ra = a.getBoundingClientRect(); const rc = c.getBoundingClientRect();
      return { next: [Math.round(ra.left), Math.round(ra.right)], cancel: [Math.round(rc.left), Math.round(rc.right)], gapX: Math.round(rc.left - ra.right), sameRow: Math.round(ra.top) === Math.round(rc.top) };
    }, next);
    posts.length = 0;
    await card.getByRole('button', { name: 'Cancel', exact: true }).click();
    await admin.waitForTimeout(1200);
    const r = { status, gap, postsAfterOneClick: [...posts], dialogOpen: await admin.locator('dialog[open]').count() };
    if (r.dialogOpen) {
      r.dialog = await admin.evaluate(() => {
        const d = document.querySelector('dialog[open]');
        const input = d.querySelector('input[name=reason]');
        const label = d.querySelector(`label[for="${input.id}"]`)?.textContent ?? input.labels?.[0]?.textContent;
        return { name: document.getElementById(d.getAttribute('aria-labelledby'))?.textContent, label, required: input.required, focus: document.activeElement === input, buttons: [...d.querySelectorAll('button')].map((b) => `${b.textContent} ${Math.round(b.getBoundingClientRect().width)}px`) };
      });
      r.solidWithDialog = await L.solidActions(admin);
      await admin.screenshot({ path: cap(`60-dialog-${status.toLowerCase()}-390-en`) });
      await admin.keyboard.press('Escape');
      await admin.waitForTimeout(300);
      r.afterEscape = { posts: posts.length, open: await admin.locator('dialog[open]').count(), focusOnCancel: await card.getByRole('button', { name: 'Cancel', exact: true }).evaluate((b) => b === document.activeElement) };
      if (status === 'PLACED') {
        await card.getByRole('button', { name: 'Cancel', exact: true }).click();
        await admin.locator('dialog[open]').getByRole('button', { name: 'Cancel order', exact: true }).click();
        await admin.locator(`section[data-status="CANCELLED"] li[data-order-id="${id}"]`).waitFor({ timeout: 10000 });
        r.confirmed = { posts: [...posts], column: 'CANCELLED', buttons: await admin.locator(`li[data-order-id="${id}"] button:not(dialog button)`).count(), focus: await L.focused(admin) };
      }
    } else {
      await admin.waitForTimeout(800);
      r.columnAfter = await admin.evaluate((i) => document.querySelector(`li[data-order-id="${i}"]`)?.closest('section')?.dataset.status, id);
    }
    results.cases.push(r);
    log('S4', JSON.stringify(r));
  }
  save();
  await browser.close();
}
main().then(() => { save(); log('done'); }, (e) => { save(); log('FAILED', String(e && e.stack || e)); process.exit(1); });
