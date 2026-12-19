import { createHash, randomBytes } from 'node:crypto';
import { DELIVERY_FEE_VND } from '@poke-life/contracts';
import { bowlKcal, quoteBowl, type IngredientSnapshot } from '@poke-life/domain';
import type { OrderStatus, Prisma, PrismaClient } from '@prisma/client';
import { argon2id, hash } from 'argon2';
import { SEED_SANDBOX_ID } from '../../src/modules/demo/sandbox.constants.js';
import { CUSTOM_BOWL_NAMES } from '../../src/modules/orders/order-pricing.js';
import { INGREDIENTS, SIDES, SIGNATURE_BOWLS } from './catalog.js';
import { seedId } from './seed.js';

export const SEED_ORDER_DAYS = 60;
const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const SHOP_TIME_ZONE = 'Asia/Ho_Chi_Minh';
const SHOP_UTC_OFFSET = '+07:00';

const CUSTOMERS = [
  ['minh.anh', 'Nguyễn Minh Anh', '12 Đường số 7, Phường 4, Quận 3'],
  ['bao.ngoc', 'Trần Bảo Ngọc', '45 Đường số 2, Phường 10, Quận 10'],
  ['quoc.huy', 'Lê Quốc Huy', '8 Đường số 14, Phường 9, Phú Nhuận'],
  ['thu.ha', 'Phạm Thu Hà', '103 Đường số 5, Phường 6, Quận 4'],
  ['gia.bao', 'Võ Gia Bảo', '27 Đường số 3, Phường 2, Bình Thạnh'],
  ['khanh.linh', 'Đặng Khánh Linh', '61 Đường số 9, Phường 7, Quận 5'],
].map(([key = '', name = '', address = ''], index) => ({
  id: seedId(`user:${key}@sandbox.invalid`),
  email: `${key}@sandbox.invalid`,
  name,
  address,
  phone: `0900 000 ${String(101 + index)}`,
}));

type SeedLine =
  { product: string; quantity: number } | { bowl: Record<string, number>; quantity: number };

const BASKETS: readonly SeedLine[][] = [
  [
    { product: 'classic-salmon', quantity: 1 },
    { product: 'miso-soup', quantity: 1 },
  ],
  [{ bowl: { rice: 1, salmon: 2, avocado: 1, edamame: 1, shoyu: 1 }, quantity: 1 }],
  [{ product: 'spicy-tuna', quantity: 2 }],
  [
    { product: 'teriyaki-chicken', quantity: 1 },
    { product: 'gyoza', quantity: 1 },
  ],
  [
    { bowl: { 'brown-rice': 1, tofu: 2, edamame: 1, mango: 1, ponzu: 1 }, quantity: 1 },
    { product: 'matcha-mochi', quantity: 1 },
  ],
  [{ product: 'garden-tofu', quantity: 1 }],
  [
    {
      bowl: {
        rice: 1,
        tuna: 1,
        cucumber: 1,
        'seaweed-salad': 1,
        'spicy-mayo': 1,
        'crispy-onion': 1,
      },
      quantity: 1,
    },
    { product: 'salted-edamame', quantity: 1 },
  ],
  [
    { product: 'salmon-tuna-duo', quantity: 1 },
    { product: 'miso-soup', quantity: 2 },
  ],
  [{ product: 'tropical-shrimp', quantity: 1 }],
  [
    {
      bowl: { 'mixed-greens': 1, shrimp: 1, mango: 1, cucumber: 1, ponzu: 1, sesame: 1 },
      quantity: 2,
    },
  ],
  [{ bowl: { rice: 1, salmon: 1, avocado: 1, 'pickled-ginger': 1, shoyu: 1 }, quantity: 1 }],
  [
    { product: 'classic-salmon', quantity: 2 },
    { product: 'gyoza', quantity: 1 },
  ],
];

const ORDERS_PER_DAY = [7, 5, 4, 5, 6, 8, 9];
const ORDER_TIMES = [
  '11:50',
  '18:30',
  '12:15',
  '19:10',
  '11:20',
  '12:40',
  '17:55',
  '20:05',
  '10:35',
];
const DELIVERED_STEPS: [OrderStatus, number][] = [
  ['PLACED', 0],
  ['PREPARING', 4],
  ['OUT_FOR_DELIVERY', 19],
  ['DELIVERED', 42],
];
const CANCELLED_STEPS: [OrderStatus, number][] = [
  ['PLACED', 0],
  ['CANCELLED', 3],
];

const SNAPSHOTS: IngredientSnapshot[] = INGREDIENTS.map((item) => ({
  ...item,
  id: seedId(`ingredient:${item.slug}`),
  isAvailable: true,
}));
const SNAPSHOT_BY_SLUG = new Map(INGREDIENTS.map((item, index) => [item.slug, SNAPSHOTS[index]]));

function portionsOf(recipe: Record<string, number>) {
  return Object.entries(recipe).map(([slug, portions]) => {
    const item = SNAPSHOT_BY_SLUG.get(slug);
    if (!item) throw new Error(`The seed names an unknown ingredient: ${slug}`);
    const { id: ingredientId, kcalPerPortion, priceVnd } = item;
    return { ingredientId, portions, kcalPerPortion, priceVnd };
  });
}

const PRODUCTS = new Map(
  [
    ...SIGNATURE_BOWLS.map((bowl) => ({
      ...bowl,
      kcal: bowlKcal(SNAPSHOTS, portionsOf(bowl.recipe)),
    })),
    ...SIDES,
  ].map((product) => [product.slug, product]),
);

