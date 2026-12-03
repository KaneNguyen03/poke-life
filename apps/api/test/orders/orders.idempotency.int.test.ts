import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { useTestSchema } from '../setup/test-schema.js';
import {
  cardOrder,
  cashOrder,
  CONTACT,
  expectProblem,
  orderOf,
  startOrdersApp,
  type LineInput,
  type OrdersClient,
} from './orders-client.js';

describe('placing an order: idempotency, stale carts and bad input', () => {
  const schema = useTestSchema();
  let client: OrdersClient;
  let soup: (quantity?: number) => LineInput;
  const SOUP_TOTAL = 40_000;

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma);
    const product = await client.productIds();
    soup = (quantity = 1) => ({ kind: 'PRODUCT', productId: product['miso-soup'] ?? '', quantity });
  });

  afterAll(async () => {
    await client.app.close();
  });

  it('answers the same key and body with 201, then 200 and the same order, and writes one', async () => {
    const customer = await client.user();
    const key = randomUUID();
    const first = await client.place(customer, cashOrder([soup()], SOUP_TOTAL), key);
    const again = await client.place(customer, cashOrder([soup()], SOUP_TOTAL), key);
    expect([first.status, again.status]).toEqual([201, 200]);
    expect(orderOf(again)).toEqual(orderOf(first));
    expect(await client.rowCounts({ userId: customer.userId })).toEqual({
      orders: 1,
      lines: 1,
      ingredients: 0,
      events: 1,
      payments: 1,
    });
  });

  it('answers the same key with another body with 422 IDEMPOTENCY_KEY_REUSED', async () => {
    const customer = await client.user();
    const key = randomUUID();
    expect((await client.place(customer, cashOrder([soup()], SOUP_TOTAL), key)).status).toBe(201);
    const other = await client.place(customer, cashOrder([soup(2)], 65_000), key);
    expectProblem(other, 422, 'IDEMPOTENCY_KEY_REUSED');
    expect((await client.rowCounts({ userId: customer.userId })).orders).toBe(1);
  });

  it.each([
    ['contactName', { contactName: 'Another Customer' }],
    ['phone', { phone: '0911 111 111' }],
    ['address', { address: '2 Corrected Street, District 3' }],
    ['note', { note: 'Leave it at the door' }],
    ['note, removed', { note: undefined }],
    ['expectedTotalVnd', { expectedTotalVnd: 40_001 }],
    ['paymentMethod', { paymentMethod: 'SIMULATED_CARD' }],
  ])(
    'answers the same key with only %s changed with 422, and the unchanged body with 200',
    async (_field, change) => {
      const customer = await client.user();
      const key = randomUUID();
      const first = { ...cashOrder([soup()], SOUP_TOTAL), note: 'Ring twice' };
      const placed = await client.place(customer, first, key);
      expect(placed.status).toBe(201);

      expectProblem(
        await client.place(customer, { ...first, ...change }, key),
        422,
        'IDEMPOTENCY_KEY_REUSED',
      );
      const reordered = Object.fromEntries(Object.entries(first).reverse());
      const replay = await client.place(customer, reordered, key);
      expect(replay.status).toBe(200);
      expect(orderOf(replay).id).toBe(orderOf(placed).id);
      expect((await client.rowCounts({ userId: customer.userId })).orders).toBe(1);
    },
  );

  it('answers two concurrent requests with one key with one 201 and one 200, and one order', async () => {
    for (let round = 0; round < 3; round++) {
      const customer = await client.user();
      const key = randomUUID();
      const [first, second] = await Promise.all([
        client.place(customer, cashOrder([soup()], SOUP_TOTAL), key),
        client.place(customer, cashOrder([soup()], SOUP_TOTAL), key),
      ]);
      expect([first.status, second.status].sort()).toEqual([200, 201]);
      expect(orderOf(first).id).toBe(orderOf(second).id);
      expect((await client.rowCounts({ userId: customer.userId })).orders).toBe(1);
    }
  });

  it('replays an order after a price change, while a new key gets 409 CART_STALE with the new totals', async () => {
    const customer = await client.user();
    const key = randomUUID();
    expect((await client.place(customer, cashOrder([soup()], SOUP_TOTAL), key)).status).toBe(201);
    await schema.prisma.product.update({
      where: { slug: 'miso-soup' },
      data: { priceVnd: 27_000 },
    });
    try {
      const replay = await client.place(customer, cashOrder([soup()], SOUP_TOTAL), key);
      expect(replay.status).toBe(200);
      expect(orderOf(replay).totalVnd).toBe(40_000);

      const stale = await client.place(customer, cashOrder([soup()], SOUP_TOTAL));
      expect(expectProblem(stale, 409, 'CART_STALE').totals).toEqual({
        subtotalVnd: 27_000,
        deliveryFeeVnd: 15_000,
        totalVnd: 42_000,
        totalKcal: 40,
      });
    } finally {
      await schema.prisma.product.update({
        where: { slug: 'miso-soup' },
        data: { priceVnd: 25_000 },
      });
    }
  });

  it('answers a wrong expected total with 409 CART_STALE and its totals, writes nothing, then takes the right one', async () => {
    const customer = await client.user();
    const stale = await client.place(customer, cashOrder([soup(2)], 64_999));
    expect(expectProblem(stale, 409, 'CART_STALE').totals).toEqual({
      subtotalVnd: 50_000,
      deliveryFeeVnd: 15_000,
      totalVnd: 65_000,
      totalKcal: 80,
    });
    expect((await client.rowCounts({ userId: customer.userId })).orders).toBe(0);
    expect((await client.place(customer, cashOrder([soup(2)], 65_000))).status).toBe(201);
  });

  it.each([
    ['quantity 0', () => cashOrder([soup(0)], SOUP_TOTAL), 'lines.0.quantity'],
    ['quantity 21', () => cashOrder([soup(21)], SOUP_TOTAL), 'lines.0.quantity'],
    [
      '21 lines',
      () =>
        cashOrder(
          Array.from({ length: 21 }, () => soup()),
          0,
        ),
      'lines',
    ],
    ['no lines', () => cashOrder([], 15_000), 'lines'],
    ['an unknown key', () => ({ ...cashOrder([soup()], SOUP_TOTAL), coupon: 'FREE' }), 'coupon'],
    [
      'a blank name',
      () => ({ ...cashOrder([soup()], SOUP_TOTAL), contactName: ' ' }),
      'contactName',
    ],
    ['a bad phone', () => ({ ...cashOrder([soup()], SOUP_TOTAL), phone: 'call me' }), 'phone'],
    [
      'a NUL in the name',
      () => ({ ...cashOrder([soup()], SOUP_TOTAL), contactName: 'Lan\u0000' }),
      'contactName',
    ],
    [
      'a NUL in the address',
      () => ({ ...cashOrder([soup()], SOUP_TOTAL), address: '1 Street\u0000' }),
      'address',
    ],
    ['a NUL in the note', () => ({ ...cashOrder([soup()], SOUP_TOTAL), note: '\u0000' }), 'note'],
    ['a total above int4', () => cashOrder([soup()], 2_147_483_648), 'expectedTotalVnd'],
  ])('refuses %s with 400 VALIDATION_FAILED and writes nothing', async (_name, body, path) => {
    const customer = await client.user();
    const reply = await client.place(customer, body());
    expect(expectProblem(reply, 400, 'VALIDATION_FAILED').errors?.map((e) => e.path)).toContain(
      path,
    );
    expect((await client.rowCounts({ userId: customer.userId })).orders).toBe(0);
  });

  it.each([
    ['missing', {}],
    ['malformed', { 'idempotency-key': 'not-a-uuid' }],
  ])('refuses a %s Idempotency-Key with 400 at headers.idempotency-key', async (_name, headers) => {
    const customer = await client.user();
    const reply = await client.call('POST', '/orders', {
      actor: customer,
      body: cashOrder([soup()], SOUP_TOTAL),
      headers,
    });
    expect(expectProblem(reply, 400, 'VALIDATION_FAILED').errors).toEqual([
      { path: 'headers.idempotency-key', code: 'invalid_value' },
    ]);
    expect((await client.rowCounts({ userId: customer.userId })).orders).toBe(0);
  });

  it('places a simulated card as AWAITING_PAYMENT and replays its declined key as CANCELLED', async () => {
    const customer = await client.user();
    const card = cardOrder([soup()], SOUP_TOTAL);
    const key = randomUUID();
    const placed = await client.place(customer, card, key);
    expect(placed.status).toBe(201);
    expect(orderOf(placed).status).toBe('AWAITING_PAYMENT');
    const declined = orderOf(await client.simulate(customer, orderOf(placed).id, 'decline'));
    expect(declined).toMatchObject({ status: 'CANCELLED', paymentStatus: 'FAILED' });
    const replay = await client.place(customer, card, key);
    expect(replay.status).toBe(200);
    expect(orderOf(replay)).toEqual(declined);
    expect((await client.rowCounts({ userId: customer.userId })).orders).toBe(1);
  });

  it('stores the trimmed contact details and the note', async () => {
    const reply = await client.place(await client.user(), {
      ...cashOrder([soup()], SOUP_TOTAL),
      contactName: `  ${CONTACT.contactName}  `,
      note: ' Ring twice ',
    });
    expect(orderOf(reply)).toMatchObject({ contactName: CONTACT.contactName, note: 'Ring twice' });
  });
});
