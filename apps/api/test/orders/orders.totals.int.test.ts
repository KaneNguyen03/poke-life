import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { useTestSchema } from '../setup/test-schema.js';
import {
  cashOrder,
  orderOf,
  startOrdersApp,
  type LineInput,
  type OrdersClient,
} from './orders-client.js';

describe('orders.totals', () => {
  const schema = useTestSchema();
  let client: OrdersClient;
  let planBowl: (quantity: number) => LineInput;
  let misoSoup: LineInput;

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma);
    const ingredient = await client.ingredientIds();
    const product = await client.productIds();
    planBowl = (quantity) => ({
      kind: 'CUSTOM_BOWL',
      selection: [
        { ingredientId: ingredient.rice ?? '', portions: 1 },
        { ingredientId: ingredient.salmon ?? '', portions: 2 },
        { ingredientId: ingredient.edamame ?? '', portions: 1 },
        { ingredientId: ingredient.shoyu ?? '', portions: 1 },
      ],
      quantity,
    });
    misoSoup = { kind: 'PRODUCT', productId: product['miso-soup'] ?? '', quantity: 1 };
  });

  afterAll(async () => {
    await client.app.close();
  });

  it('prices the plan’s bowl and miso soup in whole VND and kcal, with a payment of the total, and keeps the snapshots through a catalog edit [v1:D6]', async () => {
    const customer = await client.user();
    const placed = await client.place(customer, cashOrder([planBowl(1), misoSoup], 185_000));
    expect(placed.status).toBe(201);
    const order = orderOf(placed);
    expect(order.lines.map((l) => [l.nameEn, l.unitPriceVnd, l.unitKcal, l.quantity])).toEqual([
      ['Custom bowl', 145_000, 705, 1],
      ['Miso soup', 25_000, 40, 1],
    ]);
    expect(order).toMatchObject({
      status: 'PLACED',
      paymentMethod: 'CASH_ON_DELIVERY',
      paymentStatus: 'PENDING',
      subtotalVnd: 170_000,
      deliveryFeeVnd: 15_000,
      totalVnd: 185_000,
      totalKcal: 745,
    });
    expect(order.events).toMatchObject([{ from: null, to: 'PLACED', by: 'system', reason: null }]);
    const payment = await schema.prisma.payment.findUniqueOrThrow({ where: { orderId: order.id } });
    expect(payment).toMatchObject({
      method: 'CASH_ON_DELIVERY',
      status: 'PENDING',
      amountVnd: 185_000,
    });

    await schema.prisma.ingredient.update({
      where: { slug: 'salmon' },
      data: { priceVnd: 99_000, kcalPerPortion: 999, nameEn: 'Renamed salmon' },
    });
    await schema.prisma.product.update({
      where: { slug: 'miso-soup' },
      data: { priceVnd: 1, kcal: 1, nameEn: 'Renamed soup', nameVi: 'Súp đổi tên' },
    });
    try {
      const reread = orderOf(await client.order(customer, order.id));
      expect(reread.lines).toEqual(order.lines);
      expect(reread.lines[1]).toMatchObject({ nameEn: 'Miso soup', nameVi: 'Súp miso' });
      expect(reread.lines[0]?.ingredients).toContainEqual(
        expect.objectContaining({ portions: 2, kcalPerPortion: 180, priceVnd: 45_000 }),
      );
      expect(reread).toMatchObject({ subtotalVnd: 170_000, totalVnd: 185_000, totalKcal: 745 });
    } finally {
      await schema.prisma.ingredient.update({
        where: { slug: 'salmon' },
        data: { priceVnd: 45_000, kcalPerPortion: 180, nameEn: 'Salmon' },
      });
      await schema.prisma.product.update({
        where: { slug: 'miso-soup' },
        data: { priceVnd: 25_000, kcal: 40, nameEn: 'Miso soup', nameVi: 'Súp miso' },
      });
    }
  });

  it('multiplies a line by its quantity: two of the plan’s bowls and the soup [v1:D6]', async () => {
    const placed = await client.place(
      await client.user(),
      cashOrder([planBowl(2), misoSoup], 330_000),
    );
    expect(placed.status).toBe(201);
    const order = orderOf(placed);
    expect(order.lines.map((l) => [l.unitPriceVnd, l.unitKcal, l.quantity])).toEqual([
      [145_000, 705, 2],
      [25_000, 40, 1],
    ]);
    expect(order).toMatchObject({
      subtotalVnd: 315_000,
      deliveryFeeVnd: 15_000,
      totalVnd: 330_000,
      totalKcal: 1_450,
    });
    const payment = await schema.prisma.payment.findUniqueOrThrow({ where: { orderId: order.id } });
    expect(payment.amountVnd).toBe(330_000);
  });
});
