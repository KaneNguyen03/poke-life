import { readFileSync, readdirSync } from 'node:fs';
const c = await import('/tmp/tmp.sN95cKdYOH/clone/packages/contracts/dist/index.js');
console.log('exports from "." :', ['simulatePaymentBodySchema', 'simulatePaymentParamsSchema', 'orderSchema', 'problemSchema'].map((k) => `${k}=${typeof c[k]?.parse}`).join(' '));
const dir = '/tmp/tmp.Ghb9vxVMJ1';
for (const f of readdirSync(dir).filter((f) => /^(05|06|07|08|09|11-expired)/.test(f)).sort()) {
  const body = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8').split('\n')[2]);
  const r = c.orderSchema.safeParse(body);
  console.log(f, r.success ? `orderSchema ok (${body.status}/${body.paymentStatus})` : JSON.stringify(r.error.issues));
}
for (const [name, v] of [['body {outcome:"succeed"}', { outcome: 'succeed' }], ['body {outcome:"refund"}', { outcome: 'refund' }], ['body + extra key', { outcome: 'decline', tip: 1 }]])
  console.log(name, c.simulatePaymentBodySchema.safeParse(v).success);
console.log('params non-uuid', c.simulatePaymentParamsSchema.safeParse({ orderId: 'x' }).success);
