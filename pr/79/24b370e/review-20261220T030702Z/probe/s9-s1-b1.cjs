const fs = require('node:fs');
const L = require('./lib.cjs');
const { expect, log } = L;
const F = 's9-s1-b1.txt';

const WATCH = `
  window.__copies = {};
  const count = (marker) => {
    const lists = document.querySelectorAll('ol[aria-label="Messages"]');
    let n = 0;
    for (const list of lists) n += [...list.querySelectorAll(':scope > li')].filter((li) => li.textContent.includes(marker)).length;
    return n;
  };
  const note = (via) => {
    for (const marker of window.__markers || []) {
      const rec = (window.__copies[marker] ||= { maxDom: 0, maxFrame: 0, frames: 0 });
      const n = count(marker);
      if (via === 'frame') { rec.frames += n > 0 ? 1 : 0; rec.maxFrame = Math.max(rec.maxFrame, n); }
      else rec.maxDom = Math.max(rec.maxDom, n);
    }
  };
  const tick = () => { note('frame'); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  new MutationObserver(() => note('dom')).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
`;

function routed(ctx, name) {
  const rule = { dropAck: new Set(), dropEcho: new Set(), delayAck: new Map(), delayEcho: new Map(), closeAfterEcho: new Set() };
  const pairs = [];
  return ctx
    .routeWebSocket(/\/api\/v1\/socket\.io\//, (ws) => {
      const server = ws.connectToServer();
      pairs.push({ ws, server });
      ws.onMessage((m) => server.send(m));
      server.onMessage((m) => {
        const text = String(m);
        const isAck = text.startsWith('43/rt,');
        const isEcho = text.startsWith('42/rt,["chat.message"');
        const hit = (set) => [...set].find((k) => text.includes(k));
        if (isAck && hit(rule.dropAck)) return log(F, `${name}: dropped the ack of ${hit(rule.dropAck)}`);
        if (isEcho && hit(rule.dropEcho)) return log(F, `${name}: dropped the echo of ${hit(rule.dropEcho)}`);
        const delayed = (map) => [...map.keys()].find((k) => text.includes(k));
        if (isAck && delayed(rule.delayAck)) {
          const k = delayed(rule.delayAck);
          setTimeout(() => ws.send(m), rule.delayAck.get(k));
          return log(F, `${name}: held the ack of ${k} ${rule.delayAck.get(k)} ms`);
        }
        if (isEcho && delayed(rule.delayEcho)) {
          const k = delayed(rule.delayEcho);
          setTimeout(() => ws.send(m), rule.delayEcho.get(k));
          return log(F, `${name}: held the echo of ${k} ${rule.delayEcho.get(k)} ms`);
        }
        ws.send(m);
        if (isEcho && hit(rule.closeAfterEcho)) {
          const k = hit(rule.closeAfterEcho);
          rule.closeAfterEcho.delete(k);
          log(F, `${name}: closed the link right after the echo of ${k}`);
          ws.close();
          server.close();
        }
      });
    })
    .then(() => ({ rule, closeAll: () => { for (const p of pairs.splice(0)) { p.ws.close(); p.server.close(); } } }));
}

const dbCount = (body) => Number(L.psql(`SELECT count(*) FROM chat_messages WHERE body = '${body}'`));
const dbThreads = (body) => L.psql(`SELECT thread_id FROM chat_messages WHERE body = '${body}'`).split('\n').filter(Boolean);

