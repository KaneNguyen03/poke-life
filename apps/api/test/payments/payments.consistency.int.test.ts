import type { OrderStatus, PaymentMethod, PaymentStatus } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Actor } from '../../src/common/actor.js';
import { useTestSchema } from '../setup/test-schema.js';
import {
  cardOrder,
  cashOrder,
  expectProblem,
  insertOrder,
  orderOf,
  startOrdersApp,
  type LineInput,
  type OrdersClient,
} from '../orders/orders-client.js';

describe('payments.consistency: card order in PLACED or later ⇒ payment SUCCEEDED, or REFUNDED after a cancel', () => {
  const schema = useTestSchema();
  let client: OrdersClient;
  let soup: LineInput;
  let productId: string;
  let admin: Actor;

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma);
    productId = (await client.productIds())['miso-soup'] ?? '';
    soup = { kind: 'PRODUCT', productId, quantity: 1 };
    admin = await client.user('ADMIN');
  });

  afterAll(async () => {
    await client.app.close();
  });

  async function paidCardOrder(owner: Actor): Promise<string> {
    const { id } = orderOf(await client.place(owner, cardOrder([soup], 40_000)));
    expect(orderOf(await client.simulate(owner, id, 'succeed')).paymentStatus).toBe('SUCCEEDED');
    return id;
  }

  async function adminMoves(id: string, to: string, reason?: string) {
    const reply = await client.transition(admin, id, reason ? { to, reason } : { to });
    expect(reply.status).toBe(200);
    return orderOf(reply);
  }

  it('keeps a paid card order SUCCEEDED through PREPARING, OUT_FOR_DELIVERY and DELIVERED', async () => {
    const id = await paidCardOrder(await client.user());
    const seen = [];
    for (const to of ['PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED']) {
      const order = await adminMoves(id, to);
      seen.push([order.status, order.paymentStatus]);
    }
    expect(seen).toEqual([
      ['PREPARING', 'SUCCEEDED'],
      ['OUT_FOR_DELIVERY', 'SUCCEEDED'],
      ['DELIVERED', 'SUCCEEDED'],
    ]);
  });

  it.each([
    ['PLACED, by its owner', [], 'owner'],
    ['PREPARING, by the admin', ['PREPARING'], 'admin'],
    ['OUT_FOR_DELIVERY, by the admin with a reason', ['PREPARING', 'OUT_FOR_DELIVERY'], 'admin'],
  ])('refunds a paid card order cancelled from %s', async (_name, stages, by) => {
    const owner = await client.user();
    const id = await paidCardOrder(owner);
    for (const to of stages) await adminMoves(id, to);
    const cancelled =
      by === 'owner'
        ? orderOf(await client.cancel(owner, id))
        : await adminMoves(id, 'CANCELLED', 'Delivery failed');
    expect(cancelled).toMatchObject({ status: 'CANCELLED', paymentStatus: 'REFUNDED' });
    expect(cancelled.events.at(-1)).toMatchObject({ to: 'CANCELLED', by });
  });

  it('voids a cash order its owner cancels, and marks one the admin delivers SUCCEEDED', async () => {
    const owner = await client.user();
    const cancelled = orderOf(await client.place(owner, cashOrder([soup], 40_000)));
    expect(orderOf(await client.cancel(owner, cancelled.id)).paymentStatus).toBe('VOIDED');
    const delivered = orderOf(await client.place(owner, cashOrder([soup], 40_000)));
    const seen = [];
    for (const to of ['PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'])
      seen.push((await adminMoves(delivered.id, to)).paymentStatus);
    expect(seen).toEqual(['PENDING', 'PENDING', 'SUCCEEDED']);
  });

  it.each<[string, OrderStatus, { method: PaymentMethod; status: PaymentStatus } | null, string]>([
    [
      'a card order in PLACED whose payment is PENDING',
      'PLACED',
      cardPayment('PENDING'),
      'PREPARING',
    ],
    ['an order with no payment', 'PLACED', null, 'PREPARING'],
    [
      'a card order whose payment already FAILED',
      'AWAITING_PAYMENT',
      cardPayment('FAILED'),
      'CANCELLED',
    ],
  ])(
    'refuses to move %s with 500 INTERNAL and writes nothing',
    async (_name, status, payment, to) => {
      const owner = await client.user();
      const id = await insertOrder(schema.prisma, {
        userId: owner.userId,
        sandboxId: null,
        status,
        productId,
        payment: payment ?? cardPayment('PENDING'),
      });
      if (!payment) await schema.prisma.payment.delete({ where: { orderId: id } });
      const snapshot = () =>
        schema.prisma.order.findUniqueOrThrow({
          where: { id },
          include: { events: true, payment: true },
        });
      const before = await snapshot();
      const reply =
        to === 'CANCELLED'
          ? await client.cancel(owner, id)
          : await client.transition(admin, id, { to });
      expectProblem(reply, 500, 'INTERNAL');
      expect(await snapshot()).toEqual(before);
      expect(before).toMatchObject({
        status,
        version: 0,
        payment: payment && { status: payment.status },
      });
    },
  );
});

function cardPayment(status: PaymentStatus) {
  return { method: 'SIMULATED_CARD', status } as const;
}
