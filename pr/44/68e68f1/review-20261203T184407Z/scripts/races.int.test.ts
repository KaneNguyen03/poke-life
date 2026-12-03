import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Actor } from '../../src/common/actor.js';
import { Clock } from '../../src/modules/auth/clock.js';
import { SandboxCleanup } from '../../src/modules/demo/sandbox-cleanup.js';
import { PaymentExpiry } from '../../src/modules/payments/payment-expiry.js';
import { PaymentExpiryScheduler } from '../../src/modules/payments/payment-expiry.scheduler.js';
import { ManualClock } from '../setup/demo-client.js';
import { useTestSchema } from '../setup/test-schema.js';
import {
  cardOrder,
  orderOf,
  startOrdersApp,
  type LineInput,
  type OrdersClient,
  type Reply,
} from '../orders/orders-client.js';

const N = Number(process.env.QA_RACE_N ?? 25);
const MINUTE = 60_000;
const OUT = process.env.QA_RACE_OUT ?? '/tmp/qa-races.json';

describe('QA races (not part of the PR)', () => {
  const schema = useTestSchema();
  const clock = new ManualClock();
  let client: OrdersClient;
  let soup: LineInput;
  let admin: Actor;
  const tally: Record<string, Record<string, number>> = {};
  const anomalies: string[] = [];
  const allIds: string[] = [];

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma, {
      overrides: [
        { provide: Clock, useValue: clock },
        { provide: PaymentExpiryScheduler, useValue: {} },
      ],
    });
    soup = { kind: 'PRODUCT', productId: (await client.productIds())['miso-soup'] ?? '', quantity: 1 };
    admin = await client.user('ADMIN');
  });

  afterAll(async () => {
    writeFileSync(OUT, JSON.stringify({ tally, anomalies }, null, 2));
    await client.app.close();
  });

  const jitter = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const rnd = () => Math.floor(Math.random() * 16);
  const code = (r: Reply) =>
    r.status >= 400 ? `${r.status} ${(r.body as { code?: string })?.code}` : String(r.status);
  const count = (pair: string, key: string) => {
    tally[pair] ??= {};
    tally[pair][key] = (tally[pair][key] ?? 0) + 1;
  };

  async function cardFor(owner: Actor): Promise<string> {
    const reply = await client.place(owner, cardOrder([soup], 40_000));
    expect(reply.status).toBe(201);
    const id = orderOf(reply).id;
    allIds.push(id);
    return id;
  }

  async function audit(pair: string, ids: string[]) {
    const rows = await schema.prisma.order.findMany({
      where: { id: { in: ids } },
      include: { payment: true, events: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] } },
    });
    for (const row of rows) {
      const p = row.payment;
      const tag = `${pair} ${row.id}`;
      if (!p) {
        anomalies.push(`${tag}: no payment`);
        continue;
      }
      if (row.events.length !== row.version + 1)
        anomalies.push(`${tag}: ${row.events.length} events at version ${row.version}`);
      row.events.forEach((e, i) => {
        const prev = i === 0 ? null : row.events[i - 1]?.to;
        if (e.from !== prev) anomalies.push(`${tag}: event ${i} from ${e.from}, previous ${prev}`);
      });
      if (row.events.at(-1)?.to !== row.status) anomalies.push(`${tag}: last event != status`);
      if (p.method !== 'SIMULATED_CARD') continue;
      const reachedPlaced = row.events.some((e) => e.to === 'PLACED');
      const pair2 = `${row.status}/${p.status}`;
      const ok = reachedPlaced
        ? ['PLACED/SUCCEEDED', 'PREPARING/SUCCEEDED', 'OUT_FOR_DELIVERY/SUCCEEDED', 'DELIVERED/SUCCEEDED', 'CANCELLED/REFUNDED'].includes(pair2)
        : ['AWAITING_PAYMENT/PENDING', 'CANCELLED/FAILED', 'CANCELLED/VOIDED'].includes(pair2);
      if (!ok) anomalies.push(`${tag}: card ${pair2} (reached PLACED: ${reachedPlaced})`);
    }
    return rows;
  }

  it(`succeed vs succeed x${N}`, async () => {
    for (let i = 0; i < N; i++) {
      const owner = await client.user();
      const id = await cardFor(owner);
      const d = rnd();
      const [a, b] = await Promise.all([
        client.simulate(owner, id, 'succeed'),
        jitter(d).then(() => client.simulate(owner, id, 'succeed')),
      ]);
      count('succeed-succeed', [code(a), code(b)].sort().join(' | '));
      const [row] = await audit('succeed-succeed', [id]);
      count('succeed-succeed', `final ${row?.status}/${row?.payment?.status} v${row?.version}`);
    }
  });

  it(`succeed vs decline x${N}`, async () => {
    for (let i = 0; i < N; i++) {
      const owner = await client.user();
      const id = await cardFor(owner);
      const d = rnd();
      const [a, b] = await Promise.all(
        i % 2
          ? [client.simulate(owner, id, 'succeed'), jitter(d).then(() => client.simulate(owner, id, 'decline'))]
          : [jitter(d).then(() => client.simulate(owner, id, 'succeed')), client.simulate(owner, id, 'decline')],
      );
      count('succeed-decline', `succeed ${code(a)} / decline ${code(b)}`);
      const [row] = await audit('succeed-decline', [id]);
      const final = `${row?.status}/${row?.payment?.status}`;
      count('succeed-decline', `final ${final}`);
      const winner = a.status === 200 ? 'PLACED/SUCCEEDED' : b.status === 200 ? 'CANCELLED/FAILED' : 'none';
      if (winner !== final) anomalies.push(`succeed-decline ${id}: 200 said ${winner}, rows ${final}`);
    }
  });

  it(`succeed vs expiry run x${N}`, async () => {
    for (let i = 0; i < N; i++) {
      clock.ms = Date.now();
      const owner = await client.user();
      const id = await cardFor(owner);
      await schema.prisma.order.update({ where: { id }, data: { createdAt: new Date(clock.ms - 16 * MINUTE) } });
      const d = rnd();
      const expiry = client.app.get(PaymentExpiry);
      const [a, run] = await Promise.all(
        i % 2
          ? [client.simulate(owner, id, 'succeed'), jitter(d).then(() => expiry.run())]
          : [jitter(d).then(() => client.simulate(owner, id, 'succeed')), expiry.run()],
      );
      count('succeed-expiry', `succeed ${code(a)} / expired ${run.expired}`);
      const [row] = await audit('succeed-expiry', [id]);
      count('succeed-expiry', `final ${row?.status}/${row?.payment?.status}`);
      if ((a.status === 200) === (run.expired === 1))
        anomalies.push(`succeed-expiry ${id}: succeed ${a.status} and expired ${run.expired}`);
    }
  });

  it(`simulate vs owner cancel x${N}`, async () => {
    for (let i = 0; i < N; i++) {
      const owner = await client.user();
      const id = await cardFor(owner);
      const outcome = i % 3 === 2 ? 'decline' : 'succeed';
      const d = rnd();
      const [a, b] = await Promise.all(
        i % 2
          ? [client.simulate(owner, id, outcome), jitter(d).then(() => client.cancel(owner, id))]
          : [jitter(d).then(() => client.simulate(owner, id, outcome)), client.cancel(owner, id)],
      );
      count('simulate-cancel', `${outcome} ${code(a)} / cancel ${code(b)}`);
      const [row] = await audit('simulate-cancel', [id]);
      count('simulate-cancel', `final ${row?.status}/${row?.payment?.status} v${row?.version}`);
    }
  });

  it(`simulate vs sandbox cleanup x${N}`, async () => {
    for (let i = 0; i < N; i++) {
      clock.ms = Date.now();
      const sandboxId = randomUUID();
      await schema.prisma.sandbox.create({
        data: { id: sandboxId, ipHash: 'qa-race', expiresAt: new Date(clock.ms + 60 * MINUTE) },
      });
      const owner = await client.user('CUSTOMER', sandboxId);
      const id = await cardFor(owner);
      const token = client.token(owner);
      await schema.prisma.sandbox.update({
        where: { id: sandboxId },
        data: { expiresAt: new Date(clock.ms - 20 * MINUTE) },
      });
      const cleanup = client.app.get(SandboxCleanup);
      const d = rnd();
      const sim = () =>
        client.call('POST', `/payments/${id}/simulate`, { token, body: { outcome: i % 2 ? 'succeed' : 'decline' } });
      const [a, res] = await Promise.all(
        i % 2 ? [sim(), jitter(d).then(() => cleanup.run())] : [jitter(d).then(sim), cleanup.run()],
      );
      count('simulate-cleanup', `simulate ${code(a)} / deleted ${res.deleted}`);
      if (a.status >= 500) anomalies.push(`simulate-cleanup ${id}: ${code(a)} ${JSON.stringify(a.body)}`);
      const left = await client.rowCounts({ id });
      if (left.orders + left.payments + left.events !== 0)
        anomalies.push(`simulate-cleanup ${id}: rows left ${JSON.stringify(left)}`);
    }
  });

  it(`admin transition vs expiry run x${N}`, async () => {
    for (let i = 0; i < N; i++) {
      clock.ms = Date.now();
      const owner = await client.user();
      const aged = await cardFor(owner);
      await schema.prisma.order.update({ where: { id: aged }, data: { createdAt: new Date(clock.ms - 16 * MINUTE) } });
      const paid = await cardFor(owner);
      expect((await client.simulate(owner, paid, 'succeed')).status).toBe(200);
      const d = rnd();
      const expiry = client.app.get(PaymentExpiry);
      const [onAged, onPaid, run] = await Promise.all([
        jitter(i % 2 ? d : 0).then(() => client.transition(admin, aged, { to: 'CANCELLED' })),
        jitter(i % 2 ? 0 : d).then(() => client.transition(admin, paid, { to: i % 3 ? 'PREPARING' : 'CANCELLED' })),
        jitter(i % 2 ? 0 : d).then(() => expiry.run()),
      ]);
      count('admin-expiry', `admin on aged ${code(onAged)} / admin on paid ${code(onPaid)} / expired ${run.expired}`);
      for (const row of await audit('admin-expiry', [aged, paid]))
        count('admin-expiry', `final ${row.id === aged ? 'aged' : 'paid'} ${row.status}/${row.payment?.status}`);
    }
  });

  it('left no anomaly', async () => {
    await audit('final', allIds);
    expect(anomalies).toEqual([]);
  });
});