async function main() {
  const browser = await L.chromium.launch();
  const results = {};

  // Customer A, routed
  const ctx = await L.newContext(browser, { viewport: { width: 640, height: 800 } });
  await ctx.addInitScript(WATCH);
  const net = await routed(ctx, 'customer');
  const page = await ctx.newPage();
  await L.startDemo(page);
  await page.getByRole('button', { name: /^Chat with us/ }).click();
  const drawer = page.getByRole('dialog', { name: 'Support chat' });
  const send = async (text) => {
    await drawer.getByLabel('Your message').fill(text);
    await drawer.getByRole('button', { name: 'Send' }).click();
  };
  const watch = (m) => page.evaluate((x) => { window.__markers = [...(window.__markers || []), ...x]; }, m);
  const copies = (k) => page.evaluate((x) => window.__copies[x] || null, k);
  const shown = (text) => drawer.locator('ol[aria-label="Messages"] > li').filter({ hasText: text });
  const marked = drawer.locator('li[data-state="failed"]');

  const ten = Array.from({ length: 10 }, (_, n) => `ONE-${n}`);
  await watch(ten);
  for (const k of ten) {
    await send(k);
    await expect(drawer.locator('li[data-state]')).toHaveCount(0, { timeout: 10_000 });
    await L.sleep(2200);
  }
  results.tenSends = await page.evaluate((m) => m.map((k) => ({ k, ...window.__copies[k] })), ten);
  log(F, `customer, 10 sends (natural order: echo then ack): ${JSON.stringify(results.tenSends)}`);

  await L.sleep(3000);
  await watch(['ACK-FIRST']);
  net.rule.delayEcho.set('ACK-FIRST', 1500);
  await send('ACK-FIRST');
  await L.sleep(3000);
  results.ackThenEcho = { copies: await copies('ACK-FIRST'), shown: await shown('ACK-FIRST').count(), stored: dbCount('ACK-FIRST'), marks: await marked.count() };
  log(F, `ack then echo (echo held 1.5 s): ${JSON.stringify(results.ackThenEcho)}`);

  await watch(['ECHO-ONLY']);
  net.rule.dropAck.add('ECHO-ONLY');
  await send('ECHO-ONLY');
  await L.sleep(12_000);
  results.echoOnly = { copies: await copies('ECHO-ONLY'), shown: await shown('ECHO-ONLY').count(), stored: dbCount('ECHO-ONLY'), marks: await marked.count() };
  log(F, `echo only (ack dropped), 12 s later: ${JSON.stringify(results.echoOnly)}`);

  await watch(['NEITHER']);
  net.rule.dropAck.add('NEITHER');
  net.rule.dropEcho.add('NEITHER');
  const at = Date.now();
  await send('NEITHER');
  await expect(marked).toHaveCount(1, { timeout: 15_000 });
  const tryAgain = marked.getByRole('button', { name: 'Try again' });
  results.neither = {
    markAfterMs: Date.now() - at,
    alert: await marked.getByRole('alert').innerText(),
    tryAgainDescription: await tryAgain.evaluate((b) => document.getElementById(b.getAttribute('aria-describedby') || '')?.textContent ?? null),
    stored: dbCount('NEITHER'),
  };
  await page.screenshot({ path: `${L.CAPTURES}/01-s1-not-confirmed.png` });
  log(F, `neither (ack and echo dropped): ${JSON.stringify(results.neither)}`);
  net.closeAll();
  await expect(marked).toHaveCount(0, { timeout: 20_000 });
  await L.sleep(1000);
  results.neither.afterReconnect = { marks: await marked.count(), shown: await shown('NEITHER').count(), stored: dbCount('NEITHER'), copies: await copies('NEITHER') };
  log(F, `neither, then the link dropped and back: ${JSON.stringify(results.neither.afterReconnect)}`);

  await L.sleep(11_000);
  await watch(['BETWEEN']);
  net.rule.dropAck.add('BETWEEN');
  net.rule.closeAfterEcho.add('BETWEEN');
  await send('BETWEEN');
  await L.sleep(13_000);
  results.between = { marks: await marked.count(), shown: await shown('BETWEEN').count(), stored: dbCount('BETWEEN'), copies: await copies('BETWEEN') };
  log(F, `link closed between the echo and the ack, 13 s later: ${JSON.stringify(results.between)}`);
  await page.screenshot({ path: `${L.CAPTURES}/02-s1-after-cases.png` });

  // B1 with the real admin: two threads, a draft, a pending send switched away from
  const ctxB = await L.newContext(browser, { viewport: { width: 640, height: 800 } });
  const pageB = await ctxB.newPage();
  await L.startDemo(pageB);
  await pageB.getByRole('button', { name: /^Chat with us/ }).click();
  const drawerB = pageB.getByRole('dialog', { name: 'Support chat' });
  await drawerB.getByLabel('Your message').fill('Question from customer B');
  await drawerB.getByRole('button', { name: 'Send' }).click();
  await expect(drawerB.locator('li[data-state]')).toHaveCount(0);
  const threadA = L.psql(`SELECT thread_id FROM chat_messages WHERE body = 'ONE-0'`);
  const threadB = L.psql(`SELECT thread_id FROM chat_messages WHERE body = 'Question from customer B'`);

  const office = await L.newContext(browser, { viewport: { width: 1280, height: 900 } });
  await office.addInitScript(WATCH);
  const adminNet = await routed(office, 'admin');
  const admin = await office.newPage();
  await admin.goto('/admin/login');
  await admin.getByLabel('Email').fill('admin@dev.poke');
  await admin.getByLabel('Password').fill('poke-dev-password');
  await admin.locator('main form button[type="submit"]').click();
  await admin.waitForURL(/\/admin$/);
  await admin.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Support inbox' }).click();
  const rowA = admin.locator(`button[data-thread-id="${threadA}"]`);
  const rowB = admin.locator(`button[data-thread-id="${threadB}"]`);
  const field = admin.getByLabel('Your message');
  await rowA.click();
  await field.fill('DRAFT for customer A only');
  await rowB.click();
  await expect(rowB).toHaveAttribute('aria-current', 'true');
  results.b1 = { fieldAfterSwitch: await field.inputValue() };
  await admin.screenshot({ path: `${L.CAPTURES}/03-b1-field-empty-after-switch.png` });
  await field.fill('Reply meant for customer B');
  await admin.getByRole('button', { name: 'Send' }).click();
  await expect(admin.locator('li[data-state]')).toHaveCount(0, { timeout: 10_000 });
  results.b1.replyThreads = dbThreads('Reply meant for customer B').map((t) => (t === threadB ? 'B' : t === threadA ? 'A' : 'other'));
  results.b1.draftStored = dbCount('DRAFT for customer A only');
  await rowA.click();
  results.b1.fieldBackOnA = await field.inputValue();
  log(F, `B1 draft: ${JSON.stringify(results.b1)}`);

  await rowB.click();
  await admin.evaluate(() => { window.__markers = ['PENDING-SWITCH']; });
  adminNet.rule.delayAck.set('PENDING-SWITCH', 4000);
  adminNet.rule.delayEcho.set('PENDING-SWITCH', 3500);
  await field.fill('PENDING-SWITCH');
  await admin.getByRole('button', { name: 'Send' }).click();
  await expect(admin.locator('li[data-state="pending"]')).toHaveCount(1);
  await rowA.click();
  await expect(rowA).toHaveAttribute('aria-current', 'true');
  results.pendingSwitch = { onAWhilePending: await admin.locator('ol[aria-label="Messages"] > li').filter({ hasText: 'PENDING-SWITCH' }).count(), fieldOnA: await field.inputValue() };
  await L.sleep(5000);
  results.pendingSwitch.onAAfter = await admin.locator('ol[aria-label="Messages"] > li').filter({ hasText: 'PENDING-SWITCH' }).count();
  results.pendingSwitch.threads = dbThreads('PENDING-SWITCH').map((t) => (t === threadB ? 'B' : t === threadA ? 'A' : 'other'));
  await rowB.click();
  await L.sleep(1000);
  results.pendingSwitch.onBAfter = await admin.locator('ol[aria-label="Messages"] > li').filter({ hasText: 'PENDING-SWITCH' }).count();
  results.pendingSwitch.customerB = await drawerB.locator('ol[aria-label="Messages"] > li').filter({ hasText: 'PENDING-SWITCH' }).count();
  results.pendingSwitch.customerA = await shown('PENDING-SWITCH').count();
  log(F, `B1 pending send, thread switched (ack held 4 s, echo 3.5 s): ${JSON.stringify(results.pendingSwitch)}`);

  const five = Array.from({ length: 5 }, (_, n) => `ADMIN-ONE-${n}`);
  await admin.evaluate((m) => { window.__markers = m; }, five);
  for (const k of five) {
    await field.fill(k);
    await admin.getByRole('button', { name: 'Send' }).click();
    await expect(admin.locator('li[data-state]')).toHaveCount(0, { timeout: 10_000 });
    await L.sleep(2200);
  }
  results.adminSends = await admin.evaluate((m) => m.map((k) => ({ k, ...window.__copies[k] })), five);
  log(F, `real admin, 5 sends: ${JSON.stringify(results.adminSends)}`);

  fs.writeFileSync(`${L.LOGS}/s9-results.json`, JSON.stringify(results, null, 1));
  await browser.close();
}

main().catch((error) => {
  log(F, `FAILED ${error.stack}`);
  process.exit(1);
});
