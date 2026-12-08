import { readFileSync, writeFileSync, openSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { chromium, newContext, startDemoIn, adminTokenFor, cdpSockets, openOrder, log, placeOrder, http, sleep } from './browser-lib.mjs';

const pidFile = '/tmp/tmp.4Wio0y7Qbt/probes/api.pid';
const browser = await chromium.launch();
const context = await newContext(browser);
const page = await context.newPage();
const rec = await cdpSockets(page);
const a = await startDemoIn(page);
const id = (await placeOrder(a.token)).id;
const admin = await adminTokenFor(a.token, context.ip);
const gets = [];
page.on('request', (r) => { if (r.method() === 'GET' && new URL(r.url()).pathname === `/api/v1/orders/${id}`) gets.push(rec.now()); });
await openOrder(page, id);
await sleep(1500);

const oldPid = Number(readFileSync(pidFile, 'utf8'));
const down = rec.now();
process.kill(oldPid, 'SIGTERM');
log('killed API pid', oldPid, 'at', down, 'ms');
await sleep(30_000);
const during = { sockets: rec.rt().filter((s) => s.created > down).length, gets: gets.filter((t) => t > down).length };
log('API down 30 s: new /rt WebSocket attempts', during.sockets, '| order fetches', during.gets, '| page shows', await page.getByTestId('order').getAttribute('data-status').catch(() => 'no order'), '| alerts', await page.locator('[role="alert"]').allTextContents());

const out = openSync('/tmp/tmp.4Wio0y7Qbt/logs/24-api-restarted.log', 'a');
const child = spawn(process.execPath, ['--env-file-if-exists=../../.env', 'dist/main.js'], { cwd: '/tmp/tmp.4Wio0y7Qbt/clone/apps/api', env: { ...process.env, TRUSTED_PROXY_IPS: '127.0.0.1,::1' }, stdio: ['ignore', out, out], detached: true });
child.unref();
writeFileSync(pidFile, String(child.pid));
const up = rec.now();
log('restarted API as pid', child.pid, 'at', up, 'ms');
let joinedAt = null;
for (let i = 0; i < 300 && joinedAt === null; i += 1) {
  const j = rec.rt().filter((s) => s.created > down).flatMap((s) => s.received.filter((f) => f.d.startsWith('40/rt,')).map((f) => f.t));
  if (j.length) joinedAt = j[0];
  else await sleep(100);
}
await sleep(1500);
log('socket joined /rt again', joinedAt === null ? 'never' : `${joinedAt - up} ms after the restart`, '| order fetches after the join', gets.filter((t) => joinedAt !== null && t >= joinedAt).length, '| total /rt attempts since the kill', rec.rt().filter((s) => s.created > down).length);
const t = Date.now();
const moved = await http('POST', `/api/v1/admin/orders/${id}/transition`, { token: admin, body: { to: 'PREPARING' } });
await page.getByTestId('order').locator('[data-field="status"]').filter({ hasText: 'Preparing' }).waitFor({ timeout: 5000 }).catch(() => undefined);
log('after the restart: transition', moved.status, '| page shows', await page.getByTestId('order').getAttribute('data-status'), 'after', Date.now() - t, 'ms');
await browser.close();
process.exit(0);
