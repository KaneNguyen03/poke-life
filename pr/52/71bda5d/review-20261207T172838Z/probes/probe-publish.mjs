import { readFileSync } from 'node:fs';
import { adminOf, claimsOf, connect, handshake, http, log, login, placeOrder, psql, record, sleep, startDemo } from './lib.mjs';

const devPassword = readFileSync('/tmp/tmp.C5lCrMve4m/clone/.env', 'utf8').match(/^DEV_ACCOUNT_PASSWORD=(.*)$/m)[1].trim();
const ip = `198.51.100.${Math.floor(Math.random() * 200) + 20}`;
const demo = await startDemo(ip);
const admin = await adminOf(demo, ip);
const real = (await login('admin', 'admin@dev.poke', devPassword, '198.51.100.252')).token;
const watcher = connect(real);
log('real admin socket:', await handshake(watcher));
const seen = record(watcher);
const count = (id) => seen.filter((e) => e.payload?.id === id);
const rows = [];
const check = async (name, id, before, expectN) => {
  await sleep(700);
  const got = count(id).length - before;
  rows.push([name, got, expectN, got === expectN ? 'ok' : 'MISMATCH']);
};

const p1 = await placeOrder(demo.token, 'CASH_ON_DELIVERY');
await check('new cash order (from null to PLACED)', p1.id, 0, 1);
const replay = await http('POST', '/api/v1/orders', { token: demo.token, body: p1.body, headers: { 'idempotency-key': p1.key } });
rows.push(['  replay status', replay.status]);
await check('idempotent replay of the same POST /orders', p1.id, 1, 0);
const reuse = await http('POST', '/api/v1/orders', { token: demo.token, body: { ...p1.body, note: 'other' }, headers: { 'idempotency-key': p1.key } });
rows.push(['  same key, other body status', reuse.status]);
await check('same key with another body', p1.id, 1, 0);
const c1 = await http('POST', `/api/v1/orders/${p1.id}/cancel`, { token: demo.token });
rows.push(['  customer cancel status', c1.status]);
await check('customer cancel', p1.id, 1, 1);
const c2 = await http('POST', `/api/v1/orders/${p1.id}/cancel`, { token: demo.token });
rows.push(['  second cancel status', c2.status, c2.body.code]);
await check('refused second cancel', p1.id, 2, 0);

const p2 = await placeOrder(demo.token, 'CASH_ON_DELIVERY');
await check('new order 2', p2.id, 0, 1);
const t1 = await http('POST', `/api/v1/admin/orders/${p2.id}/transition`, { token: admin.token, body: { to: 'PREPARING' } });
rows.push(['  admin transition status', t1.status]);
await check('admin transition PLACED to PREPARING', p2.id, 1, 1);
const bad = await http('POST', `/api/v1/admin/orders/${p2.id}/transition`, { token: admin.token, body: { to: 'DELIVERED' } });
rows.push(['  illegal admin transition status', bad.status, bad.body.code]);
await check('refused admin transition PREPARING to DELIVERED', p2.id, 2, 0);
const noReason = await http('POST', `/api/v1/admin/orders/${p2.id}/transition`, { token: admin.token, body: { to: 'OUT_FOR_DELIVERY' } });
const noReason2 = await http('POST', `/api/v1/admin/orders/${p2.id}/transition`, { token: admin.token, body: { to: 'CANCELLED' } });
rows.push(['  OUT_FOR_DELIVERY then cancel without reason', noReason.status, noReason2.status, noReason2.body.code]);
await check('out for delivery (1) and cancel without reason (0)', p2.id, 2, 1);

const p3 = await placeOrder(demo.token, 'SIMULATED_CARD');
await check('new card order (AWAITING_PAYMENT)', p3.id, 0, 1);
const pay = await http('POST', `/api/v1/payments/${p3.id}/simulate`, { token: demo.token, body: { outcome: 'succeed' } });
rows.push(['  simulated pay status', pay.status]);
await check('simulated payment succeed', p3.id, 1, 1);
const pay2 = await http('POST', `/api/v1/payments/${p3.id}/simulate`, { token: demo.token, body: { outcome: 'succeed' } });
rows.push(['  second simulate status', pay2.status, pay2.body.code]);
await check('refused second simulate', p3.id, 2, 0);
const p4 = await placeOrder(demo.token, 'SIMULATED_CARD');
const decline = await http('POST', `/api/v1/payments/${p4.id}/simulate`, { token: demo.token, body: { outcome: 'decline' } });
rows.push(['  simulated decline status', decline.status]);
await check('new card order + simulated decline', p4.id, 0, 2);

const p5 = await placeOrder(demo.token, 'SIMULATED_CARD');
await check('new card order for the expiry job', p5.id, 0, 1);
psql(`UPDATE orders SET created_at = now() - interval '16 minutes' WHERE id = '${p5.id}'`);
const t0 = Date.now();
while (count(p5.id).length < 2 && Date.now() - t0 < 75_000) await sleep(1000);
rows.push(['  expiry job event after (s)', Math.round((Date.now() - t0) / 1000), psql(`SELECT status FROM orders WHERE id = '${p5.id}'`)]);
await check('payment expiry job', p5.id, 1, 1);

const ats = psql(`SELECT order_id, to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), "to" FROM order_events WHERE order_id IN ('${[p1, p2, p3, p4, p5].map((p) => p.id).join("','")}') ORDER BY created_at`).split('\n');
const sent = seen.map((e) => `${e.payload.id}|${e.payload.at}|${e.payload.status}`);
const mine = new Set([p1, p2, p3, p4, p5].map((p) => p.id));
rows.push(['every stored OrderEvent was published once with its at and to', ats.every((r) => sent.filter((s) => s === r).length === 1), `${ats.length} events stored, ${sent.filter((s) => mine.has(s.split('|')[0])).length} published`]);
rows.push(['payload keys of every event', [...new Set(seen.map((e) => Object.keys(e.payload).sort().join(',')))].join(' / ')]);
for (const r of rows) log(r.map(String).join(' | '));
watcher.disconnect();
process.exit(0);
