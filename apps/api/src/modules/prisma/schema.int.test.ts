import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestSchema, type TestSchema } from '../../../test/setup/test-schema.js';

// Row rules the database itself enforces (design §5.2, §5.3), checked against the real migration.
describe('database constraints', () => {
  let db: TestSchema;
  let userId: string;

  beforeAll(async () => {
    db = await createTestSchema();
    userId = randomUUID();
    await db.prisma.user.create({
      data: { id: userId, email: 'owner@test.poke', passwordHash: 'x', name: 'Owner' },
    });
  });

  afterAll(async () => {
    await db.drop();
  });

  function order(totals: { subtotalVnd: number; deliveryFeeVnd: number; totalVnd: number }) {
    return db.prisma.order.create({
      data: {
        id: randomUUID(),
        userId,
        status: 'PLACED',
        ...totals,
        totalKcal: 705,
        contactName: 'Owner',
        phone: '0900000000',
        address: '1 Test Street',
        idempotencyKey: randomUUID(),
        requestHash: 'hash',
      },
    });
  }

  it('accepts an order whose total is subtotal plus fee', async () => {
    await expect(
      order({ subtotalVnd: 100_000, deliveryFeeVnd: 15_000, totalVnd: 115_000 }),
    ).resolves.toBeDefined();
  });

  it('rejects an order whose total is not subtotal plus fee', async () => {
    await expect(
      order({ subtotalVnd: 100_000, deliveryFeeVnd: 15_000, totalVnd: 100_000 }),
    ).rejects.toThrow(/orders_total_is_subtotal_plus_fee/);
  });

  it('rejects a PRODUCT line without product_id, and a custom bowl line with one', async () => {
    const { id: orderId } = await order({
      subtotalVnd: 50_000,
      deliveryFeeVnd: 0,
      totalVnd: 50_000,
    });
    const line = {
      orderId,
      nameEn: 'Line',
      nameVi: 'Dòng',
      unitPriceVnd: 50_000,
      unitKcal: 300,
      quantity: 1,
    };
    await expect(
      db.prisma.orderLine.create({ data: { id: randomUUID(), kind: 'PRODUCT', ...line } }),
    ).rejects.toThrow(/order_lines_product_iff_product_kind/);

    const side = await db.prisma.product.create({
      data: {
        id: randomUUID(),
        slug: 'line-side',
        kind: 'SIDE',
        nameEn: 'Side',
        nameVi: 'Món phụ',
        descEn: '',
        descVi: '',
        priceVnd: 50_000,
        kcal: 300,
      },
    });
    await expect(
      db.prisma.orderLine.create({
        data: { id: randomUUID(), kind: 'CUSTOM_BOWL', productId: side.id, ...line },
      }),
    ).rejects.toThrow(/order_lines_product_iff_product_kind/);
    await expect(
      db.prisma.orderLine.create({
        data: { id: randomUUID(), kind: 'PRODUCT', productId: side.id, ...line },
      }),
    ).resolves.toBeDefined();
  });

  it('rejects deleting an ingredient used in a recipe (Restrict)', async () => {
    const ingredient = await db.prisma.ingredient.create({
      data: {
        id: randomUUID(),
        slug: 'rice',
        nameEn: 'Rice',
        nameVi: 'Cơm',
        category: 'BASE',
        kcalPerPortion: 240,
        priceVnd: 10_000,
        portionGrams: 150,
      },
    });
    await db.prisma.product.create({
      data: {
        id: randomUUID(),
        slug: 'bowl',
        kind: 'SIGNATURE_BOWL',
        nameEn: 'Bowl',
        nameVi: 'Tô',
        descEn: '',
        descVi: '',
        priceVnd: 100_000,
        recipe: { create: { ingredientId: ingredient.id, portions: 1 } },
      },
    });
    await expect(db.prisma.ingredient.delete({ where: { id: ingredient.id } })).rejects.toThrow(
      /product_ingredients_ingredient_id_fkey/,
    );
    expect(await db.prisma.ingredient.count({ where: { id: ingredient.id } })).toBe(1);
  });
});
