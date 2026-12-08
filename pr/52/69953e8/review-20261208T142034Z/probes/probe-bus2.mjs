// Run from apps/api: node --conditions=@poke-life/source --import @swc-node/register/esm-register <this> <case>
import { OrderEvents } from '/tmp/tmp.4Wio0y7Qbt/clone/apps/api/src/common/order-events.ts';

const change = (n) => ({ orderId: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, userId: 'u', sandboxId: null, from: null, to: 'PLACED', at: new Date() });
const out = (...a) => process.stdout.write(`${a.join(' ')}\n`);
const which = process.argv[2];
const bus = new OrderEvents();
const seen = { failing: [], after: [] };
const first = (c) => c.orderId.endsWith('1');
const later = () => { const p = Promise.reject(new Error(`${which}: detached rejection`)); return p; };

const FAILING = {
  'sync-throw': (c) => { seen.failing.push(c.orderId.slice(-1)); if (first(c)) throw new Error('sync-throw'); },
  'async-reject-at-once': async (c) => { seen.failing.push(c.orderId.slice(-1)); if (first(c)) throw new Error('async-reject-at-once'); },
  'async-reject-after-await': async (c) => { await new Promise((r) => setTimeout(r, 20)); seen.failing.push(c.orderId.slice(-1)); if (first(c)) throw new Error('async-reject-after-await'); },
  'returned-rejecting-promise': (c) => { seen.failing.push(c.orderId.slice(-1)); return first(c) ? Promise.reject(new Error('returned-rejecting-promise')) : undefined; },
  'thenable-not-promise': (c) => { seen.failing.push(c.orderId.slice(-1)); if (!first(c)) return undefined; const inner = Promise.reject(new Error('thenable-not-promise')); return { then: (res, rej) => inner.then(res, rej) }; },
  'throws-and-detached-void': (c) => { seen.failing.push(c.orderId.slice(-1)); if (first(c)) { void later(); throw new Error('throws-and-detached-void (sync part)'); } },
  'detached-void-only': (c) => { seen.failing.push(c.orderId.slice(-1)); if (first(c)) void later(); },
};

if (which === 'slow') {
  const t0 = Date.now();
  let afterAt = null;
  bus.subscribe(async () => { await new Promise((r) => setTimeout(r, 5000)); out(`slow handler finished at ${Date.now() - t0} ms`); });
  bus.subscribe(() => { afterAt = Date.now() - t0; });
  bus.publish(change(1));
  out(`publish returned after ${Date.now() - t0} ms; the handler after the slow one ran at ${afterAt} ms`);
} else {
  bus.subscribe(FAILING[which]);
  bus.subscribe((c) => { seen.after.push(c.orderId.slice(-1)); });
  process.on('exit', (code) => out(`[${which}] process exit code ${code}; failing handler saw ${JSON.stringify(seen.failing)}, the next handler saw ${JSON.stringify(seen.after)}`));
  bus.publish(change(1));
  out(`[${which}] first publish returned`);
  setTimeout(() => { bus.publish(change(2)); out(`[${which}] second publish ran`); }, 300);
}
