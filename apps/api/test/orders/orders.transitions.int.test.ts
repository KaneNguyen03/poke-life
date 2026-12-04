import { orderSchema } from '@poke-life/contracts';
import type { OrderStatus } from '@prisma/client';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Actor } from '../../src/common/actor.js';
import { useTestSchema } from '../setup/test-schema.js';
import {
  cashOrder,
  expectProblem,
  insertOrder,
  orderOf,
  problemOf,
  startOrdersApp,
  type OrdersClient,
} from './orders-client.js';

const TARGETS = [
  'AWAITING_PAYMENT',
  'PLACED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
] as const;

const PAYMENT_ROUTE_TABLE: Record<OrderStatus, readonly string[]> = {
  AWAITING_PAYMENT: ['PENDING', 'PENDING', 'PENDING', 'PENDING', 'PENDING', 'PENDING'],
  PLACED: ['PENDING', 'PENDING', 'PENDING', 'PENDING', 'PENDING', 'VOIDED'],
  PREPARING: ['PENDING', 'PENDING', 'PENDING', 'PENDING', 'PENDING', 'VOIDED'],
  OUT_FOR_DELIVERY: ['PENDING', 'PENDING', 'PENDING', 'PENDING', 'SUCCEEDED', 'VOIDED'],
  DELIVERED: ['PENDING', 'PENDING', 'PENDING', 'PENDING', 'PENDING', 'PENDING'],
  CANCELLED: ['PENDING', 'PENDING', 'PENDING', 'PENDING', 'PENDING', 'PENDING'],
};

const ADMIN_ROUTE_TABLE: Record<OrderStatus, readonly (200 | 409)[]> = {
  AWAITING_PAYMENT: [409, 409, 409, 409, 409, 409],
  PLACED: [409, 409, 200, 409, 409, 200],
  PREPARING: [409, 409, 409, 200, 409, 200],
  OUT_FOR_DELIVERY: [409, 409, 409, 409, 200, 200],
  DELIVERED: [409, 409, 409, 409, 409, 409],
  CANCELLED: [409, 409, 409, 409, 409, 409],
};

