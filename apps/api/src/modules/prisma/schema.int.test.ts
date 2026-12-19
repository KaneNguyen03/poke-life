import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { beforeAll, describe, expect, it } from 'vitest';
import { useTestSchema } from '../../../test/setup/test-schema.js';

// Row rules the database itself enforces (design §5.2, §5.3), checked against the real migrations.
// `prisma migrate diff` cannot see CHECK constraints, so these tests are what keeps them in place.

const db = useTestSchema();
let userId: string;
let orderId: string;
let sideId: string;
let bowlId: string;
let ingredientId: string;
let customLineId: string;
let threadId: string;

beforeAll(async () => {
  userId = (await db.prisma.user.create({ data: user() })).id;
  orderId = (await db.prisma.order.create({ data: order() })).id;
  sideId = (await db.prisma.product.create({ data: side() })).id;
  bowlId = (await db.prisma.product.create({ data: bowl() })).id;
  ingredientId = (await db.prisma.ingredient.create({ data: ingredient() })).id;
  customLineId = (
    await db.prisma.orderLine.create({ data: line({ kind: 'CUSTOM_BOWL', productId: null }) })
  ).id;
  threadId = (await db.prisma.chatThread.create({ data: { id: randomUUID(), customerId: userId } }))
    .id;
});

// Valid rows. Each rejection case below changes one field, so only the named CHECK can fail.
function user(data: Partial<Prisma.UserUncheckedCreateInput> = {}) {
  const email = `user-${randomUUID()}@test.poke`;
  return { id: randomUUID(), email, passwordHash: 'x', name: 'User', ...data };
}
function ingredient(data: Partial<Prisma.IngredientUncheckedCreateInput> = {}) {
  const fields = { nameEn: 'Rice', nameVi: 'Cơm', category: 'BASE' as const, portionGrams: 150 };
  const id = randomUUID();
  return { id, slug: `i-${id}`, ...fields, kcalPerPortion: 240, priceVnd: 10_000, ...data };
}
function side(data: Partial<Prisma.ProductUncheckedCreateInput> = {}) {
  const id = randomUUID();
  const names = { nameEn: 'Side', nameVi: 'Món phụ', descEn: '', descVi: '' };
  return {
    id,
    slug: `p-${id}`,
    kind: 'SIDE' as const,
    ...names,
    priceVnd: 30_000,
    kcal: 120,
    ...data,
  };
}
function bowl(data: Partial<Prisma.ProductUncheckedCreateInput> = {}) {
  return side({ kind: 'SIGNATURE_BOWL', kcal: null, ...data });
}
function recipeRow(data: Partial<Prisma.ProductIngredientUncheckedCreateInput> = {}) {
  return { productId: bowlId, ingredientId, portions: 1, ...data };
}
function order(data: Partial<Prisma.OrderUncheckedCreateInput> = {}) {
  const totals = {
    subtotalVnd: 100_000,
    deliveryFeeVnd: 15_000,
    totalVnd: 115_000,
    totalKcal: 705,
  };
  const contact = { contactName: 'Owner', phone: '0900000000', address: '1 Test Street' };
  const request = { idempotencyKey: randomUUID(), requestHash: 'hash' };
  return {
    id: randomUUID(),
    userId,
    status: 'PLACED' as const,
    ...totals,
    ...contact,
    ...request,
    ...data,
  };
}
function line(data: Partial<Prisma.OrderLineUncheckedCreateInput> = {}) {
  const snapshot = { nameEn: 'Line', nameVi: 'Dòng', unitPriceVnd: 30_000, unitKcal: 120 };
  return {
    id: randomUUID(),
    orderId,
    kind: 'PRODUCT' as const,
    productId: sideId,
    ...snapshot,
    quantity: 1,
    ...data,
  };
}
function lineIngredient(data: Partial<Prisma.OrderLineIngredientUncheckedCreateInput> = {}) {
  return {
    orderLineId: customLineId,
    ingredientId,
    portions: 1,
    kcalPerPortion: 240,
    priceVnd: 10_000,
    ...data,
  };
}
function payment(data: Partial<Prisma.PaymentUncheckedCreateInput> = {}) {
  const fields = { method: 'CASH_ON_DELIVERY' as const, status: 'PENDING' as const };
  return { id: randomUUID(), orderId: randomUUID(), ...fields, amountVnd: 115_000, ...data };
}
function chatMessage(data: Partial<Prisma.ChatMessageUncheckedCreateInput> = {}) {
  return { id: randomUUID(), threadId, senderId: userId, body: 'Hello', ...data };
}

