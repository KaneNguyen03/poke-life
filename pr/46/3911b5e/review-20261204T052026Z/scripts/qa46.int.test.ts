import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { Logger } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Actor } from '../../src/common/actor.js';
import { Clock } from '../../src/modules/auth/clock.js';
import { SandboxCleanup } from '../../src/modules/demo/sandbox-cleanup.js';
import { paymentStatusAfter } from '../../src/modules/orders/payment-step.js';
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
const OUT = process.env.QA_OUT ?? '/tmp/qa46.json';

describe('QA probes for #46 (not part of the PR)', () => {
  const schema = useTestSchema();
  const clock = new ManualClock();
  let client: OrdersClient;
  let soup: LineInput;
  const tally: Record<string, Record<string, number>> = {};
  const anomalies: string[] = [];
  const extra: Record<string, unknown> = {};
  const allIds: string[] = [];

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma, {
      overrides: [
        { provide: Clock, useValue: clock },
        { provide: PaymentExpiryScheduler, useValue: {} },
      ],
    });
    soup = { kind: 'PRODUCT', productId: (await client.productIds())['miso-soup'] ?? '', quantity: 1 };
  });

  afterAll(async () => {
    writeFileSync(OUT, JSON.stringify({ tally, anomalies, extra }, null, 2));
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

  async function doomedSandboxOrder() {
    clock.ms = Date.now();
    const sandboxId = randomUUID();
    await schema.prisma.sandbox.create({
      data: { id: sandboxId, ipHash: 'qa46', expiresAt: new Date(clock.ms + 60 * MINUTE) },
    });
    const owner = await client.user('CUSTOMER', sandboxId);
    const id = await cardFor(owner);
    const token = client.token(owner);
    await schema.prisma.sandbox.update({
      where: { id: sandboxId },
      data: { expiresAt: new Date(clock.ms - 20 * MINUTE) },
    });
    return { owner, id, token };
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
      if ([a, b].some((r) => r.status >= 500)) anomalies.push(`succeed-succeed ${id}: 5xx`);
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
      if (a.status >= 500) anomalies.push(`succeed-expiry ${id}: ${code(a)}`);
    }
  });

  it(`simulate vs sandbox cleanup x${N}`, async () => {
    for (let i = 0; i < N; i++) {
      const { id, token } = await doomedSandboxOrder();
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

  it(`owner GET vs sandbox cleanup x${N}`, async () => {
    for (let i = 0; i < N; i++) {
      const { id, token } = await doomedSandboxOrder();
      const cleanup = client.app.get(SandboxCleanup);
      const d = rnd();
      const get = () =>
        i % 2 ? client.call('GET', `/orders/${id}`, { token }) : client.call('GET', '/orders', { token });
      const [a, res] = await Promise.all(
        i % 4 < 2 ? [get(), jitter(d).then(() => cleanup.run())] : [jitter(d).then(get), cleanup.run()],
      );
      count('get-cleanup', `${i % 2 ? 'GET one' : 'GET list'} ${code(a)} / deleted ${res.deleted}`);
      if (a.status >= 500) anomalies.push(`get-cleanup ${id}: ${code(a)} ${JSON.stringify(a.body)}`);
    }
  });

  it(`owner cancel vs sandbox cleanup x${N}`, async () => {
    for (let i = 0; i < N; i++) {
      const { id, token } = await doomedSandboxOrder();
      const cleanup = client.app.get(SandboxCleanup);
      const d = rnd();
      const cancel = () => client.call('POST', `/orders/${id}/cancel`, { token });
      const settled = await Promise.allSettled(
        i % 2 ? [cancel(), jitter(d).then(() => cleanup.run())] : [jitter(d).then(cancel), cleanup.run()],
      );
      const a = settled[0].status === 'fulfilled' ? (settled[0].value as Reply) : null;
      const res = settled[1];
      const cleanupOutcome =
        res.status === 'fulfilled'
          ? `deleted ${(res.value as { deleted: number }).deleted}`
          : `cleanup threw ${(res.reason as Error)?.constructor?.name} ${String((res.reason as { code?: string })?.code ?? '')}`;
      count('cancel-cleanup', `cancel ${a ? code(a) : 'threw'} / ${cleanupOutcome}`);
      if (!a || a.status >= 500) anomalies.push(`cancel-cleanup ${id}: ${a ? JSON.stringify(a.body) : 'threw'}`);
      if (res.status !== 'fulfilled') anomalies.push(`cancel-cleanup ${id}: ${cleanupOutcome}`);
    }
  });

  it(`expiry run vs sandbox cleanup x${N}`, async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn');
    for (let i = 0; i < N; i++) {
      const { id } = await doomedSandboxOrder();
      await schema.prisma.order.update({ where: { id }, data: { createdAt: new Date(clock.ms - 16 * MINUTE) } });
      const cleanup = client.app.get(SandboxCleanup);
      const expiry = client.app.get(PaymentExpiry);
      warn.mockClear();
      const d = rnd();
      const settled = await Promise.allSettled(
        i % 2 ? [expiry.run(), jitter(d).then(() => cleanup.run())] : [jitter(d).then(() => expiry.run()), cleanup.run()],
      );
      const run = settled[0];
      const res = settled[1];
      const skips = warn.mock.calls.map((c) => String(c[0]).replace(/orderId=\S+/, 'orderId=…'));
      count(
        'expiry-cleanup',
        `${run.status === 'fulfilled' ? `expired ${(run.value as { expired: number }).expired}` : 'run threw'} / ${res.status === 'fulfilled' ? `deleted ${(res.value as { deleted: number }).deleted}` : 'cleanup threw'} / skips ${JSON.stringify(skips)}`,
      );
      if (run.status !== 'fulfilled' || res.status !== 'fulfilled') anomalies.push(`expiry-cleanup ${id}: a side threw`);
      for (const s of skips) if (!/^payment_expiry_skipped orderId=… code=\S+ error=\w+$/.test(s)) anomalies.push(`expiry-cleanup skip line: ${s}`);
    }
    warn.mockRestore();
  });

  it('N5: every actor x cardOutcome x target through paymentStatusAfter', () => {
    const accepted: string[] = [];
    const refused: string[] = [];
    for (const actor of ['owner', 'admin', 'system'] as const)
      for (const cardOutcome of ['CARD_PAID', 'CARD_DECLINED'] as const)
        for (const to of ['PLACED', 'CANCELLED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const) {
          const tag = `${actor} ${cardOutcome} -> ${to}`;
          try {
            const next = paymentStatusAfter({
              orderId: 'o',
              actor,
              from: 'AWAITING_PAYMENT',
              to,
              method: 'SIMULATED_CARD',
              status: 'PENDING',
              cardOutcome,
            });
            accepted.push(`${tag} = ${next}`);
          } catch {
            refused.push(tag);
          }
        }
    extra.n5 = { accepted, refusedCount: refused.length, refused };
    expect(accepted).toEqual(['system CARD_PAID -> PLACED = SUCCEEDED', 'system CARD_DECLINED -> CANCELLED = FAILED']);
  });

  it('left no anomaly', async () => {
    await audit('final', allIds.filter(Boolean));
    expect(anomalies).toEqual([]);
  });
});
