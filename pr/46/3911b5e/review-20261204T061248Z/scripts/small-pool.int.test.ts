import { writeFileSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Actor } from '../../src/common/actor.js';
import { PaymentExpiryScheduler } from '../../src/modules/payments/payment-expiry.scheduler.js';
import { useTestSchema } from '../setup/test-schema.js';
import {
  insertOrder,
  startOrdersApp,
  type OrdersClient,
  type Reply,
} from '../orders/orders-client.js';

const timeout = Number(process.env.QA_POOL_TIMEOUT ?? 1000);
const out = process.env.QA_OUT ?? '/tmp/small-pool.json';

async function until(check: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error('Timed out waiting for the condition');
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

describe(`QA small pool (not part of the PR): max 2, connect timeout ${timeout} ms`, () => {
  const schema = useTestSchema();
  let prisma: PrismaClient;
  let client: OrdersClient;
  let customer: Actor;
  let admin: Actor;
  let productId: string;

  beforeAll(async () => {
    prisma = new PrismaClient({
      errorFormat: 'minimal',
      adapter: new PrismaPg(
        {
          connectionString: process.env.DATABASE_URL,
          options: `-c search_path="${schema.name}"`,
          max: 2,
          connectionTimeoutMillis: timeout,
        },
        { schema: schema.name },
      ),
    });
    client = await startOrdersApp(prisma, {
      overrides: [{ provide: PaymentExpiryScheduler, useValue: {} }],
    });
    productId = (await client.productIds())['miso-soup'] ?? '';
    customer = await client.user();
    admin = await client.user('ADMIN');
  });

  afterAll(async () => {
    await client.app.close();
    await prisma.$disconnect();
  });

  const result = (name: string, reply: Reply, startedAt: number) => ({
    name,
    status: reply.status,
    code: (reply.body as { code?: string } | undefined)?.code ?? null,
    ms: Date.now() - startedAt,
  });

  it('shows what each call answers when both pool connections are pinned', async () => {
    const pinned = await Promise.all([
      insertOrder(schema.prisma, { userId: customer.userId, sandboxId: null, status: 'PLACED', productId }),
      insertOrder(schema.prisma, { userId: customer.userId, sandboxId: null, status: 'PLACED', productId }),
    ]);
    const readOne = await insertOrder(schema.prisma, { userId: customer.userId, sandboxId: null, status: 'PLACED', productId });
    const transition = await insertOrder(schema.prisma, { userId: customer.userId, sandboxId: null, status: 'PLACED', productId });
    const card = await insertOrder(schema.prisma, {
      userId: customer.userId,
      sandboxId: null,
      status: 'AWAITING_PAYMENT',
      productId,
      payment: { method: 'SIMULATED_CARD', status: 'PENDING' },
    });

    const other = new pg.Client({ connectionString: process.env.DATABASE_URL, options: `-c search_path="${schema.name}"` });
    await other.connect();
    try {
      await other.query('BEGIN');
      await other.query('LOCK TABLE payments IN ACCESS EXCLUSIVE MODE');
      const pinning = pinned.map((id) => client.order(customer, id));
      const statement = `SELECT %"${schema.name}"."payments"%`;
      await until(async () => {
        const [row] = await schema.prisma.$queryRaw<{ waiting: number }[]>`
          SELECT count(*)::int AS waiting FROM pg_stat_activity WHERE wait_event_type = 'Lock' AND query LIKE ${statement}`;
        return row?.waiting === 2;
      });

      const startedAt = Date.now();
      const probes = await Promise.all([
        client.order(customer, readOne).then((reply) => result('GET /orders/:id', reply, startedAt)),
        client.call('GET', '/orders', { actor: customer }).then((reply) => result('GET /orders', reply, startedAt)),
        client.transition(admin, transition, { to: 'PREPARING' }).then((reply) => result('admin transition', reply, startedAt)),
        client.simulate(customer, card, 'succeed').then((reply) => result('simulate', reply, startedAt)),
        client.call('GET', '/products/miso-soup', {}).then((reply) => result('plain product read', reply, startedAt)),
      ]);
      await new Promise((resolve) => setTimeout(resolve, Math.max(0, 4_000 - (Date.now() - startedAt))));
      await other.query('COMMIT');
      const pinnedReplies = await Promise.all(pinning);
      const rows = await schema.prisma.order.findMany({
        where: { id: { in: [transition, card] } },
        include: { payment: true, events: true },
      });
      const evidence = {
        timeout,
        probes,
        pinned: pinnedReplies.map((reply) => reply.status),
        rows: rows.map((row) => ({ id: row.id, status: row.status, version: row.version, payment: row.payment?.status, events: row.events.length })),
      };
      writeFileSync(out, JSON.stringify(evidence, null, 2));
      expect(probes).toHaveLength(5);
    } finally {
      await other.end();
    }
  }, 30_000);
});
