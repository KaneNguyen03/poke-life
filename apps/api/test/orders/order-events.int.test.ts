import { randomUUID } from 'node:crypto';
import type { OrderStatusView } from '@poke-life/contracts';
import { Logger } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Actor } from '../../src/common/actor.js';
import { OrderEvents, type OrderStatusChanged } from '../../src/common/order-events.js';
import { Clock } from '../../src/modules/auth/clock.js';
import { PaymentExpiry } from '../../src/modules/payments/payment-expiry.js';
import { PaymentExpiryScheduler } from '../../src/modules/payments/payment-expiry.scheduler.js';
import { ManualClock } from '../setup/demo-client.js';
import { useTestSchema } from '../setup/test-schema.js';
import {
  cardOrder,
  cashOrder,
  orderOf,
  startOrdersApp,
  type OrdersClient,
} from './orders-client.js';

const MINUTE = 60_000;
const SOUP_TOTAL_VND = 40_000;

interface Published {
  change: OrderStatusChanged;
  stored: Promise<{ status: OrderStatusView } | null>;
}

describe('order status events', () => {
  const schema = useTestSchema();
  const clock = new ManualClock();
  const published: Published[] = [];
  let client: OrdersClient;
  let soup: { kind: 'PRODUCT'; productId: string; quantity: number };
  let customer: Actor;
  let admin: Actor;

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma, {
      overrides: [
        { provide: Clock, useValue: clock },
        { provide: PaymentExpiryScheduler, useValue: {} },
      ],
    });
    soup = {
      kind: 'PRODUCT',
      productId: (await client.productIds())['miso-soup'] ?? '',
      quantity: 1,
    };
    customer = await client.user('CUSTOMER');
    admin = await client.user('ADMIN');
    client.app.get(OrderEvents).subscribe((change) => {
      published.push({
        change,
        stored: schema.prisma.order
          .findUnique({ where: { id: change.orderId }, select: { status: true } })
          .then((row) => row),
      });
    });
  });

  beforeEach(() => {
    clock.ms = Date.now();
    published.splice(0);
  });

  afterAll(async () => {
    await client.app.close();
  });

  async function placeCash(): Promise<string> {
    const id = orderOf(await client.place(customer, cashOrder([soup], SOUP_TOTAL_VND))).id;
    published.splice(0);
    return id;
  }

  async function exactlyOne(
    orderId: string,
    from: OrderStatusView | null,
    to: OrderStatusView,
    owner: Actor = customer,
  ): Promise<void> {
    expect(published.map(({ change }) => ({ ...change, at: change.at instanceof Date }))).toEqual([
      { orderId, userId: owner.userId, sandboxId: owner.sandboxId, from, to, at: true },
    ]);
    const [only] = published;
    expect(await only?.stored).toEqual({ status: to });
    const recorded = await schema.prisma.orderEvent.findFirstOrThrow({ where: { orderId, to } });
    expect(only?.change.at).toEqual(recorded.createdAt);
  }

  it('a new order publishes one event from null, after its commit; its idempotent replay publishes none', async () => {
    const sandbox = randomUUID();
    await schema.prisma.sandbox.create({
      data: { id: sandbox, ipHash: 'test', expiresAt: new Date(Date.now() + 24 * 60 * MINUTE) },
    });
    const guest = await client.user('CUSTOMER', sandbox);
    const key = randomUUID();
    const first = await client.place(guest, cashOrder([soup], SOUP_TOTAL_VND), key);
    expect(first.status).toBe(201);
    await exactlyOne(orderOf(first).id, null, 'PLACED', guest);

    published.splice(0);
    const replay = await client.place(guest, cashOrder([soup], SOUP_TOTAL_VND), key);
    expect(replay.status).toBe(200);
    expect(published).toEqual([]);
  });

  it('a customer cancel publishes one event; the refused second cancel publishes none', async () => {
    const id = await placeCash();
    expect((await client.cancel(customer, id)).status).toBe(200);
    await exactlyOne(id, 'PLACED', 'CANCELLED');

    published.splice(0);
    expect((await client.cancel(customer, id)).status).toBe(409);
    expect(published).toEqual([]);
  });

  it('an admin transition publishes one event', async () => {
    const id = await placeCash();
    expect((await client.transition(admin, id, { to: 'PREPARING' })).status).toBe(200);
    await exactlyOne(id, 'PLACED', 'PREPARING');
  });

  it('a simulated payment publishes one event', async () => {
    const placed = await client.place(customer, cardOrder([soup], SOUP_TOTAL_VND));
    const id = orderOf(placed).id;
    await exactlyOne(id, null, 'AWAITING_PAYMENT');
    published.splice(0);
    expect((await client.simulate(customer, id, 'succeed')).status).toBe(200);
    await exactlyOne(id, 'AWAITING_PAYMENT', 'PLACED');
  });

  it('the payment expiry job publishes one event per order it cancels', async () => {
    const id = orderOf(await client.place(customer, cardOrder([soup], SOUP_TOTAL_VND))).id;
    published.splice(0);
    clock.ms += 16 * MINUTE;
    expect((await client.app.get(PaymentExpiry).run()).expired).toBe(1);
    await exactlyOne(id, 'AWAITING_PAYMENT', 'CANCELLED');
  });

  async function failingAtCommit(on: 'INSERT' | 'UPDATE', when: string, run: () => Promise<void>) {
    await schema.prisma.$executeRawUnsafe(`
      CREATE FUNCTION refuse_at_commit() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'injected failure at commit'; END $$`);
    await schema.prisma.$executeRawUnsafe(`
      CREATE CONSTRAINT TRIGGER refuse_at_commit AFTER ${on} ON orders
      DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
      WHEN (${when}) EXECUTE FUNCTION refuse_at_commit()`);
    try {
      await run();
    } finally {
      await schema.prisma.$executeRawUnsafe('DROP TRIGGER refuse_at_commit ON orders');
      await schema.prisma.$executeRawUnsafe('DROP FUNCTION refuse_at_commit()');
    }
  }

  it('a transition whose transaction rolls back at commit publishes nothing', async () => {
    const id = await placeCash();
    await failingAtCommit('UPDATE', `NEW.id = '${id}'::uuid`, async () => {
      expect((await client.transition(admin, id, { to: 'PREPARING' })).status).toBe(500);
      expect((await schema.prisma.order.findUniqueOrThrow({ where: { id } })).status).toBe(
        'PLACED',
      );
      expect(published).toEqual([]);
    });
  });

  it('a new order whose transaction rolls back at commit publishes nothing', async () => {
    const buyer = await client.user('CUSTOMER');
    await failingAtCommit('INSERT', `NEW.user_id = '${buyer.userId}'::uuid`, async () => {
      expect((await client.place(buyer, cashOrder([soup], SOUP_TOTAL_VND))).status).toBe(500);
      expect(await schema.prisma.order.count({ where: { userId: buyer.userId } })).toBe(0);
      expect(published).toEqual([]);
    });
  });

  it('a subscriber that throws is logged, fails neither the committed request nor the next event, and still gets that event', async () => {
    const events = client.app.get(OrderEvents);
    const reached: string[] = [];
    const after: string[] = [];
    let throwNext = true;
    const stopThrowing = events.subscribe((change) => {
      reached.push(change.to);
      if (!throwNext) return;
      throwNext = false;
      throw new Error('injected subscriber failure');
    });
    const stopAfter = events.subscribe((change) => {
      after.push(change.to);
    });
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    try {
      const placed = await client.place(customer, cashOrder([soup], SOUP_TOTAL_VND));
      expect(placed.status).toBe(201);
      const id = orderOf(placed).id;
      expect((await schema.prisma.order.findUniqueOrThrow({ where: { id } })).status).toBe(
        'PLACED',
      );
      expect(logged).toHaveBeenCalledWith(
        `order.status_changed handler failed for order ${id}`,
        expect.stringContaining('injected subscriber failure'),
      );
      expect((await client.cancel(customer, id)).status).toBe(200);
      expect([reached, after]).toEqual([
        ['PLACED', 'CANCELLED'],
        ['PLACED', 'CANCELLED'],
      ]);
      expect(published.map(({ change }) => change.to)).toEqual(['PLACED', 'CANCELLED']);
    } finally {
      stopThrowing();
      stopAfter();
      logged.mockRestore();
    }
  });

  it('a subscriber whose promise rejects is logged, fails neither the committed request nor the next event, and still gets that event; a stopped one gets nothing more', async () => {
    const events = client.app.get(OrderEvents);
    const reached: string[] = [];
    const after: string[] = [];
    let rejectNext = true;
    const stopRejecting = events.subscribe(async (change) => {
      await Promise.resolve();
      reached.push(change.to);
      if (!rejectNext) return;
      rejectNext = false;
      throw new Error('injected async subscriber failure');
    });
    const stopAfter = events.subscribe((change) => {
      after.push(change.to);
    });
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    try {
      const placed = await client.place(customer, cashOrder([soup], SOUP_TOTAL_VND));
      expect(placed.status).toBe(201);
      const id = orderOf(placed).id;
      expect((await schema.prisma.order.findUniqueOrThrow({ where: { id } })).status).toBe(
        'PLACED',
      );
      await vi.waitFor(() => {
        expect(logged).toHaveBeenCalledWith(
          `order.status_changed handler failed for order ${id}`,
          expect.stringContaining('injected async subscriber failure'),
        );
      });
      expect((await client.cancel(customer, id)).status).toBe(200);
      await vi.waitFor(() => {
        expect([reached, after]).toEqual([
          ['PLACED', 'CANCELLED'],
          ['PLACED', 'CANCELLED'],
        ]);
      });

      stopRejecting();
      expect((await client.place(customer, cashOrder([soup], SOUP_TOTAL_VND))).status).toBe(201);
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect([reached, after]).toEqual([
        ['PLACED', 'CANCELLED'],
        ['PLACED', 'CANCELLED', 'PLACED'],
      ]);
    } finally {
      stopRejecting();
      stopAfter();
      logged.mockRestore();
    }
  });
});
