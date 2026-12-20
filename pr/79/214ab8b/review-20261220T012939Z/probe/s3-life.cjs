const fs = require('node:fs');
const { spawn } = require('node:child_process');
const L = require('./lib.cjs');
const { expect, log } = L;
const F = 's3-life.txt';
const PIDFILE = '<scratch>/api.pid';

const COUNTER = `
  window.__max = {};
  window.__states = {};
  const scan = () => {
    const list = document.querySelector('ol[aria-label="Messages"]');
    if (!list) return;
    for (const marker of window.__markers || []) {
      const items = [...list.querySelectorAll(':scope > li')].filter((li) => li.innerText.includes(marker));
      window.__max[marker] = Math.max(window.__max[marker] || 0, items.length);
      for (const li of items) {
        const state = li.dataset.state || 'sent';
        window.__states[marker] = window.__states[marker] || [];
        if (window.__states[marker].at(-1) !== state + ':' + items.length)
          window.__states[marker].push(state + ':' + items.length);
      }
    }
  };
  new MutationObserver(scan).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
`;

function dbCount(body) {
  return Number(L.psql(`SELECT count(*) FROM chat_messages WHERE body = '${body.replace(/'/g, "''")}'`));
}

async function waitDbReady() {
  for (let i = 0; i < 60; i += 1) {
    try {
      if (L.psql('SELECT 1') === '1') return;
    } catch {}
    await L.sleep(1000);
  }
  throw new Error('database not ready');
}

function startApi() {
  const child = spawn(process.execPath, ['--env-file-if-exists=../../.env', 'dist/main.js'], {
    cwd: `${L.CLONE}/apps/api`,
    env: { ...process.env, TRUSTED_PROXY_IPS: '127.0.0.1,::1' },
    detached: true,
    stdio: ['ignore', fs.openSync('<scratch>/logs/api-restarted.log', 'a'), fs.openSync('<scratch>/logs/api-restarted.log', 'a')],
  });
  child.unref();
  fs.writeFileSync(PIDFILE, String(child.pid));
  return child.pid;
}

async function waitApi() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const r = await fetch(`${L.API}/api/v1/readyz`);
      if (r.ok) return;
    } catch {}
    await L.sleep(500);
  }
  throw new Error('API not ready');
}

const STEPS = (process.env.STEPS || 'abcdefg').split('');
const want = (k) => STEPS.includes(k);

