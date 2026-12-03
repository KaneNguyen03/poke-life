import { randomUUID } from 'node:crypto';
import {
  orderSchema,
  sandboxSessionResponseSchema,
  sessionResponseSchema,
} from '@poke-life/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Actor } from '../../src/common/actor.js';
import { Clock } from '../../src/modules/auth/clock.js';
import { SandboxCleanup } from '../../src/modules/demo/sandbox-cleanup.js';
import { SEED_SANDBOX_ID } from '../../src/modules/demo/sandbox.constants.js';
import { PaymentExpiry } from '../../src/modules/payments/payment-expiry.js';
import { PaymentExpiryScheduler } from '../../src/modules/payments/payment-expiry.scheduler.js';
import { DemoClient, ManualClock, ORIGIN } from '../setup/demo-client.js';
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
  type Reply,
} from './orders-client.js';

const MINUTE = 60_000;
const idsOf = (reply: Reply) =>
  orderSchema
    .array()
    .parse(reply.body)
    .map((order) => order.id);

describe('sandbox.scope and order ownership', () => {
  const schema = useTestSchema();
  let client: OrdersClient;
  let soup: LineInput;
  let planBowl: LineInput;
  let productId: string;
  const sandbox1 = randomUUID();
  const sandbox2 = randomUUID();
  const clock = new ManualClock();

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma, {
      env: { TRUSTED_PROXY_IPS: ['127.0.0.1'], REGISTRATION_ENABLED: false, WEB_ORIGINS: [ORIGIN] },
      overrides: [
        { provide: Clock, useValue: clock },
        { provide: PaymentExpiryScheduler, useValue: {} },
      ],
    });
    productId = (await client.productIds())['miso-soup'] ?? '';
    soup = { kind: 'PRODUCT', productId, quantity: 1 };
    const ingredient = await client.ingredientIds();
    planBowl = {
      kind: 'CUSTOM_BOWL',
      selection: [
        { ingredientId: ingredient.rice ?? '', portions: 1 },
        { ingredientId: ingredient.salmon ?? '', portions: 2 },
        { ingredientId: ingredient.edamame ?? '', portions: 1 },
        { ingredientId: ingredient.shoyu ?? '', portions: 1 },
      ],
      quantity: 1,
    };
    const tomorrow = new Date(clock.ms + 24 * 60 * MINUTE);
    await schema.prisma.sandbox.createMany({
      data: [
        { id: sandbox1, ipHash: 'test', expiresAt: tomorrow },
        { id: sandbox2, ipHash: 'test', expiresAt: tomorrow },
      ],
    });
  });

  afterAll(async () => {
    await client.app.close();
  });

  const orderFor = (owner: Actor) =>
    insertOrder(schema.prisma, {
      userId: owner.userId,
      sandboxId: owner.sandboxId,
      status: 'PLACED',
      productId,
    });

  it('gives customer B 404 reading or cancelling customer A’s order, and leaves it out of B’s list', async () => {
    const a = await client.user();
    const b = await client.user();
    const placed = orderOf(await client.place(a, cashOrder([soup], 40_000)));

    expectProblem(await client.order(b, placed.id), 404, 'NOT_FOUND');
    expectProblem(await client.cancel(b, placed.id), 404, 'NOT_FOUND');
    expect(idsOf(await client.call('GET', '/orders', { actor: b }))).toEqual([]);
    expect(idsOf(await client.call('GET', '/orders', { actor: a }))).toEqual([placed.id]);
    expect(orderOf(await client.order(a, placed.id)).status).toBe('PLACED');
  });

  it('shows a sandbox admin its own and the seed sandbox’s orders, never another sandbox’s; the real admin sees all', async () => {
    const realOrder = await orderFor(await client.user());
    const order1 = await orderFor(await client.user('CUSTOMER', sandbox1));
    const order2 = await orderFor(await client.user('CUSTOMER', sandbox2));
    const seedOrder = await orderFor(await client.user('CUSTOMER', SEED_SANDBOX_ID));

    const admin2 = await client.user('ADMIN', sandbox2);
    const seen2 = idsOf(await client.adminOrders(admin2));
    expect(seen2).toEqual(expect.arrayContaining([order2, seedOrder]));
    expect(seen2).not.toContain(order1);
    expect(seen2).not.toContain(realOrder);
    const sandboxes = await schema.prisma.order.findMany({
      where: { id: { in: seen2 } },
      select: { sandboxId: true },
    });
    expect(new Set(sandboxes.map((row) => row.sandboxId))).toEqual(
      new Set([sandbox2, SEED_SANDBOX_ID]),
    );

    const real = idsOf(await client.adminOrders(await client.user('ADMIN')));
    expect(real).toEqual(expect.arrayContaining([realOrder, order1, order2, seedOrder]));
  });

  it('refuses a sandbox admin a seed sandbox order with 403 DEMO_READ_ONLY and leaves it as it was', async () => {
    const seedOrder = await orderFor(await client.user('CUSTOMER', SEED_SANDBOX_ID));
    const admin1 = await client.user('ADMIN', sandbox1);
    for (const to of ['PREPARING', 'CANCELLED'])
      expectProblem(await client.transition(admin1, seedOrder, { to }), 403, 'DEMO_READ_ONLY');
    expect(await schema.prisma.order.findUniqueOrThrow({ where: { id: seedOrder } })).toMatchObject(
      { status: 'PLACED', version: 0 },
    );
    expect(await schema.prisma.orderEvent.count({ where: { orderId: seedOrder } })).toBe(1);
  });

  it('files an order under the user row’s sandbox even when the token names none', async () => {
    const guest = await client.user('CUSTOMER', sandbox1);
    const tokenWithoutSandbox = client.token({ ...guest, sandboxId: null });
    const reply = await client.call('POST', '/orders', {
      token: tokenWithoutSandbox,
      body: cashOrder([soup], 40_000),
      headers: { 'idempotency-key': randomUUID() },
    });
    expect(reply.status).toBe(201);
    const stored = await schema.prisma.order.findUniqueOrThrow({
      where: { id: orderOf(reply).id },
    });
    expect(stored.sandboxId).toBe(sandbox1);
  });

  async function demoVisitor(ip: string) {
    const demo = new DemoClient(client.baseUrl);
    const created = await demo.createSandbox(ip);
    const session = sandboxSessionResponseSchema.parse(created.body);
    expect((await demo.adminSession(ip, session.accessToken, created.jar)).status).toBe(204);
    const adminSession = sessionResponseSchema.parse(
      await (await demo.refresh(ip, 'admin', created.jar)).json(),
    );
    return {
      sandboxId: session.sandbox.id,
      userIds: [session.user.id, adminSession.user.id],
      customer: { token: session.accessToken },
      admin: { token: adminSession.accessToken },
    };
  }

  async function placeAs(
    caller: { token: string },
    lines: LineInput[],
    total: number,
    order = cashOrder,
  ) {
    const reply = await client.call('POST', '/orders', {
      ...caller,
      body: order(lines, total),
      headers: { 'idempotency-key': randomUUID() },
    });
    expect(reply.status).toBe(201);
    return orderOf(reply);
  }

  async function moveToPreparing(admin: { token: string }, orderId: string) {
    const reply = await client.call('POST', `/admin/orders/${orderId}/transition`, {
      ...admin,
      body: { to: 'PREPARING' },
    });
    expect(reply.status).toBe(200);
  }

  const footprint = async (sandboxId: string, userIds: string[]) => ({
    sandbox: await schema.prisma.sandbox.count({ where: { id: sandboxId } }),
    users: await schema.prisma.user.count({ where: { id: { in: userIds } } }),
    ...(await client.rowCounts({ userId: { in: userIds } })),
  });

  it('removes every row a demo visitor wrote through the order routes, custom bowl included, and leaves another sandbox and the seed sandbox alone', async () => {
    const visitor = await demoVisitor('203.0.113.7');
    const cooked = await placeAs(visitor.customer, [planBowl, soup], 185_000);
    await moveToPreparing(visitor.admin, cooked.id);
    const cancelled = await placeAs(visitor.customer, [soup], 40_000);
    const cancel = await client.call('POST', `/orders/${cancelled.id}/cancel`, visitor.customer);
    expect(cancel.status).toBe(200);

    const neighbour = await demoVisitor('203.0.113.8');
    const kept = await placeAs(neighbour.customer, [planBowl, soup], 185_000);
    await moveToPreparing(neighbour.admin, kept.id);
    const seedGuest = await client.user('CUSTOMER', SEED_SANDBOX_ID);
    await placeAs({ token: client.token(seedGuest) }, [planBowl, soup], 185_000);

    const visitorOrderIds = [cooked.id, cancelled.id];
    const stored = await schema.prisma.order.findMany({
      where: { id: { in: [...visitorOrderIds, kept.id] } },
      select: { id: true, sandboxId: true },
    });
    expect(new Map(stored.map((order) => [order.id, order.sandboxId]))).toEqual(
      new Map([
        [cooked.id, visitor.sandboxId],
        [cancelled.id, visitor.sandboxId],
        [kept.id, neighbour.sandboxId],
      ]),
    );
    const visitorLineIds = (
      await schema.prisma.orderLine.findMany({
        where: { orderId: { in: visitorOrderIds } },
        select: { id: true },
      })
    ).map((line) => line.id);
    expect(await footprint(visitor.sandboxId, visitor.userIds)).toEqual({
      sandbox: 1,
      users: 2,
      orders: 2,
      lines: 3,
      ingredients: 4,
      events: 4,
      payments: 2,
    });
    const neighbourBefore = await footprint(neighbour.sandboxId, neighbour.userIds);
    expect(neighbourBefore).toEqual({
      sandbox: 1,
      users: 2,
      orders: 1,
      lines: 2,
      ingredients: 4,
      events: 2,
      payments: 1,
    });
    const seedBefore = await footprint(SEED_SANDBOX_ID, [seedGuest.userId]);
    expect(seedBefore).toEqual({
      sandbox: 1,
      users: 1,
      orders: 1,
      lines: 2,
      ingredients: 4,
      events: 1,
      payments: 1,
    });

    await schema.prisma.sandbox.update({
      where: { id: visitor.sandboxId },
      data: { expiresAt: new Date(clock.ms - 20 * MINUTE) },
    });
    expect((await client.app.get(SandboxCleanup).run()).deleted).toBe(1);

    expect(await footprint(visitor.sandboxId, visitor.userIds)).toEqual({
      sandbox: 0,
      users: 0,
      orders: 0,
      lines: 0,
      ingredients: 0,
      events: 0,
      payments: 0,
    });
    const byVisitorOrder = { orderId: { in: visitorOrderIds } };
    expect({
      orders: await schema.prisma.order.count({ where: { id: { in: visitorOrderIds } } }),
      lines: await schema.prisma.orderLine.count({ where: byVisitorOrder }),
      ingredients: await schema.prisma.orderLineIngredient.count({
        where: { orderLineId: { in: visitorLineIds } },
      }),
      events: await schema.prisma.orderEvent.count({ where: byVisitorOrder }),
      payments: await schema.prisma.payment.count({ where: byVisitorOrder }),
    }).toEqual({ orders: 0, lines: 0, ingredients: 0, events: 0, payments: 0 });
    expect(await footprint(neighbour.sandboxId, neighbour.userIds)).toEqual(neighbourBefore);
    expect(await footprint(SEED_SANDBOX_ID, [seedGuest.userId])).toEqual(seedBefore);
  });

  it('removes every row of a demo visitor’s card orders, paid and refunded, declined, cancelled and expired, and leaves a neighbour’s', async () => {
    const visitor = await demoVisitor('203.0.113.9');
    const pay = async (id: string, outcome: string) =>
      orderOf(
        await client.call('POST', `/payments/${id}/simulate`, {
          ...visitor.customer,
          body: { outcome },
        }),
      );
    const card = () => placeAs(visitor.customer, [soup], 40_000, cardOrder);

    const refunded = await card();
    expect((await pay(refunded.id, 'succeed')).paymentStatus).toBe('SUCCEEDED');
    await moveToPreparing(visitor.admin, refunded.id);
    const refund = await client.call('POST', `/admin/orders/${refunded.id}/transition`, {
      ...visitor.admin,
      body: { to: 'CANCELLED' },
    });
    expect(orderOf(refund).paymentStatus).toBe('REFUNDED');
    const declined = await card();
    expect((await pay(declined.id, 'decline')).paymentStatus).toBe('FAILED');
    const cancelled = await card();
    const cancel = await client.call('POST', `/orders/${cancelled.id}/cancel`, visitor.customer);
    expect(orderOf(cancel).paymentStatus).toBe('VOIDED');
    const expired = await card();
    await schema.prisma.order.update({
      where: { id: expired.id },
      data: { createdAt: new Date(clock.ms - 16 * MINUTE) },
    });
    expect((await client.app.get(PaymentExpiry).run()).expired).toBe(1);
    const stored = await schema.prisma.payment.findUniqueOrThrow({
      where: { orderId: expired.id },
    });
    expect(stored.status).toBe('VOIDED');

    const neighbour = await demoVisitor('203.0.113.10');
    const kept = await placeAs(neighbour.customer, [soup], 40_000, cardOrder);
    const paid = await client.call('POST', `/payments/${kept.id}/simulate`, {
      ...neighbour.customer,
      body: { outcome: 'succeed' },
    });
    expect(orderOf(paid).paymentStatus).toBe('SUCCEEDED');

    expect(await footprint(visitor.sandboxId, visitor.userIds)).toEqual({
      sandbox: 1,
      users: 2,
      orders: 4,
      lines: 4,
      ingredients: 0,
      events: 10,
      payments: 4,
    });
    const neighbourBefore = await footprint(neighbour.sandboxId, neighbour.userIds);
    expect(neighbourBefore).toEqual({
      sandbox: 1,
      users: 2,
      orders: 1,
      lines: 1,
      ingredients: 0,
      events: 2,
      payments: 1,
    });

    await schema.prisma.sandbox.update({
      where: { id: visitor.sandboxId },
      data: { expiresAt: new Date(clock.ms - 20 * MINUTE) },
    });
    expect((await client.app.get(SandboxCleanup).run()).deleted).toBe(1);
    expect(await footprint(visitor.sandboxId, visitor.userIds)).toEqual({
      sandbox: 0,
      users: 0,
      orders: 0,
      lines: 0,
      ingredients: 0,
      events: 0,
      payments: 0,
    });
    const byOrder = { orderId: { in: [refunded.id, declined.id, cancelled.id, expired.id] } };
    expect({
      orders: await schema.prisma.order.count({ where: { id: byOrder.orderId } }),
      events: await schema.prisma.orderEvent.count({ where: byOrder }),
      payments: await schema.prisma.payment.count({ where: byOrder }),
    }).toEqual({ orders: 0, events: 0, payments: 0 });
    expect(await footprint(neighbour.sandboxId, neighbour.userIds)).toEqual(neighbourBefore);
  });

  it('lists newest first, pages by number and filters the admin list by status', async () => {
    const owner = await client.user();
    const ids = [await orderFor(owner), await orderFor(owner), await orderFor(owner)];
    const firstPage = await client.call('GET', '/orders?limit=2', { actor: owner });
    expect(idsOf(firstPage)).toEqual([ids[2], ids[1]]);
    const last = orderSchema.array().parse(firstPage.body).at(-1)?.number ?? 0;
    const secondPage = await client.call('GET', `/orders?limit=2&cursor=${last}`, { actor: owner });
    expect(idsOf(secondPage)).toEqual([ids[0]]);

    await client.cancel(owner, ids[0] ?? '');
    const admin = await client.user('ADMIN');
    const cancelled = orderSchema
      .array()
      .parse((await client.adminOrders(admin, '?status=CANCELLED')).body);
    expect(cancelled.map((order) => order.status)).toEqual(cancelled.map(() => 'CANCELLED'));
    expect(cancelled.map((order) => order.id)).toContain(ids[0]);

    for (const search of ['?limit=51', '?limit=0', '?status=LOST', '?cursor=abc'])
      expectProblem(await client.adminOrders(admin, search), 400, 'VALIDATION_FAILED');
  });
});
