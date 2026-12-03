import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { useTestSchema } from '../setup/test-schema.js';
import {
  cashOrder,
  expectProblem,
  startOrdersApp,
  type LineInput,
  type OrdersClient,
} from './orders-client.js';

describe('placing an order is one transaction', () => {
  const schema = useTestSchema();
  let client: OrdersClient;
  let lines: LineInput[];

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma);
    const ingredient = await client.ingredientIds();
    const product = await client.productIds();
    lines = [
      {
        kind: 'CUSTOM_BOWL',
        selection: ['rice', 'salmon', 'shoyu'].map((slug) => ({
          ingredientId: ingredient[slug] ?? '',
          portions: 1,
        })),
        quantity: 1,
      },
      { kind: 'PRODUCT', productId: product['miso-soup'] ?? '', quantity: 1 },
    ];
  });

  afterAll(async () => {
    await client.app.close();
  });

  it('leaves no order, line, ingredient, event or payment when the payment insert fails, and the same request then succeeds [v1:D1]', async () => {
    await schema.prisma.$executeRawUnsafe(`
      CREATE FUNCTION refuse_payment() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'injected failure on insert into payments'; END $$`);
    await schema.prisma.$executeRawUnsafe(
      'CREATE TRIGGER refuse_payment BEFORE INSERT ON payments FOR EACH ROW EXECUTE FUNCTION refuse_payment()',
    );
    const customer = await client.user();
    const key = randomUUID();
    const body = cashOrder(lines, 130_000);

    expectProblem(await client.place(customer, body, key), 500, 'INTERNAL');
    expect(await client.rowCounts()).toEqual({
      orders: 0,
      lines: 0,
      ingredients: 0,
      events: 0,
      payments: 0,
    });
    expect(await schema.prisma.orderLine.count()).toBe(0);
    expect(await schema.prisma.orderLineIngredient.count()).toBe(0);
    expect(await schema.prisma.orderEvent.count()).toBe(0);
    expect(await schema.prisma.payment.count()).toBe(0);

    await schema.prisma.$executeRawUnsafe('DROP TRIGGER refuse_payment ON payments');
    expect((await client.place(customer, body, key)).status).toBe(201);
    expect(await client.rowCounts()).toEqual({
      orders: 1,
      lines: 2,
      ingredients: 3,
      events: 1,
      payments: 1,
    });
  });
});