async function main() {
  const browser = await L.chromium.launch();
  const results = {};
  const ctx = await L.newContext(browser, { viewport: { width: 640, height: 800 } });
  await ctx.addInitScript(COUNTER);
  const page = await ctx.newPage();
  await L.startDemo(page);
  const { adminPage } = await L.openAdminView(ctx, page);
  await adminPage.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Support inbox' }).click();
  await page.getByRole('button', { name: 'Chat with us' }).click();
  const drawer = page.getByRole('dialog', { name: 'Support chat' });
  const field = drawer.getByLabel('Your message');
  const send = async (text) => {
    await field.fill(text);
    await drawer.getByRole('button', { name: 'Send' }).click();
  };
  const watch = (markers) => page.evaluate((m) => { window.__markers = [...(window.__markers || []), ...m]; }, markers);

  if (want('a')) {
  // a) pending until the ack, and how many copies are ever shown
  await watch(['LIFE-held']);
  L.compose('pause', 'db');
  await send('LIFE-held');
  await expect(drawer.locator('li[data-state="pending"]')).toContainText('Sending…');
  await L.sleep(1500);
  await page.screenshot({ path: `${L.CAPTURES}/06-life-pending.png` });
  L.compose('unpause', 'db');
  await expect(drawer.locator('li[data-state]')).toHaveCount(0, { timeout: 10_000 });
  results.held = await page.evaluate(() => ({ max: window.__max['LIFE-held'], states: window.__states['LIFE-held'] }));
  log(F, `a) held ack: states ${JSON.stringify(results.held.states)}, most copies at once ${results.held.max}`);
  const quick = ['LIFE-q1', 'LIFE-q2', 'LIFE-q3', 'LIFE-q4'];
  await watch(quick);
  for (const text of quick) {
    await send(text);
    await expect(drawer.locator('li[data-state]')).toHaveCount(0, { timeout: 10_000 });
    await L.sleep(600);
  }
  results.quick = await page.evaluate((m) => m.map((k) => ({ k, max: window.__max[k], states: window.__states[k] })), quick);
  log(F, `a) four normal sends: ${JSON.stringify(results.quick)}`);

  }
  if (want('b')) {
  // b) the 6th in 10 s
  await L.sleep(11_000);
  for (let n = 1; n <= 6; n += 1) await send(`LIFE-rate ${n}`);
  await expect(drawer.getByRole('alert').filter({ hasText: 'too many messages' })).toBeVisible({ timeout: 10_000 });
  results.rate = {
    failedItems: await drawer.locator('li[data-state="failed"]').allInnerTexts(),
    stored: [1, 2, 3, 4, 5, 6].map((n) => dbCount(`LIFE-rate ${n}`)),
    tryAgain: await drawer.getByRole('button', { name: 'Try again' }).count(),
  };
  log(F, `b) 6 in 10 s: refused ${JSON.stringify(results.rate.failedItems)}; stored per message ${JSON.stringify(results.rate.stored)}`);
  await page.screenshot({ path: `${L.CAPTURES}/07-life-rate-limited.png` });
  await L.sleep(11_000);
  await drawer.getByRole('button', { name: 'Try again' }).click();
  await expect(drawer.locator('li[data-state]')).toHaveCount(0, { timeout: 10_000 });
  results.rate.afterRetryStored = dbCount('LIFE-rate 6');
  log(F, `b) Try again after the window: LIFE-rate 6 stored ${results.rate.afterRetryStored} time(s)`);

  }
  if (want('c')) {
  // c) validation
  await page.evaluate(() => document.querySelector('dialog textarea')?.removeAttribute('maxlength'));
  const long = 'v'.repeat(2001);
  await send(long);
  await expect(drawer.getByRole('alert').filter({ hasText: '1 to 2,000 characters' })).toBeVisible({ timeout: 10_000 });
  results.validation = { long: (await drawer.locator('li[data-state="failed"]').innerText()).includes(long), stored: dbCount(long) };
  await page.screenshot({ path: `${L.CAPTURES}/08-life-validation.png` });
  await page.reload();
  await page.getByRole('button', { name: 'Chat with us' }).click();
  await field.fill('   ');
  await drawer.getByRole('button', { name: 'Send' }).click();
  await L.sleep(1000);
  results.validation.blank = { outgoing: await drawer.locator('li[data-state]').count(), fieldAfter: await field.inputValue() };
  log(F, `c) 2,001 characters: refused with reason, text kept ${results.validation.long}, stored ${results.validation.stored}; blank: outgoing ${results.validation.blank.outgoing}, field after ${JSON.stringify(results.validation.blank.fieldAfter)}`);

  }
  if (want('d')) {
  // d) INTERNAL with the database stopped
  L.compose('stop', 'db');
  await send('LIFE-internal');
  await expect(drawer.getByRole('alert').filter({ hasText: 'could not be saved' })).toBeVisible({ timeout: 15_000 });
  results.internal = { kept: (await drawer.locator('li[data-state="failed"]').innerText()).includes('LIFE-internal') };
  await page.screenshot({ path: `${L.CAPTURES}/09-life-internal.png` });
  L.compose('start', 'db');
  await waitDbReady();
  await L.sleep(2000);
  await drawer.getByRole('button', { name: 'Try again' }).click();
  await expect(drawer.locator('li[data-state]')).toHaveCount(0, { timeout: 15_000 });
  results.internal.storedAfterRetry = dbCount('LIFE-internal');
  log(F, `d) database stopped: INTERNAL shown, text kept ${results.internal.kept}; after start and Try again stored ${results.internal.storedAfterRetry}`);

  }
  if (want('e')) {
  // e) no ack in 10 s, then Try again before it lands
  await L.sleep(11_000);
  L.compose('pause', 'db');
  const slowAt = Date.now();
  await send('LIFE-slow');
  await expect(drawer.getByRole('alert').filter({ hasText: 'no answer within 10 seconds' })).toBeVisible({ timeout: 20_000 });
  results.noAck = { shownAfterMs: Date.now() - slowAt };
  await page.screenshot({ path: `${L.CAPTURES}/10-life-no-ack.png` });
  await drawer.getByRole('button', { name: 'Try again' }).click();
  await L.sleep(1000);
  L.compose('unpause', 'db');
  await L.sleep(6000);
  results.noAck.stored = dbCount('LIFE-slow');
  results.noAck.shown = await drawer.locator('ol[aria-label="Messages"] > li').filter({ hasText: 'LIFE-slow' }).count();
  results.noAck.failedLeft = await drawer.locator('li[data-state="failed"]').count();
  log(F, `e) no ack: "Not sent" after ${results.noAck.shownAfterMs} ms; Try again before it landed -> stored ${results.noAck.stored} time(s), shown ${results.noAck.shown} time(s), failed marks left ${results.noAck.failedLeft}`);
  await page.screenshot({ path: `${L.CAPTURES}/11-life-no-ack-resent.png` });

  }
  if (want('e')) {
  // e2) no ack, no retry: the mark goes when it lands
  await L.sleep(11_000);
  L.compose('pause', 'db');
  await send('LIFE-slow-2');
  await expect(drawer.getByRole('alert').filter({ hasText: 'no answer within 10 seconds' })).toBeVisible({ timeout: 20_000 });
  L.compose('unpause', 'db');
  await L.sleep(4000);
  results.noAck2 = { stored: dbCount('LIFE-slow-2'), failedLeft: await drawer.locator('li[data-state="failed"]').count(), shown: await drawer.locator('ol[aria-label="Messages"] > li').filter({ hasText: 'LIFE-slow-2' }).count() };
  log(F, `e2) no ack, then it lands: stored ${results.noAck2.stored}, shown ${results.noAck2.shown}, failed marks left ${results.noAck2.failedLeft}`);

  }
  if (want('f')) {
  // f) a chat.message that lands while the history loads
  await send('LIFE-f-start');
  await expect(drawer.locator('li[data-state]')).toHaveCount(0, { timeout: 10_000 });
  const tab = await ctx.newPage();
  const frames = L.recordFrames(tab, 'tab');
  await tab.goto('/');
  await expect(tab.getByRole('button', { name: 'Chat with us' })).toBeVisible();
  let released = 0;
  let held = 0;
  await adminPage.getByRole('button', { name: /^Demo guest/ }).click();
  await tab.route(/\/api\/v1\/chat\/thread\/messages/, async (route) => {
    held += 1;
    log(F, `f) holding ${route.request().url().replace(/localhost:\d+/, 'localhost:<port>')}`);
    await L.sleep(5000);
    released = Date.now();
    await route.continue();
  });
  await tab.getByRole('button', { name: 'Chat with us' }).click();
  await expect.poll(() => held).toBe(1);
  await adminPage.getByLabel('Your message').fill('LIFE-during-load');
  await adminPage.getByRole('button', { name: 'Send' }).click();
  await expect(tab.getByRole('list', { name: 'Messages' })).toContainText('LIFE-during-load', { timeout: 10_000 });
  const shownWhileHeld = await tab.locator('ol[aria-label="Messages"] > li').filter({ hasText: 'LIFE-during-load' }).count();
  await expect.poll(() => released, { timeout: 15_000 }).toBeGreaterThan(0);
  await L.sleep(2500);
  const frameAt = frames.find((f) => f.payload.includes('LIFE-during-load'))?.at ?? 0;
  results.duringLoad = {
    frameBeforeHistory: frameAt > 0 && frameAt < released, held, shownWhileHeld,
    shown: await tab.locator('ol[aria-label="Messages"] > li').filter({ hasText: 'LIFE-during-load' }).count(),
  };
  log(F, `f) chat.message during the history load: ${JSON.stringify(results.duringLoad)} (shown = copies after the held history arrived)`);
  await tab.unrouteAll();
  await tab.close();

  }
  if (want('g')) {
  // g) the API stopped and started
  const pid = Number(fs.readFileSync(PIDFILE, 'utf8'));
  const stoppedAt = Date.now();
  process.kill(pid, 'SIGTERM');
  log(F, `g) API pid ${pid} stopped`);
  const stale = 'This chat may be out of date';
  await expect(drawer.getByText(stale)).toBeVisible({ timeout: 15_000 });
  const drawerStaleMs = Date.now() - stoppedAt;
  await expect(adminPage.getByText(stale)).toBeVisible({ timeout: 15_000 });
  results.drop = { drawerStaleMs, inboxStaleMs: Date.now() - stoppedAt };
  await page.screenshot({ path: `${L.CAPTURES}/12-life-drop-drawer-stale.png` });
  await adminPage.screenshot({ path: `${L.CAPTURES}/13-life-drop-inbox-stale.png` });
  const threadId = L.psql(`SELECT t.id FROM chat_threads t JOIN chat_messages m ON m.thread_id = t.id WHERE m.body = 'LIFE-f-start' ORDER BY m.created_at DESC LIMIT 1`);
  const adminId = L.psql(`SELECT u.id FROM users u JOIN chat_threads t ON t.sandbox_id = u.sandbox_id WHERE t.id = '${threadId}' AND u.role = 'ADMIN' LIMIT 1`);
  L.psql(`WITH m AS (INSERT INTO chat_messages (id, thread_id, sender_id, body, created_at) VALUES (gen_random_uuid(), '${threadId}', '${adminId}', 'LIFE-while-away', now()) RETURNING created_at) UPDATE chat_threads SET last_message_at = (SELECT created_at FROM m), staff_read_at = (SELECT created_at FROM m), updated_at = now() WHERE id = '${threadId}'`);
  log(F, 'g) a staff message stored in the database while the API was down');
  const newPid = startApi();
  await waitApi();
  const backAt = Date.now();
  log(F, `g) API started again, pid ${newPid}`);
  await expect(drawer.getByText(stale)).toBeHidden({ timeout: 20_000 });
  await expect(drawer.getByRole('list', { name: 'Messages' })).toContainText('LIFE-while-away', { timeout: 5_000 });
  results.drop.drawerCaughtUpMs = Date.now() - backAt;
  await expect(adminPage.getByText(stale)).toBeHidden({ timeout: 20_000 });
  await expect(adminPage.getByRole('list', { name: 'Messages' })).toContainText('LIFE-while-away', { timeout: 5_000 });
  results.drop.inboxCaughtUpMs = Date.now() - backAt;
  log(F, `g) stale shown in drawer after ${results.drop.drawerStaleMs} ms, inbox after ${results.drop.inboxStaleMs} ms; caught up: drawer ${results.drop.drawerCaughtUpMs} ms, inbox ${results.drop.inboxCaughtUpMs} ms after ready`);
  await page.screenshot({ path: `${L.CAPTURES}/14-life-caught-up.png` });

  }
  fs.writeFileSync(`${L.LOGS}/s3-results-${STEPS.join("")}.json`, JSON.stringify(results, null, 1));
  await browser.close();
}

main().catch((error) => {
  log(F, `FAILED ${error.stack}`);
  try { L.compose('unpause', 'db'); } catch {}
  process.exit(1);
});
