import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { adminOf, claimsOf, connect, handshake, http, log, login, placeOrder, psql, record, sleep, startDemo } from './lib.mjs';

const devPassword = readFileSync('/tmp/tmp.C5lCrMve4m/clone/.env', 'utf8').match(/^DEV_ACCOUNT_PASSWORD=(.*)$/m)[1].trim();
const SEED = '00000000-5eed-4000-8000-000000000001';
const run = Math.floor(Math.random() * 200) + 20;

const demoA = await startDemo(`198.51.100.${run}`);
const demoB = await startDemo(`198.51.100.${run + 1}`);
const demo2 = await startDemo(`198.51.100.${run + 2}`);
const sbx1 = claimsOf(demoA.token).sbx;
const userB = claimsOf(demoB.token).sub;
psql(`UPDATE users SET sandbox_id = '${sbx1}' WHERE id = '${userB}'`);
const refreshedB = await http('POST', '/api/v1/auth/refresh', { cookie: demoB.cookie, headers: { 'x-poke-slot': 'customer', 'cf-connecting-ip': `198.51.100.${run + 1}` } });
if (refreshedB.status !== 200) throw new Error(`B refresh ${refreshedB.status}`);
const tokenB = refreshedB.body.accessToken;
log('customer B moved into sandbox 1:', claimsOf(tokenB).sbx === sbx1);

const tokens = {
  customerA: demoA.token,
  customerB: tokenB,
  realAdmin: (await login('admin', 'admin@dev.poke', devPassword, '198.51.100.250')).token,
  sandbox1Admin: (await adminOf(demoA, `198.51.100.${run}`)).token,
  sandbox2Admin: (await adminOf(demo2, `198.51.100.${run + 2}`)).token,
};
const realCustomer = (await login('customer', 'customer@dev.poke', devPassword, '198.51.100.251')).token;
for (const [k, t] of Object.entries(tokens)) log(k, 'claims', { role: claimsOf(t).role, sbx: claimsOf(t).sbx === sbx1 ? 'sandbox1' : claimsOf(t).sbx === null ? null : 'other' });

const callers = ['anonymous', ...Object.keys(tokens)];
const sockets = {};
const seen = {};
for (const c of callers) {
  const s = connect(c === 'anonymous' ? undefined : tokens[c]);
  const r = await handshake(s);
  log('handshake', c, r);
  if (r === 'connected') { sockets[c] = s; seen[c] = record(s); }
}

const X = (await placeOrder(demoA.token)).id;
const R = (await placeOrder(realCustomer)).id;
const demoSeed = await startDemo(`198.51.100.${run + 3}`);
psql(`UPDATE users SET sandbox_id = '${SEED}' WHERE id = '${claimsOf(demoSeed.token).sub}'`);
const seedRefresh = await http('POST', '/api/v1/auth/refresh', { cookie: demoSeed.cookie, headers: { 'x-poke-slot': 'customer', 'cf-connecting-ip': `198.51.100.${run + 3}` } });
const S = (await placeOrder(seedRefresh.body.accessToken)).id;
log('orders: X (A, sandbox 1), S (seed), R (real) placed; seed order found:', S.length === 36);
await sleep(800);
const placedSeen = Object.fromEntries(Object.entries(seen).map(([c, list]) => [c, list.filter((e) => e.payload?.id === X || e.payload?.id === R || e.payload?.id === S).map((e) => `${e.payload.id === X ? 'X' : e.payload.id === S ? 'S' : 'R'}:${e.payload.status}:${Object.keys(e.payload).sort().join(',')}`)]));
log('new-order events by socket', placedSeen);
for (const list of Object.values(seen)) list.length = 0;

const watchAnswers = {};
for (const [c, s] of Object.entries(sockets)) {
  watchAnswers[c] = {};
  for (const [name, orderId] of Object.entries({ X, S, R, unknown: randomUUID(), malformed: 'not-a-uuid', extraKey: null }))
    watchAnswers[c][name] = await s.timeout(3000).emitWithAck('order.watch', name === 'extraKey' ? { orderId: X, room: 'admins:real' } : { orderId }).catch((e) => `error:${e.message}`);
  watchAnswers[c].unwatchNeverJoined = await s.timeout(3000).emitWithAck('order.unwatch', { orderId: R }).catch((e) => `error:${e.message}`);
  watchAnswers[c].rawRoomName = await s.timeout(1500).emitWithAck('order.watch', 'order:' + X).catch((e) => `error:${e.message}`);
  watchAnswers[c].noAck = await new Promise((res) => { s.emit('order.watch', { orderId: X }); setTimeout(() => res('sent without ack'), 100); });
  watchAnswers[c].unknownEvent = await s.timeout(1500).emitWithAck('join', 'order:' + X).catch((e) => `error:${e.message}`);
}
log('watch answers', watchAnswers);

const admin = tokens.realAdmin;
const t1 = await http('POST', `/api/v1/admin/orders/${X}/transition`, { token: tokens.sandbox1Admin, body: { to: 'PREPARING' } });
const t2 = await http('POST', `/api/v1/admin/orders/${S}/transition`, { token: admin, body: { to: 'PREPARING' } });
const t3 = await http('POST', `/api/v1/admin/orders/${R}/transition`, { token: admin, body: { to: 'PREPARING' } });
log('transitions', [t1.status, t2.status, t3.status]);
await sleep(1500);
const label = (id) => (id === X ? 'X' : id === S ? 'S' : id === R ? 'R' : 'other');
const received = Object.fromEntries(Object.entries(seen).map(([c, list]) => [c, list.map((e) => `${e.event}:${label(e.payload?.id)}:${e.payload?.status}:${Object.keys(e.payload ?? {}).sort().join(',')}`)]));
log('received after transitions', received);

const unwatched = await sockets.customerA.timeout(3000).emitWithAck('order.unwatch', { orderId: X });
const unwatchOther = await sockets.customerB.timeout(3000).emitWithAck('order.unwatch', { orderId: X });
log('unwatch own', unwatched, 'unwatch of another customer’s order by B', unwatchOther);
for (const list of Object.values(seen)) list.length = 0;
await http('POST', `/api/v1/admin/orders/${X}/transition`, { token: tokens.sandbox1Admin, body: { to: 'OUT_FOR_DELIVERY' } });
await sleep(1000);
log('after A unwatched X, next X transition reaches', Object.fromEntries(Object.entries(seen).map(([c, l]) => [c, l.map((e) => `${label(e.payload?.id)}:${e.payload?.status}`)])));

for (const s of Object.values(sockets)) s.disconnect();
process.exit(0);