async function until(check: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error('Timed out waiting for the condition');
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

describe('order transitions', () => {
  const schema = useTestSchema();
  let client: OrdersClient;
  let productId: string;
  let customer: Actor;
  const orderIn = (status: OrderStatus, owner: Actor = customer) =>
    insertOrder(schema.prisma, { userId: owner.userId, sandboxId: null, status, productId });

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma);
    productId = (await client.productIds())['miso-soup'] ?? '';
    customer = await client.user();
  });

  afterAll(async () => {
    await client.app.close();
  });

  it('lets the admin route make exactly the admin transitions of design §5.4, from every status', async () => {
    const admin = await client.user('ADMIN');
    const results: Record<string, number[]> = {};
    for (const from of Object.keys(ADMIN_ROUTE_TABLE) as OrderStatus[]) {
      const row: number[] = [];
      results[from] = row;
      for (const to of TARGETS) {
        const id = await orderIn(from);
        const reply = await client.transition(admin, id, { to, reason: 'Delivery failed' });
        row.push(reply.status);
        const stored = await schema.prisma.order.findUniqueOrThrow({ where: { id } });
        if (reply.status === 200) {
          expect(orderOf(reply).events.at(-1)).toMatchObject({ from, to, by: 'admin' });
          expect(stored).toMatchObject({ status: to, version: 1 });
        } else {
          expect(problemOf(reply).code).toBe('ORDER_INVALID_TRANSITION');
          expect(stored).toMatchObject({ status: from, version: 0 });
        }
        expect(
          await schema.prisma.payment.findUniqueOrThrow({ where: { orderId: id } }),
        ).toMatchObject({
          status: PAYMENT_ROUTE_TABLE[from][TARGETS.indexOf(to)],
          amountVnd: 115_000,
        });
      }
    }
    expect(results).toEqual(ADMIN_ROUTE_TABLE);
  });

  it('cancels a PLACED order for its owner: 200, an event by the owner, nothing deleted and the payment VOIDED [v1:D4]', async () => {
    const product = await client.productIds();
    const soup = { kind: 'PRODUCT' as const, productId: product['miso-soup'] ?? '', quantity: 1 };
    const owner = await client.user();
    const placed = orderOf(await client.place(owner, cashOrder([soup], 40_000)));

    const cancelled = await client.cancel(owner, placed.id);
    expect(cancelled.status).toBe(200);
    expect(orderOf(cancelled).status).toBe('CANCELLED');
    expect(orderOf(cancelled).events).toMatchObject([
      { from: null, to: 'PLACED', by: 'system', reason: null },
      { from: 'PLACED', to: 'CANCELLED', by: 'owner', reason: null },
    ]);
    expect(orderOf(cancelled).paymentStatus).toBe('VOIDED');
    expect(
      await schema.prisma.payment.findUniqueOrThrow({ where: { orderId: placed.id } }),
    ).toMatchObject({ status: 'VOIDED', amountVnd: 40_000 });
    expect(await client.rowCounts({ userId: owner.userId })).toEqual({
      orders: 1,
      lines: 1,
      ingredients: 0,
      events: 2,
      payments: 1,
    });
  });

  it('refuses an owner cancel once the kitchen is PREPARING with 409', async () => {
    const reply = await client.cancel(customer, await orderIn('PREPARING'));
    expectProblem(reply, 409, 'ORDER_INVALID_TRANSITION');
  });

  it('needs a reason to cancel OUT_FOR_DELIVERY, and stores it', async () => {
    const admin = await client.user('ADMIN');
    const id = await orderIn('OUT_FOR_DELIVERY');
    for (const body of [{ to: 'CANCELLED' }, { to: 'CANCELLED', reason: '   ' }]) {
      const reply = await client.transition(admin, id, body);
      expect(expectProblem(reply, 400, 'VALIDATION_FAILED').errors).toEqual([
        { path: 'reason', code: 'required' },
      ]);
    }
    const nul = await client.transition(admin, id, { to: 'CANCELLED', reason: 'Gone\u0000' });
    expect(expectProblem(nul, 400, 'VALIDATION_FAILED').errors).toEqual([
      { path: 'reason', code: 'custom' },
    ]);
    const reply = await client.transition(admin, id, {
      to: 'CANCELLED',
      reason: 'Nobody at the address',
    });
    expect(reply.status).toBe(200);
    expect(orderOf(reply).events.at(-1)).toMatchObject({
      from: 'OUT_FOR_DELIVERY',
      to: 'CANCELLED',
      by: 'admin',
      reason: 'Nobody at the address',
    });
  });

  it('keeps neither the status change, its event nor the payment change when the transition fails at COMMIT', async () => {
    const admin = await client.user('ADMIN');
    const id = await orderIn('PLACED');
    const deliveryId = await orderIn('OUT_FOR_DELIVERY');
    await schema.prisma.$executeRawUnsafe(`
      CREATE FUNCTION refuse_at_commit() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'injected failure at commit'; END $$`);
    await schema.prisma.$executeRawUnsafe(`
      CREATE CONSTRAINT TRIGGER refuse_at_commit AFTER UPDATE ON orders
      DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
      WHEN (NEW.id IN ('${id}'::uuid, '${deliveryId}'::uuid)) EXECUTE FUNCTION refuse_at_commit()`);
    try {
      expectProblem(await client.transition(admin, id, { to: 'PREPARING' }), 500, 'INTERNAL');
      expect(await schema.prisma.order.findUniqueOrThrow({ where: { id } })).toMatchObject({
        status: 'PLACED',
        version: 0,
      });
      expect(
        await schema.prisma.orderEvent.findMany({
          where: { orderId: id },
          select: { from: true, to: true },
        }),
      ).toEqual([{ from: null, to: 'PLACED' }]);
      expectProblem(
        await client.transition(admin, deliveryId, { to: 'DELIVERED' }),
        500,
        'INTERNAL',
      );
      expect(
        await schema.prisma.order.findUniqueOrThrow({
          where: { id: deliveryId },
          include: { payment: true, events: true },
        }),
      ).toMatchObject({
        status: 'OUT_FOR_DELIVERY',
        version: 0,
        payment: { status: 'PENDING' },
        events: [{ from: null, to: 'OUT_FOR_DELIVERY' }],
      });
    } finally {
      await schema.prisma.$executeRawUnsafe('DROP TRIGGER refuse_at_commit ON orders');
      await schema.prisma.$executeRawUnsafe('DROP FUNCTION refuse_at_commit()');
    }
    expect((await client.transition(admin, id, { to: 'PREPARING' })).status).toBe(200);
    const delivered = await client.transition(admin, deliveryId, { to: 'DELIVERED' });
    expect(delivered.status).toBe(200);
    expect(orderOf(delivered).paymentStatus).toBe('SUCCEEDED');
  });

  it('keeps neither the status change nor its event when the payment write fails', async () => {
    const admin = await client.user('ADMIN');
    const id = await orderIn('OUT_FOR_DELIVERY');
    await schema.prisma.$executeRawUnsafe(`
      CREATE FUNCTION refuse_payment() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'injected payment failure'; END $$`);
    await schema.prisma.$executeRawUnsafe(`
      CREATE TRIGGER refuse_payment BEFORE UPDATE ON payments FOR EACH ROW
      WHEN (OLD.order_id = '${id}'::uuid) EXECUTE FUNCTION refuse_payment()`);
    try {
      expectProblem(await client.transition(admin, id, { to: 'DELIVERED' }), 500, 'INTERNAL');
      expect(
        await schema.prisma.order.findUniqueOrThrow({
          where: { id },
          include: { payment: true, events: true },
        }),
      ).toMatchObject({
        status: 'OUT_FOR_DELIVERY',
        version: 0,
        payment: { status: 'PENDING' },
        events: [{ from: null, to: 'OUT_FOR_DELIVERY' }],
      });
    } finally {
      await schema.prisma.$executeRawUnsafe('DROP TRIGGER refuse_payment ON payments');
      await schema.prisma.$executeRawUnsafe('DROP FUNCTION refuse_payment()');
    }
  });

  it('answers 409 ORDER_CONFLICT, not 500, when another transition commits between reading the order and its payment', async () => {
    const admin = await client.user('ADMIN');
    const id = await insertOrder(schema.prisma, {
      userId: customer.userId,
      sandboxId: null,
      status: 'PLACED',
      productId,
      payment: { method: 'SIMULATED_CARD', status: 'SUCCEEDED' },
    });
    const other = new pg.Client({
      connectionString: process.env.DATABASE_URL,
      options: `-c search_path="${schema.name}"`,
    });
    await other.connect();
    try {
      await other.query('BEGIN');
      await other.query('LOCK TABLE payments IN ACCESS EXCLUSIVE MODE');
      const racing = client.transition(admin, id, { to: 'PREPARING' });
      const readingPayment = `SELECT %"${schema.name}"."payments"%`;
      await until(async () => {
        const [row] = await schema.prisma.$queryRaw<{ waiting: number }[]>`
          SELECT count(*)::int AS waiting FROM pg_stat_activity
          WHERE wait_event_type = 'Lock' AND query LIKE ${readingPayment}`;
        return row?.waiting === 1;
      });
      await other.query(
        `UPDATE orders SET status = 'CANCELLED', version = version + 1 WHERE id = $1`,
        [id],
      );
      await other.query(`UPDATE payments SET status = 'REFUNDED' WHERE order_id = $1`, [id]);
      await other.query('COMMIT');

      expectProblem(await racing, 409, 'ORDER_CONFLICT');
      expect(
        await schema.prisma.order.findUniqueOrThrow({ where: { id }, include: { payment: true } }),
      ).toMatchObject({ status: 'CANCELLED', version: 1, payment: { status: 'REFUNDED' } });
    } finally {
      await other.end();
    }
  });

  async function holding<T>(
    statements: string[],
    params: unknown[],
    run: (other: pg.Client) => Promise<T>,
  ): Promise<T> {
    const other = new pg.Client({
      connectionString: process.env.DATABASE_URL,
      options: `-c search_path="${schema.name}"`,
    });
    await other.connect();
    try {
      await other.query('BEGIN');
      for (const statement of statements) await other.query(statement, params);
      return await run(other);
    } finally {
      await other.end();
    }
  }

  const waitingOn = (statement: string) =>
    until(async () => {
      const [row] = await schema.prisma.$queryRaw<{ waiting: number }[]>`
        SELECT count(*)::int AS waiting FROM pg_stat_activity
        WHERE wait_event_type = 'Lock' AND query LIKE ${statement}`;
      return row?.waiting === 1;
    });

  const readOne = (id: string) => client.order(customer, id);
  const readList = () => client.call('GET', '/orders', { actor: customer });

  it.each([
    ['one order', 'payments', readOne],
    ['one order', 'order_events', readOne],
    ['the owner’s list', 'payments', readList],
    ['the owner’s list', 'order_events', readList],
  ])(
    'reads %s from one snapshot when cleanup deletes an order while the read waits on %s, then answers 404 for it',
    async (_read, table, read) => {
      const id = await orderIn('PLACED');
      await holding([`LOCK TABLE ${table} IN ACCESS EXCLUSIVE MODE`], [], async (other) => {
        const reading = read(id);
        await waitingOn(`SELECT %"${schema.name}"."${table}"%`);
        await other.query('DELETE FROM orders WHERE id = $1', [id]);
        await other.query('COMMIT');
        const reply = await reading;
        expect(reply.status).toBe(200);
        const views = orderSchema.array().parse([reply.body].flat());
        expect(views.find((view) => view.id === id)).toMatchObject({
          status: 'PLACED',
          paymentStatus: 'PENDING',
          events: [{ from: null, to: 'PLACED' }],
        });
      });
      expectProblem(await client.order(customer, id), 404, 'NOT_FOUND');
    },
  );

  it('answers 503 UNAVAILABLE, not 500, when an order read waits on a locked table past the 5 s transaction limit', async () => {
    const id = await orderIn('PLACED');
    await holding(['LOCK TABLE payments IN ACCESS EXCLUSIVE MODE'], [], async (other) => {
      const reading = client.order(customer, id);
      await waitingOn(`SELECT %"${schema.name}"."payments"%`);
      await new Promise((resolve) => setTimeout(resolve, 5_500));
      await other.query('COMMIT');
      expectProblem(await reading, 503, 'UNAVAILABLE');
    });
    expect((await client.order(customer, id)).status).toBe(200);
  }, 30_000);

  it('answers 409 ORDER_CONFLICT, not 500, when a transition waits on a locked order past the 5 s transaction limit, and writes nothing', async () => {
    const admin = await client.user('ADMIN');
    const id = await orderIn('PLACED');
    await holding(['SELECT id FROM orders WHERE id = $1 FOR UPDATE'], [id], async (other) => {
      const replying = client.transition(admin, id, { to: 'PREPARING' });
      await waitingOn(`UPDATE "${schema.name}"."orders"%`);
      await new Promise((resolve) => setTimeout(resolve, 5_500));
      await other.query('COMMIT');
      expectProblem(await replying, 409, 'ORDER_CONFLICT');
    });
    expect(
      await schema.prisma.order.findUniqueOrThrow({
        where: { id },
        include: { events: true, payment: true },
      }),
    ).toMatchObject({
      status: 'PLACED',
      version: 0,
      events: [{ to: 'PLACED' }],
      payment: { status: 'PENDING' },
    });
    expect((await client.transition(admin, id, { to: 'PREPARING' })).status).toBe(200);
  }, 30_000);

  it('refuses DELIVERED → CANCELLED with 409, not 400, when no reason is given', async () => {
    const admin = await client.user('ADMIN');
    const reply = await client.transition(admin, await orderIn('DELIVERED'), { to: 'CANCELLED' });
    expectProblem(reply, 409, 'ORDER_INVALID_TRANSITION');
  });

  it('lets one of five concurrent PLACED → PREPARING win: one 200, four 409 ORDER_CONFLICT, one event, version + 1', async () => {
    const admin = await client.user('ADMIN');
    const id = await orderIn('PLACED');
    const locker = new pg.Client({
      connectionString: process.env.DATABASE_URL,
      options: `-c search_path="${schema.name}"`,
    });
    await locker.connect();
    try {
      await locker.query('BEGIN');
      await locker.query('SELECT id FROM orders WHERE id = $1 FOR UPDATE', [id]);
      const racing = Promise.all(
        Array.from({ length: 5 }, () => client.transition(admin, id, { to: 'PREPARING' })),
      );
      const updating = `UPDATE "${schema.name}"."orders"%`;
      await until(async () => {
        const [row] = await schema.prisma.$queryRaw<{ waiting: number }[]>`
          SELECT count(*)::int AS waiting FROM pg_stat_activity
          WHERE wait_event_type = 'Lock' AND query LIKE ${updating}`;
        return row?.waiting === 5;
      });
      await locker.query('COMMIT');
      const replies = await racing;

      expect(replies.map((reply) => reply.status).sort()).toEqual([200, 409, 409, 409, 409]);
      for (const reply of replies.filter((r) => r.status === 409))
        expectProblem(reply, 409, 'ORDER_CONFLICT');
      expect(await schema.prisma.order.findUniqueOrThrow({ where: { id } })).toMatchObject({
        status: 'PREPARING',
        version: 1,
      });
      expect(await schema.prisma.orderEvent.count({ where: { orderId: id, from: 'PLACED' } })).toBe(
        1,
      );
    } finally {
      await locker.end();
    }
  });
});