/** One bad row per CHECK in design §5.3, both ends of every range. */
const REJECTED: [constraint: string, write: () => Promise<unknown>][] = [
  [
    'users_email_lowercase',
    () => db.prisma.user.create({ data: user({ email: 'Mixed@Test.poke' }) }),
  ],
  [
    'ingredients_kcal_per_portion_nonneg',
    () => db.prisma.ingredient.create({ data: ingredient({ kcalPerPortion: -1 }) }),
  ],
  [
    'ingredients_price_vnd_nonneg',
    () => db.prisma.ingredient.create({ data: ingredient({ priceVnd: -1 }) }),
  ],
  [
    'ingredients_portion_grams_positive',
    () => db.prisma.ingredient.create({ data: ingredient({ portionGrams: 0 }) }),
  ],
  [
    'ingredients_max_portions_range',
    () => db.prisma.ingredient.create({ data: ingredient({ maxPortions: 0 }) }),
  ],
  [
    'ingredients_max_portions_range',
    () => db.prisma.ingredient.create({ data: ingredient({ maxPortions: 6 }) }),
  ],
  ['products_price_vnd_nonneg', () => db.prisma.product.create({ data: side({ priceVnd: -1 }) })],
  ['products_kcal_nonneg', () => db.prisma.product.create({ data: side({ kcal: -1 }) })],
  ['products_kcal_only_for_sides', () => db.prisma.product.create({ data: side({ kcal: null }) })],
  ['products_kcal_only_for_sides', () => db.prisma.product.create({ data: bowl({ kcal: 500 }) })],
  [
    'product_ingredients_portions_range',
    () => db.prisma.productIngredient.create({ data: recipeRow({ portions: 0 }) }),
  ],
  [
    'product_ingredients_portions_range',
    () => db.prisma.productIngredient.create({ data: recipeRow({ portions: 6 }) }),
  ],
  [
    'orders_subtotal_vnd_nonneg',
    () =>
      db.prisma.order.create({ data: order({ subtotalVnd: -1, deliveryFeeVnd: 0, totalVnd: -1 }) }),
  ],
  [
    'orders_delivery_fee_vnd_nonneg',
    () =>
      db.prisma.order.create({ data: order({ subtotalVnd: 1, deliveryFeeVnd: -1, totalVnd: 0 }) }),
  ],
  ['orders_total_kcal_nonneg', () => db.prisma.order.create({ data: order({ totalKcal: -1 }) })],
  [
    'orders_total_is_subtotal_plus_fee',
    () => db.prisma.order.create({ data: order({ totalVnd: 100_000 }) }),
  ],
  [
    'order_lines_unit_price_vnd_nonneg',
    () => db.prisma.orderLine.create({ data: line({ unitPriceVnd: -1 }) }),
  ],
  [
    'order_lines_unit_kcal_nonneg',
    () => db.prisma.orderLine.create({ data: line({ unitKcal: -1 }) }),
  ],
  ['order_lines_quantity_range', () => db.prisma.orderLine.create({ data: line({ quantity: 0 }) })],
  [
    'order_lines_quantity_range',
    () => db.prisma.orderLine.create({ data: line({ quantity: 21 }) }),
  ],
  [
    'order_lines_product_iff_product_kind',
    () => db.prisma.orderLine.create({ data: line({ productId: null }) }),
  ],
  [
    'order_lines_product_iff_product_kind',
    () => db.prisma.orderLine.create({ data: line({ kind: 'CUSTOM_BOWL' }) }),
  ],
  [
    'order_line_ingredients_portions_range',
    () => db.prisma.orderLineIngredient.create({ data: lineIngredient({ portions: 0 }) }),
  ],
  [
    'order_line_ingredients_portions_range',
    () => db.prisma.orderLineIngredient.create({ data: lineIngredient({ portions: 6 }) }),
  ],
  [
    'order_line_ingredients_kcal_per_portion_nonneg',
    () => db.prisma.orderLineIngredient.create({ data: lineIngredient({ kcalPerPortion: -1 }) }),
  ],
  [
    'order_line_ingredients_price_vnd_nonneg',
    () => db.prisma.orderLineIngredient.create({ data: lineIngredient({ priceVnd: -1 }) }),
  ],
  [
    'payments_amount_vnd_nonneg',
    () => db.prisma.payment.create({ data: payment({ orderId, amountVnd: -1 }) }),
  ],
  [
    'chat_messages_body_length',
    () => db.prisma.chatMessage.create({ data: chatMessage({ body: '' }) }),
  ],
  [
    'chat_messages_body_length',
    () => db.prisma.chatMessage.create({ data: chatMessage({ body: 'x'.repeat(2001) }) }),
  ],
  [
    'chat_messages_body_length',
    () => db.prisma.chatMessage.create({ data: chatMessage({ body: 'ệ'.repeat(2001) }) }),
  ],
];

