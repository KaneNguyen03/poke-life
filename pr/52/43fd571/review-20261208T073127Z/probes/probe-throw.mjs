import { adminOf, claimsOf, psql, connect, handshake, http, log, placeOrder, record, sleep, startDemo } from './lib.mjs';

const pid = Number(process.argv[2]);
const alive = () => { try { process.kill(pid, 0); return true; } catch { return false; } };
const ip = '198.51.100.244';
const demo = await startDemo(ip);
const admin = await adminOf(demo, ip);
const watcher = connect(admin.token);
log('admin socket:', await handshake(watcher));
const seen = record(watcher);
let firstOrder;
const t0 = Date.now();
try {
  firstOrder = await placeOrder(demo.token);
  log('POST /orders answered', firstOrder.status, 'after', Date.now() - t0, 'ms (its publish is the one that throws)');
} catch (e) {
  log('POST /orders failed at the HTTP level after', Date.now() - t0, 'ms:', e.message, e.cause?.code ?? '');
}
await sleep(1500);
log('API process alive 1.5 s after the throwing publish:', alive());
log('orders of this visitor committed in the database:', psql(`SELECT count(*) FROM orders WHERE user_id = '${claimsOf(demo.token).sub}'`));
if (alive() && firstOrder) {
  for (const to of ['PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED']) {
    const r = await http('POST', `/api/v1/admin/orders/${firstOrder.id}/transition`, { token: admin.token, body: { to } });
    await sleep(500);
    log(`transition to ${to}:`, r.status, '| events seen so far', seen.map((e) => e.payload?.status));
  }
}
log('socket still connected:', watcher.connected, '| API alive:', alive());
process.exit(0);
