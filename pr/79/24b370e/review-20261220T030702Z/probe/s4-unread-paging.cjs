const fs = require('node:fs');
const { spawn } = require('node:child_process');
const L = require('./lib.cjs');
const { expect, log } = L;
const F = 's4-unread-paging.txt';
const PIDFILE = '<scratch>/api.pid';

function startApi() {
  const out = fs.openSync('<scratch>/logs/api-restarted.log', 'a');
  const child = spawn(process.execPath, ['--env-file-if-exists=../../.env', 'dist/main.js'], {
    cwd: `${L.CLONE}/apps/api`,
    env: { ...process.env, TRUSTED_PROXY_IPS: '127.0.0.1,::1' },
    detached: true,
    stdio: ['ignore', out, out],
  });
  child.unref();
  fs.writeFileSync(PIDFILE, String(child.pid));
  return child.pid;
}

async function waitApi() {
  for (let i = 0; i < 60; i += 1) {
    try {
      if ((await fetch(`${L.API}/api/v1/readyz`)).ok) return;
    } catch {}
    await L.sleep(500);
  }
  throw new Error('API not ready');
}

async function customerOverHttp() {
  const r = await fetch(`${L.API}/api/v1/demo/sandboxes`, {
    method: 'POST',
    headers: { 'cf-connecting-ip': L.nextIp(), 'x-poke-slot': 'customer' },
  });
  if (r.status !== 201) throw new Error(`demo ${r.status} ${await r.text()}`);
  return (await r.json()).accessToken;
}

async function say(token, body) {
  const socket = L.nodeSocket(token);
  await new Promise((resolve, reject) => {
    socket.once('connect', resolve);
    socket.once('connect_error', reject);
  });
  const ack = await socket.timeout(10_000).emitWithAck('chat.send', { body });
  socket.disconnect();
  if (!ack.ok) throw new Error(`send refused ${ack.code}`);
  return ack.message;
}