/** Every CHECK constraint the migrations must create. A new CHECK needs a row here and a case above. */
const DESIGN_CHECKS = [...new Set(REJECTED.map(([constraint]) => constraint))].sort();

describe('CHECK constraints (design §5.3)', () => {
  it('the migrated database has exactly the CHECKs the design names', async () => {
    const rows = await db.prisma.$queryRaw<{ conname: string }[]>`
      select conname from pg_constraint
      where contype = 'c' and connamespace = current_schema()::regnamespace
      order by conname`;
    const present = rows.map((row) => row.conname);
    expect({ missing: DESIGN_CHECKS.filter((name) => !present.includes(name)) }).toEqual({
      missing: [],
    });
    expect(present).toEqual(DESIGN_CHECKS);
  });

  // Controls use keys of their own, so a dropped CHECK lets the matching bad row in and its case fails.
  it('accepts the valid rows the rejection cases start from', async () => {
    const accept = (write: Promise<unknown>) => expect(write).resolves.toBeDefined();
    const fresh = await db.prisma.ingredient.create({ data: ingredient({ maxPortions: 5 }) });
    const freshOrder = await db.prisma.order.create({ data: order() });
    await accept(db.prisma.user.create({ data: user() }));
    await accept(db.prisma.product.create({ data: side({ priceVnd: 0, kcal: 0 }) }));
    await accept(
      db.prisma.productIngredient.create({
        data: recipeRow({ ingredientId: fresh.id, portions: 5 }),
      }),
    );
    await accept(db.prisma.orderLine.create({ data: line({ quantity: 20 }) }));
    await accept(
      db.prisma.orderLineIngredient.create({
        data: lineIngredient({ ingredientId: fresh.id, portions: 5 }),
      }),
    );
    await accept(db.prisma.payment.create({ data: payment({ orderId: freshOrder.id }) }));
    await accept(db.prisma.chatMessage.create({ data: chatMessage({ body: 'x' }) }));
    await accept(db.prisma.chatMessage.create({ data: chatMessage({ body: 'x'.repeat(2000) }) }));
    await accept(db.prisma.chatMessage.create({ data: chatMessage({ body: 'ệ'.repeat(2000) }) }));
  });

  it.each(REJECTED)('rejects a row that breaks %s', async (constraint, write) => {
    await expect(write()).rejects.toThrow(`violates check constraint "${constraint}"`);
  });
});

describe('delete rules (design §5.2)', () => {
  it('rejects deleting an ingredient used in a recipe (Restrict)', async () => {
    const used = await db.prisma.ingredient.create({ data: ingredient() });
    await db.prisma.product.create({
      data: bowl({ recipe: { create: { ingredientId: used.id, portions: 1 } } }),
    });
    await expect(db.prisma.ingredient.delete({ where: { id: used.id } })).rejects.toThrow(
      /product_ingredients_ingredient_id_fkey/,
    );
    expect(await db.prisma.ingredient.count({ where: { id: used.id } })).toBe(1);
  });
});