function lineOf(line: SeedLine, orderId: string, index: number) {
  const id = seedId(`order-line:${orderId}:${String(index)}`);
  const row = { id, orderId, quantity: line.quantity };
  if ('product' in line) {
    const product = PRODUCTS.get(line.product);
    if (!product) throw new Error(`The seed names an unknown product: ${line.product}`);
    const { slug, nameEn, nameVi, priceVnd, kcal } = product;
    return {
      row: {
        ...row,
        kind: 'PRODUCT' as const,
        productId: seedId(`product:${slug}`),
        nameEn,
        nameVi,
        unitPriceVnd: priceVnd,
        unitKcal: kcal,
      },
      ingredients: [],
    };
  }
  const selection = portionsOf(line.bowl);
  const quote = quoteBowl(SNAPSHOTS, selection);
  if (!quote.ok)
    throw new Error(`A seed bowl breaks the bowl rules: ${JSON.stringify(quote.violations)}`);
  return {
    row: {
      ...row,
      kind: 'CUSTOM_BOWL' as const,
      productId: null,
      ...CUSTOM_BOWL_NAMES,
      unitPriceVnd: quote.priceVnd,
      unitKcal: quote.kcal,
    },
    ingredients: selection.map((item) => ({ orderLineId: id, ...item })),
  };
}

function daysBeforeOldestFirst(now: Date, count: number): string[] {
  const today = Date.parse(
    new Intl.DateTimeFormat('en-CA', { timeZone: SHOP_TIME_ZONE }).format(now),
  );
  return Array.from({ length: count }, (_, index) =>
    new Date(today - (count - index) * DAY_MS).toISOString().slice(0, 10),
  );
}

/**
 * Replaces the seed sandbox's orders with 60 days of fictional ones, on the local days before
 * `now`'s, so the board and the statistics are never empty (design §6.5). Returns how many it wrote.
 */
export async function seedOrders(prisma: PrismaClient, now: Date): Promise<number> {
  const passwordHash = await hash(randomBytes(32).toString('hex'), { type: argon2id });
  const orders: Prisma.OrderCreateManyInput[] = [];
  const lines: Prisma.OrderLineCreateManyInput[] = [];
  const lineIngredients: Prisma.OrderLineIngredientCreateManyInput[] = [];
  const events: Prisma.OrderEventCreateManyInput[] = [];
  const payments: Prisma.PaymentCreateManyInput[] = [];
  daysBeforeOldestFirst(now, SEED_ORDER_DAYS).forEach((day, dayIndex) => {
    const times = ORDER_TIMES.slice(0, ORDERS_PER_DAY[dayIndex % ORDERS_PER_DAY.length]).sort();
    times.forEach((time) => {
      const n = orders.length;
      const id = seedId(`order:${String(n)}`);
      const customer = CUSTOMERS[n % CUSTOMERS.length];
      if (!customer) throw new Error('The seed has no customers');
      const built = (BASKETS[n % BASKETS.length] ?? []).map((line, index) =>
        lineOf({ ...line, quantity: line.quantity * (n % 5 === 2 ? 2 : 1) }, id, index),
      );
      const subtotalVnd = built.reduce((sum, { row }) => sum + row.unitPriceVnd * row.quantity, 0);
      const steps = n % 13 === 5 ? CANCELLED_STEPS : DELIVERED_STEPS;
      const placedAt = new Date(`${day}T${time}:00${SHOP_UTC_OFFSET}`);
      const stepAt = (minutes: number) => new Date(placedAt.getTime() + minutes * MINUTE_MS);
      const [status, lastMinute] = steps.at(-1) ?? ['PLACED', 0];
      orders.push({
        id,
        userId: customer.id,
        sandboxId: SEED_SANDBOX_ID,
        status,
        subtotalVnd,
        deliveryFeeVnd: DELIVERY_FEE_VND,
        totalVnd: subtotalVnd + DELIVERY_FEE_VND,
        totalKcal: built.reduce((sum, { row }) => sum + row.unitKcal * row.quantity, 0),
        contactName: customer.name,
        phone: customer.phone,
        address: customer.address,
        idempotencyKey: id,
        requestHash: createHash('sha256').update(JSON.stringify(built)).digest('hex'),
        createdAt: placedAt,
        updatedAt: stepAt(lastMinute),
      });
      lines.push(...built.map(({ row }) => row));
      lineIngredients.push(...built.flatMap(({ ingredients }) => ingredients));
      steps.forEach(([to, minutes], index) =>
        events.push({
          id: seedId(`order-event:${id}:${String(index)}`),
          orderId: id,
          from: steps[index - 1]?.[0] ?? null,
          to,
          actorId: to === 'PLACED' || to === 'CANCELLED' ? customer.id : null,
          createdAt: stepAt(minutes),
        }),
      );
      payments.push({
        id: seedId(`payment:${id}`),
        orderId: id,
        method: 'CASH_ON_DELIVERY',
        status: status === 'DELIVERED' ? 'SUCCEEDED' : 'VOIDED',
        amountVnd: subtotalVnd + DELIVERY_FEE_VND,
        createdAt: placedAt,
        updatedAt: stepAt(lastMinute),
      });
    });
  });
  await prisma.$transaction(
    async (tx) => {
      await tx.order.deleteMany({ where: { sandboxId: SEED_SANDBOX_ID } });
      for (const { id, email, name, phone } of CUSTOMERS)
        await tx.user.upsert({
          where: { email },
          create: { id, email, name, phone, passwordHash, sandboxId: SEED_SANDBOX_ID },
          update: { name, phone, sandboxId: SEED_SANDBOX_ID },
        });
      await tx.order.createMany({ data: orders });
      await tx.orderLine.createMany({ data: lines });
      await tx.orderLineIngredient.createMany({ data: lineIngredients });
      await tx.orderEvent.createMany({ data: events });
      await tx.payment.createMany({ data: payments });
    },
    { timeout: 60_000 },
  );
  return orders.length;
}
