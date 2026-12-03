import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Actor } from '../../src/common/actor.js';
import { useTestSchema } from '../setup/test-schema.js';
import {
  cardOrder,
  cashOrder,
  expectProblem,
  orderOf,
  problemOf,
  startOrdersApp,
  type LineInput,
  type OrdersClient,
} from '../orders/orders-client.js';

describe('POST /payments/:orderId/simulate', () => {
  const schema = useTestSchema();
  let client: OrdersClient;
  let soup: LineInput;

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma);
    soup = {
      kind: 'PRODUCT',
      productId: (await client.productIds())['miso-soup'] ?? '',
      quantity: 1,
    };
  });

  afterAll(async () => {
    await client.app.close();
  });

  async function placed(owner: Actor, body = cardOrder([soup], 40_000)) {
    const reply = await client.place(owner, body);
    expect(reply.status).toBe(201);
    return orderOf(reply);
  }

  const stored = (id: string) =>
    schema.prisma.order.findUniqueOrThrow({
      where: { id },
      include: { events: { orderBy: { createdAt: 'asc' } }, payment: true },
    });

  it('places a card order of one miso-soup as AWAITING_PAYMENT with a PENDING payment of 40,000', async () => {
    const order = await placed(await client.user());
    expect(order).toMatchObject({
      status: 'AWAITING_PAYMENT',
      paymentMethod: 'SIMULATED_CARD',
      paymentStatus: 'PENDING',
      totalVnd: 40_000,
    });
    expect(order.events).toMatchObject([{ from: null, to: 'AWAITING_PAYMENT', by: 'system' }]);
    expect((await stored(order.id)).payment).toMatchObject({
      status: 'PENDING',
      amountVnd: 40_000,
    });
  });

  it('pays on succeed: 200, PLACED, SUCCEEDED, and the event AWAITING_PAYMENT → PLACED by system', async () => {
    const owner = await client.user();
    const reply = await client.simulate(owner, (await placed(owner)).id, 'succeed');
    expect(reply.status).toBe(200);
    const order = orderOf(reply);
    expect(order).toMatchObject({ status: 'PLACED', paymentStatus: 'SUCCEEDED' });
    expect(order.events.at(-1)).toMatchObject({
      from: 'AWAITING_PAYMENT',
      to: 'PLACED',
      by: 'system',
      reason: null,
    });
    expect(await stored(order.id)).toMatchObject({ version: 1, payment: { status: 'SUCCEEDED' } });
  });

  it('gives CANCELLED and FAILED on a decline, with the event by system', async () => {
    const owner = await client.user();
    const reply = await client.simulate(owner, (await placed(owner)).id, 'decline');
    expect(reply.status).toBe(200);
    expect(orderOf(reply)).toMatchObject({ status: 'CANCELLED', paymentStatus: 'FAILED' });
    expect(orderOf(reply).events.at(-1)).toMatchObject({
      from: 'AWAITING_PAYMENT',
      to: 'CANCELLED',
      by: 'system',
    });
  });

  it('simulating someone else’s order returns 404 and leaves its order, events and payment as they were [v1:S3]', async () => {
    const owner = await client.user();
    const order = await placed(owner);
    const before = await stored(order.id);
    for (const caller of [await client.user(), await client.user('ADMIN')])
      for (const outcome of ['succeed', 'decline'])
        expectProblem(await client.simulate(caller, order.id, outcome), 404, 'NOT_FOUND');
    expect(await stored(order.id)).toEqual(before);
  });

  it.each([
    ['a second succeed', ['succeed'], 'succeed'],
    ['a succeed after a decline', ['decline'], 'succeed'],
    ['a decline after a decline', ['decline'], 'decline'],
    ['a decline after a succeed', ['succeed'], 'decline'],
  ])('refuses %s with 409 ORDER_INVALID_TRANSITION', async (_name, earlier, outcome) => {
    const owner = await client.user();
    const { id } = await placed(owner);
    for (const first of earlier) expect((await client.simulate(owner, id, first)).status).toBe(200);
    const before = await stored(id);
    expectProblem(await client.simulate(owner, id, outcome), 409, 'ORDER_INVALID_TRANSITION');
    expect(await stored(id)).toEqual(before);
  });

  it('refuses the caller’s cash order with 409 ORDER_INVALID_TRANSITION', async () => {
    const owner = await client.user();
    const { id } = await placed(owner, cashOrder([soup], 40_000));
    for (const outcome of ['succeed', 'decline'])
      expectProblem(await client.simulate(owner, id, outcome), 409, 'ORDER_INVALID_TRANSITION');
    expect(await stored(id)).toMatchObject({ status: 'PLACED', payment: { status: 'PENDING' } });
  });

  it('refuses a card order its owner cancelled (CANCELLED, VOIDED) with 409 ORDER_INVALID_TRANSITION', async () => {
    const owner = await client.user();
    const { id } = await placed(owner);
    const cancelled = await client.cancel(owner, id);
    expect(orderOf(cancelled)).toMatchObject({ status: 'CANCELLED', paymentStatus: 'VOIDED' });
    expect(orderOf(cancelled).events.at(-1)).toMatchObject({ by: 'owner', to: 'CANCELLED' });
    expectProblem(await client.simulate(owner, id, 'succeed'), 409, 'ORDER_INVALID_TRANSITION');
    expect(await stored(id)).toMatchObject({ status: 'CANCELLED', payment: { status: 'VOIDED' } });
  });

  it('lets one of two concurrent succeeds win: one 200, one 409, one PLACED event', async () => {
    const owner = await client.user();
    const { id } = await placed(owner);
    const replies = await Promise.all([
      client.simulate(owner, id, 'succeed'),
      client.simulate(owner, id, 'succeed'),
    ]);
    expect(replies.map((reply) => reply.status).sort()).toEqual([200, 409]);
    const lost = replies.find((reply) => reply.status === 409);
    expect(['ORDER_CONFLICT', 'ORDER_INVALID_TRANSITION']).toContain(lost && problemOf(lost).code);
    expect(await stored(id)).toMatchObject({ version: 1, payment: { status: 'SUCCEEDED' } });
    expect(await schema.prisma.orderEvent.count({ where: { orderId: id, to: 'PLACED' } })).toBe(1);
  });

  it.each([
    ['an outcome of "refund"', '', { outcome: 'refund' }, 'outcome'],
    ['an unknown key', '', { outcome: 'succeed', tip: 5_000 }, 'tip'],
    ['no outcome', '', {}, 'outcome'],
    ['an id that is not a UUID', 'not-a-uuid', { outcome: 'succeed' }, 'orderId'],
  ])('refuses %s with 400 VALIDATION_FAILED', async (_name, badId, body, path) => {
    const owner = await client.user();
    const { id } = await placed(owner);
    const reply = await client.call('POST', `/payments/${badId || id}/simulate`, {
      actor: owner,
      body,
    });
    expect(expectProblem(reply, 400, 'VALIDATION_FAILED').errors?.map((e) => e.path)).toContain(
      path,
    );
    expect(await stored(id)).toMatchObject({ status: 'AWAITING_PAYMENT', version: 0 });
  });

  it('is listed in /api/docs with a 200 response and the policy owner(order)', async () => {
    const reply = await fetch(`${new URL(client.baseUrl).origin}/api/docs`);
    const document = (await reply.json()) as {
      paths: Record<string, Record<string, { 'x-policy': string; responses: object }>>;
    };
    const operation = document.paths['/api/v1/payments/{orderId}/simulate']?.post;
    expect(operation?.['x-policy']).toBe('owner(order)');
    expect(operation?.responses).toHaveProperty('200');
    expect(operation?.responses).not.toHaveProperty('201');
  });
});
