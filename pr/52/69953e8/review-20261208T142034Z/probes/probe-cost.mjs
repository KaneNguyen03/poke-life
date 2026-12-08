import { readFileSync } from 'node:fs';
import { connect, handshake, http, log, placeOrder, sleep, startDemo } from './lib.mjs';

const pid = Number(readFileSync('/tmp/tmp.4Wio0y7Qbt/probes/api.pid', 'utf8'));
const rss = () => Number(readFileSync(`/proc/${pid}/status`, 'utf8').match(/VmRSS:\s+(\d+)/)[1]) / 1024;
const cpu = () => { const f = readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' '); return (Number(f[11]) + Number(f[12])) / 100; };
const latency = async (token, id) => { const t = performance.now(); await http('GET', `/api/v1/orders/${id}`, { token }); return Math.round(performance.now() - t); };

const demo = await startDemo('198.51.100.245');
const order = (await placeOrder(demo.token)).id;
const base = { rss: rss().toFixed(1), getMs: [await latency(demo.token, order), await latency(demo.token, order), await latency(demo.token, order)] };
log('baseline: API RSS MB', base.rss, '| GET /orders/:id ms', base.getMs);

const sockets = [];
for (let i = 0; i < 200; i += 1) sockets.push(connect(demo.token));
const res = await Promise.all(sockets.map((s) => handshake(s, 15000)));
await sleep(2000);
log('200 sockets of one visitor:', res.reduce((a, r) => ({ ...a, [r]: (a[r] ?? 0) + 1 }), {}), '| API RSS MB', rss().toFixed(1), '(+', (rss() - base.rss).toFixed(1), ')');

const one = sockets[0];
let acks = 0;
let sent = 0;
const c0 = cpu();
const t0 = Date.now();
const lat = [];
const sampler = setInterval(async () => { lat.push(await latency(demo.token, order)); }, 500);
while (Date.now() - t0 < 5000) {
  for (let i = 0; i < 100; i += 1) { sent += 1; one.emit('order.watch', { orderId: order }, () => { acks += 1; }); }
  await sleep(100);
}
await sleep(3000);
clearInterval(sampler);
const secs = (Date.now() - t0) / 1000;
log(`order.watch flood on one socket: ${sent} sent over 5 s (~${Math.round(sent / 5)}/s), ${acks} answered; API CPU ${((cpu() - c0) / secs * 100).toFixed(0)}% of one core over ${secs.toFixed(0)} s; GET /orders/:id ms during the flood`, lat);
for (const s of sockets) s.disconnect();
await sleep(2000);
log('after closing them: API RSS MB', rss().toFixed(1));
process.exit(0);
