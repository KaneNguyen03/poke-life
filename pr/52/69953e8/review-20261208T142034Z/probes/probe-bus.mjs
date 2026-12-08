// Run from apps/api: node --conditions=@poke-life/source --import @swc-node/register/esm-register <this> <case>
import { OrderEvents } from '/tmp/tmp.4Wio0y7Qbt/clone/apps/api/src/common/order-events.ts';

const change = (n) => ({ orderId: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, userId: 'u', sandboxId: null, from: null, to: 'PLACED', at: new Date() });
const which = process.argv[2];
const out = (...a) => process.stderr.write(`${a.join(' ')}\n`);

if (which === 'semantics') {
  const bus = new OrderEvents();
  const calls = [];
  const late = () => calls.push('late');
  const third = () => calls.push('third');
  let stopThird;
  bus.subscribe(() => { calls.push('first'); bus.subscribe(late); stopThird(); });
  bus.subscribe(() => calls.push('second'));
  stopThird = bus.subscribe(third);
  bus.publish(change(1));
  out('publish 1 (first adds "late" and removes "third" while running):', JSON.stringify(calls));
  calls.length = 0;
  const twice = () => calls.push('twice');
  const stopA = bus.subscribe(twice);
  const stopB = bus.subscribe(twice);
  bus.publish(change(2));
  out('publish 2 (same function subscribed twice):', JSON.stringify(calls.filter((c) => c === 'twice')));
  calls.length = 0;
  stopA();
  bus.publish(change(3));
  out('publish 3 (after stopping one of the two subscriptions):', JSON.stringify(calls.filter((c) => c === 'twice')));
  void stopB;
}

if (which === 'async-reject') {
  const bus = new OrderEvents();
  const after = [];
  bus.subscribe(async (c) => { if (c.orderId.endsWith('1')) throw new Error('async handler failure'); });
  bus.subscribe((c) => after.push(c.orderId.slice(-1)));
  process.on('exit', (code) => out(`process exit code ${code}; later handler saw ${JSON.stringify(after)}`));
  bus.publish(change(1));
  out('publish returned normally');
  setTimeout(() => { bus.publish(change(2)); out('second publish ran; later handler saw', JSON.stringify(after)); }, 200);
}

if (which === 'throw-cost') {
  const bus = new OrderEvents();
  const mode = process.argv[3];
  if (mode === 'throwing') bus.subscribe(() => { throw new Error('handler failure'); });
  else bus.subscribe(() => undefined);
  const c0 = process.cpuUsage();
  const t0 = Date.now();
  let n = 0;
  await new Promise((resolve) => {
    const tick = setInterval(() => {
      for (let i = 0; i < 100; i += 1) { bus.publish(change(n)); n += 1; }
      if (Date.now() - t0 >= 5000) { clearInterval(tick); resolve(); }
    }, 100);
  });
  const cpu = process.cpuUsage(c0);
  out(`${mode}: ${n} publishes in ${((Date.now() - t0) / 1000).toFixed(1)} s, CPU ${((cpu.user + cpu.system) / 1000 / (Date.now() - t0) * 100).toFixed(1)}% of one core`);
}
