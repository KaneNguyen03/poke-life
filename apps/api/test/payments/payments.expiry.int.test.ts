import { Logger } from '@nestjs/common';
import type { OrderStatus, PaymentMethod, PaymentStatus } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Clock } from '../../src/modules/auth/clock.js';
import { PaymentExpiry } from '../../src/modules/payments/payment-expiry.js';
import { PaymentExpiryScheduler } from '../../src/modules/payments/payment-expiry.scheduler.js';
import { ManualClock } from '../setup/demo-client.js';
import { useTestSchema } from '../setup/test-schema.js';
import {
  cardOrder,
  insertOrder,
  orderOf,
  startOrdersApp,
  type OrdersClient,
} from '../orders/orders-client.js';

const MINUTE = 60_000;

describe('payment expiry: card orders unpaid for more than 15 minutes are cancelled', () => {
  const schema = useTestSchema();
  const clock = new ManualClock();
  let client: OrdersClient;
  let expiry: PaymentExpiry;
  let productId: string;

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma, {
      overrides: [
        { provide: Clock, useValue: clock },
        { provide: PaymentExpiryScheduler, useValue: {} },
      ],
    });
    expiry = client.app.get(PaymentExpiry);
    productId = (await client.productIds())['miso-soup'] ?? '';
  });

  afterAll(async () => {
    await client.app.close();
  });

  async function orderAged(
    minutes: number,
    status: OrderStatus = 'AWAITING_PAYMENT',
    payment: { method: PaymentMethod; status: PaymentStatus } = {
      method: 'SIMULATED_CARD',
      status: 'PENDING',
    },
  ): Promise<string> {
    const owner = await client.user();
    return insertOrder(schema.prisma, {
      userId: owner.userId,
      sandboxId: null,
      status,
      productId,
      payment,
      createdAt: new Date(clock.ms - minutes * MINUTE),
    });
  }

  const stateOf = async (id: string) => {
    const row = await schema.prisma.order.findUniqueOrThrow({
      where: { id },
      include: { payment: true, events: { orderBy: { createdAt: 'asc' } } },
    });
    return {
      status: row.status,
      version: row.version,
      payment: row.payment?.status,
      events: row.events.map((event) => [event.from, event.to, event.actorId]),
    };
  };

  it('expires an order placed 16 minutes before the fake clock: CANCELLED, VOIDED, by system', async () => {
    clock.ms = Date.now();
    const owner = await client.user();
    const placed = orderOf(
      await client.place(owner, cardOrder([{ kind: 'PRODUCT', productId, quantity: 1 }], 40_000)),
    );
    expect(placed.status).toBe('AWAITING_PAYMENT');
    clock.ms += 16 * MINUTE;

    const result = await expiry.run();
    expect(result).toEqual({ cutoff: new Date(clock.ms - 15 * MINUTE), expired: 1 });
    const order = orderOf(await client.order(owner, placed.id));
    expect(order).toMatchObject({ status: 'CANCELLED', paymentStatus: 'VOIDED' });
    expect(order.events.at(-1)).toMatchObject({
      from: 'AWAITING_PAYMENT',
      to: 'CANCELLED',
      by: 'system',
      reason: null,
    });
  });

  it('expires at 16 minutes, keeps 14 and exactly 15, and leaves paid, declined, cancelled and cash orders alone', async () => {
    const at16 = await orderAged(16);
    const at15 = await orderAged(15);
    const at14 = await orderAged(14);
    const untouched = [
      await orderAged(20, 'PLACED', { method: 'SIMULATED_CARD', status: 'SUCCEEDED' }),
      await orderAged(20, 'CANCELLED', { method: 'SIMULATED_CARD', status: 'FAILED' }),
      await orderAged(20, 'CANCELLED', { method: 'SIMULATED_CARD', status: 'VOIDED' }),
      await orderAged(20, 'PLACED', { method: 'CASH_ON_DELIVERY', status: 'PENDING' }),
    ];
    const before = await Promise.all([at15, at14, ...untouched].map(stateOf));

    expect((await expiry.run()).expired).toBe(1);
    expect(await stateOf(at16)).toMatchObject({
      status: 'CANCELLED',
      version: 1,
      payment: 'VOIDED',
      events: [
        [null, 'AWAITING_PAYMENT', null],
        ['AWAITING_PAYMENT', 'CANCELLED', null],
      ],
    });
    expect(await Promise.all([at15, at14, ...untouched].map(stateOf))).toEqual(before);
    await schema.prisma.order.deleteMany({ where: { id: { in: [at15, at14] } } });
  });

  it('goes on past a candidate whose update fails, and logs its order id', async () => {
    const refused = await orderAged(21);
    const other = await orderAged(20);
    const warn = vi.spyOn(Logger.prototype, 'warn');
    await schema.prisma.$executeRawUnsafe(`
      CREATE FUNCTION refuse_expiry() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'injected failure'; END $$`);
    await schema.prisma.$executeRawUnsafe(`
      CREATE TRIGGER refuse_expiry BEFORE UPDATE ON orders FOR EACH ROW
      WHEN (OLD.id = '${refused}'::uuid) EXECUTE FUNCTION refuse_expiry()`);
    try {
      expect((await expiry.run()).expired).toBe(1);
      expect(await stateOf(refused)).toMatchObject({
        status: 'AWAITING_PAYMENT',
        payment: 'PENDING',
      });
      expect(await stateOf(other)).toMatchObject({ status: 'CANCELLED', payment: 'VOIDED' });
      expect(warn.mock.calls).toEqual([
        [
          expect.stringMatching(
            new RegExp(`^payment_expiry_skipped orderId=${refused} code=\\S+ error=\\w+$`),
          ),
        ],
      ]);
      expect(JSON.stringify(warn.mock.calls)).not.toContain('injected failure');
    } finally {
      warn.mockRestore();
      await schema.prisma.$executeRawUnsafe('DROP TRIGGER refuse_expiry ON orders');
      await schema.prisma.$executeRawUnsafe('DROP FUNCTION refuse_expiry()');
    }
    expect((await expiry.run()).expired).toBe(1);
    expect(await stateOf(refused)).toMatchObject({ status: 'CANCELLED', payment: 'VOIDED' });
  });

  it('counts a cancel that committed even when its order is deleted as it commits', async () => {
    const id = await orderAged(20);
    await schema.prisma.$executeRawUnsafe(`
      CREATE FUNCTION delete_on_commit() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN DELETE FROM orders WHERE id = NEW.id; RETURN NULL; END $$`);
    await schema.prisma.$executeRawUnsafe(`
      CREATE CONSTRAINT TRIGGER delete_on_commit AFTER UPDATE ON orders
      DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
      WHEN (NEW.id = '${id}'::uuid) EXECUTE FUNCTION delete_on_commit()`);
    try {
      expect((await expiry.run()).expired).toBe(1);
      expect(await schema.prisma.order.count({ where: { id } })).toBe(0);
    } finally {
      await schema.prisma.$executeRawUnsafe('DROP TRIGGER delete_on_commit ON orders');
      await schema.prisma.$executeRawUnsafe('DROP FUNCTION delete_on_commit()');
    }
  });

  it('cancels each order once when two runs overlap, and their counts add up', async () => {
    const ids = [await orderAged(22), await orderAged(21), await orderAged(20)];
    const results = await Promise.all([expiry.run(), expiry.run()]);
    expect(results[0].expired + results[1].expired).toBe(3);
    for (const id of ids)
      expect(await stateOf(id)).toMatchObject({
        status: 'CANCELLED',
        version: 1,
        payment: 'VOIDED',
      });
    expect(
      await schema.prisma.orderEvent.count({ where: { orderId: { in: ids }, to: 'CANCELLED' } }),
    ).toBe(3);
  });
});
