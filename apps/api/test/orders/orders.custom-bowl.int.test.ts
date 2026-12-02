import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { useTestSchema } from '../setup/test-schema.js';
import {
  cashOrder,
  expectProblem,
  orderOf,
  startOrdersApp,
  type LineInput,
  type OrdersClient,
} from './orders-client.js';

describe('orders.custom-bowl', () => {
  const schema = useTestSchema();
  let client: OrdersClient;
  let ingredient: Record<string, string>;
  let product: Record<string, string>;
  const bowl = (...items: [slug: string, portions: number][]): LineInput => ({
    kind: 'CUSTOM_BOWL',
    selection: items.map(([slug, portions]) => ({
      ingredientId: ingredient[slug] ?? slug,
      portions,
    })),
    quantity: 1,
  });
  const side = (slug: string): LineInput => ({
    kind: 'PRODUCT',
    productId: product[slug] ?? slug,
    quantity: 1,
  });
  const PLAN_BOWL: [string, number][] = [
    ['rice', 1],
    ['salmon', 2],
    ['edamame', 1],
    ['shoyu', 1],
  ];

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma);
    await schema.prisma.ingredient.update({
      where: { slug: 'mango' },
      data: { archivedAt: new Date() },
    });
    await schema.prisma.ingredient.update({
      where: { slug: 'tuna' },
      data: { isAvailable: false },
    });
    await schema.prisma.product.update({ where: { slug: 'gyoza' }, data: { isAvailable: false } });
    await schema.prisma.product.update({
      where: { slug: 'matcha-mochi' },
      data: { archivedAt: new Date() },
    });
    ingredient = await client.ingredientIds();
    product = await client.productIds();
  });

  afterAll(async () => {
    await client.app.close();
  });

  it.each([
    ['UNKNOWN_INGREDIENT', [...PLAN_BOWL, [randomUUID(), 1]]],
    ['UNKNOWN_INGREDIENT', [...PLAN_BOWL, ['mango', 1]]],
    ['DUPLICATE_INGREDIENT', [...PLAN_BOWL, ['salmon', 1]]],
    [
      'INVALID_PORTIONS',
      [
        ['rice', 1],
        ['salmon', 4],
        ['shoyu', 1],
      ],
    ],
    [
      'INVALID_PORTIONS',
      [
        ['rice', 1],
        ['salmon', 0],
        ['shoyu', 1],
      ],
    ],
    [
      'TOO_FEW',
      [
        ['salmon', 1],
        ['shoyu', 1],
      ],
    ],
    ['TOO_MANY', [...PLAN_BOWL, ['brown-rice', 1]]],
  ] as [string, [string, number][]][])(
    'refuses a bowl with %s: 400 with that code at its line, and writes nothing',
    async (code, items) => {
      const customer = await client.user();
      const reply = await client.place(customer, cashOrder([side('miso-soup'), bowl(...items)], 0));
      expect(expectProblem(reply, 400, 'VALIDATION_FAILED').errors).toEqual([
        { path: 'lines.1', code },
      ]);
      expect((await client.rowCounts({ userId: customer.userId })).orders).toBe(0);
    },
  );

  it('refuses an unavailable ingredient with 409 INGREDIENT_UNAVAILABLE', async () => {
    const reply = await client.place(
      await client.user(),
      cashOrder([bowl(['rice', 1], ['tuna', 1], ['shoyu', 1])], 0),
    );
    expect(expectProblem(reply, 409, 'INGREDIENT_UNAVAILABLE').errors).toEqual([
      { path: 'lines.0', code: 'UNAVAILABLE_INGREDIENT' },
    ]);
  });

  it('refuses an unavailable side with 409 PRODUCT_UNAVAILABLE', async () => {
    const reply = await client.place(await client.user(), cashOrder([side('gyoza')], 0));
    expectProblem(reply, 409, 'PRODUCT_UNAVAILABLE');
  });

  it.each([
    ['an unknown product', randomUUID()],
    ['an archived product', 'matcha-mochi'],
  ])('refuses %s with 400 UNKNOWN_PRODUCT at its line', async (_name, slug) => {
    const reply = await client.place(await client.user(), cashOrder([side(slug)], 0));
    expect(expectProblem(reply, 400, 'VALIDATION_FAILED').errors).toEqual([
      { path: 'lines.0.productId', code: 'UNKNOWN_PRODUCT' },
    ]);
  });

  it('snapshots each bowl ingredient from the catalog, none for a product line, and takes uppercase ids and keys', async () => {
    const upper = (line: LineInput): LineInput =>
      line.kind === 'PRODUCT'
        ? { ...line, productId: line.productId.toUpperCase() }
        : {
            ...line,
            selection: line.selection.map((item) => ({
              ...item,
              ingredientId: item.ingredientId.toUpperCase(),
            })),
          };
    const customer = await client.user();
    const key = randomUUID().toUpperCase();
    const body = cashOrder([upper(bowl(...PLAN_BOWL)), upper(side('miso-soup'))], 185_000);
    const reply = await client.place(customer, body, key);
    expect(reply.status).toBe(201);
    const replay = await client.place(customer, body, key.toLowerCase());
    expect(replay.status).toBe(200);
    expect(orderOf(replay).id).toBe(orderOf(reply).id);
    const [bowlLine, sideLine] = orderOf(reply).lines;
    const byId = (slug: string) => ingredient[slug] ?? '';
    expect(bowlLine?.ingredients).toEqual(
      expect.arrayContaining([
        { ingredientId: byId('rice'), portions: 1, kcalPerPortion: 240, priceVnd: 10_000 },
        { ingredientId: byId('salmon'), portions: 2, kcalPerPortion: 180, priceVnd: 45_000 },
        { ingredientId: byId('edamame'), portions: 1, kcalPerPortion: 60, priceVnd: 10_000 },
        { ingredientId: byId('shoyu'), portions: 1, kcalPerPortion: 45, priceVnd: 5_000 },
      ]),
    );
    expect(bowlLine?.ingredients).toHaveLength(4);
    expect(bowlLine).toMatchObject({ kind: 'CUSTOM_BOWL', productId: null, nameVi: 'Bát tự chọn' });
    expect(sideLine).toMatchObject({
      kind: 'PRODUCT',
      productId: product['miso-soup'],
      nameEn: 'Miso soup',
      nameVi: 'Súp miso',
      ingredients: [],
    });
  });
});