async function main() {
  const browser = await L.chromium.launch();
  const results = {};

  const ctx = await L.newContext(browser, { viewport: { width: 640, height: 800 } });
  const page = await ctx.newPage();
  await L.startDemo(page);
  const { adminPage, accessToken: adminToken } = await L.openAdminView(ctx, page);
  await adminPage.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Support inbox' }).click();
  const launcher = page.getByRole('button', { name: /^Chat with us/ });
  const drawer = page.getByRole('dialog', { name: 'Support chat' });
  const thread = adminPage.getByRole('button', { name: /^Demo guest/ });
  const serverUnread = async () => (await L.apiGet(adminPage, adminToken, '/api/v1/admin/chat/threads')).body[0]?.unread;

  await launcher.click();
  await drawer.getByLabel('Your message').fill('UNREAD q1');
  await drawer.getByRole('button', { name: 'Send' }).click();
  await expect(drawer.locator('li[data-state]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(thread).toContainText('Unread', { timeout: 5_000 });
  const box = await thread.boundingBox();
  await adminPage.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await L.sleep(1500);
  results.inboxHover = { stillUnread: (await thread.innerText()).includes('Unread'), server: await serverUnread() };
  await adminPage.reload();
  results.inboxHover.afterReload = (await thread.innerText()).includes('Unread');
  await thread.click();
  await expect(adminPage.getByRole('list', { name: 'Messages' })).toContainText('UNREAD q1');
  results.inboxOpen = { cleared: !(await thread.innerText()).includes('Unread') };
  await adminPage.reload();
  await expect(thread).toBeVisible();
  results.inboxOpen.afterReload = (await thread.innerText()).includes('Unread');
  results.inboxOpen.server = await serverUnread();
  log(F, `inbox: hover keeps Unread ${JSON.stringify(results.inboxHover)}; open clears it ${JSON.stringify(results.inboxOpen)}`);

  await thread.click();
  await adminPage.getByLabel('Your message').fill('UNREAD r1');
  await adminPage.getByRole('button', { name: 'Send' }).click();
  await expect(launcher).toContainText('New reply', { timeout: 5_000 });
  await launcher.hover();
  await L.sleep(1500);
  results.drawerHover = { stillNew: (await launcher.innerText()).includes('New reply') };
  await page.reload();
  await expect(launcher).toBeVisible();
  await L.sleep(1000);
  results.drawerHover.afterReload = (await launcher.innerText()).includes('New reply');
  await launcher.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${L.CAPTURES}/15-unread-new-reply-launcher.png` });
  await launcher.click();
  await expect(drawer.getByRole('list', { name: 'Messages' })).toContainText('UNREAD r1');
  results.drawerOpen = { cleared: !(await launcher.innerText()).includes('New reply') };
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(launcher).toBeVisible();
  await L.sleep(1000);
  results.drawerOpen.afterReload = (await launcher.innerText()).includes('New reply');
  log(F, `drawer: hover keeps New reply ${JSON.stringify(results.drawerHover)}; open clears it ${JSON.stringify(results.drawerOpen)}`);

  await launcher.click();
  await adminPage.getByLabel('Your message').fill('UNREAD r2 read live');
  await adminPage.getByRole('button', { name: 'Send' }).click();
  await expect(drawer.getByRole('list', { name: 'Messages' })).toContainText('UNREAD r2 read live', { timeout: 5_000 });
  await drawer.getByLabel('Your message').fill('UNREAD q2 read live');
  await drawer.getByRole('button', { name: 'Send' }).click();
  await expect(adminPage.getByRole('list', { name: 'Messages' })).toContainText('UNREAD q2 read live', { timeout: 5_000 });
  await L.sleep(1500);
  await page.keyboard.press('Escape');
  await Promise.all([page.reload(), adminPage.reload()]);
  await expect(launcher).toBeVisible();
  await expect(thread).toBeVisible();
  await L.sleep(1000);
  results.readLive = { drawerNewReply: (await launcher.innerText()).includes('New reply'), inboxUnread: (await thread.innerText()).includes('Unread') };
  log(F, `read live in an open drawer and an open thread, then both reload: ${JSON.stringify(results.readLive)} (both false expected)`);

  await thread.click();
  await adminPage.getByLabel('Your message').fill('UNREAD r3 drawer closed');
  await adminPage.getByRole('button', { name: 'Send' }).click();
  await expect(launcher).toContainText('New reply', { timeout: 5_000 });
  const pid = Number(fs.readFileSync(PIDFILE, 'utf8'));
  process.kill(pid, 'SIGTERM');
  await L.sleep(3000);
  const newPid = startApi();
  await waitApi();
  await L.sleep(8000);
  await page.reload();
  await expect(launcher).toBeVisible();
  await L.sleep(1000);
  results.reconnectClosed = { newReplyAfterReconnectAndReload: (await launcher.innerText()).includes('New reply'), apiPids: [pid, newPid] };
  log(F, `reconnect with the drawer closed, then reload: New reply still shown ${results.reconnectClosed.newReplyAfterReconnectAndReload} (true expected)`);
  await adminPage.reload();

  const customers = [];
  for (let n = 0; n < 22; n += 1) {
    const token = await customerOverHttp();
    await say(token, `PAGE ${n}`);
    customers.push(token);
    await L.sleep(60);
  }
  log(F, 'paging: 22 more customers each sent one message');
  const ctxR = await L.newContext(browser, { viewport: { width: 1280, height: 900 } });
  const real = await ctxR.newPage();
  await real.goto('/admin/login');
  await real.getByLabel('Email').fill('admin@dev.poke');
  await real.getByLabel('Password').fill('poke-dev-password');
  await real.locator('main form button[type="submit"]').click();
  await real.waitForURL(/\/admin$/);
  await real.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Support inbox' }).click();
  const rows = real.locator('button[data-thread-id]');
  await expect(rows).toHaveCount(20);
  const more = real.getByRole('button', { name: 'Load more' });
  await expect(more).toBeVisible();
  const ids = async () => rows.evaluateAll((els) => els.map((el) => el.dataset.threadId));
  const first = await ids();
  const moved = await say(customers[15], 'PAGE 15 again');
  await expect.poll(async () => (await ids())[0]).toBe(moved.threadId);
  results.paging = { movedToTop: (await ids())[0] === moved.threadId, sizeAfterMove: (await ids()).length };
  const late = await say(customers[0], 'PAGE 0 again, between pages');
  await expect.poll(async () => (await ids())[0], { timeout: 5_000 }).toBe(late.threadId);
  results.paging.pageTwoThreadOnFirstPageBefore = first.includes(late.threadId);
  results.paging.unknownThreadFetchedToTop = (await ids())[0] === late.threadId;
  while (await more.isVisible()) {
    await more.click();
    await L.sleep(800);
  }
  const all = await ids();
  const db = L.psql('SELECT id FROM chat_threads WHERE last_message_at IS NOT NULL ORDER BY last_message_at DESC, id DESC').split('\n');
  results.paging.final = {
    rows: all.length,
    distinct: new Set(all).size,
    database: db.length,
    sameSet: db.every((id) => all.includes(id)) && all.every((id) => db.includes(id)),
    sameOrder: JSON.stringify(db) === JSON.stringify(all),
  };
  log(F, `paging: ${JSON.stringify(results.paging)}`);
  await real.screenshot({ path: `${L.CAPTURES}/16-inbox-paging-real-admin.png`, fullPage: true });

  fs.writeFileSync(`${L.LOGS}/s4-results.json`, JSON.stringify(results, null, 1));
  await browser.close();
}

main().catch((error) => {
  log(F, `FAILED ${error.stack}`);
  process.exit(1);
});
