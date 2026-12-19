import { randomUUID } from 'node:crypto';
import { statsSchema, type StatsView } from '@poke-life/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Actor } from '../../src/common/actor.js';
import { SEED_SANDBOX_ID } from '../../src/modules/demo/sandbox.constants.js';
import {
  cashOrder,
  expectProblem,
  orderOf,
  startOrdersApp,
  type LineInput,
  type OrdersClient,
} from '../orders/orders-client.js';
import { useTestSchema } from '../setup/test-schema.js';

const DEC_1_TO_3 = '?from=2026-12-01&to=2026-12-03';
const ZERO_STATUSES = {
  AWAITING_PAYMENT: 0,
  PLACED: 0,
  PREPARING: 0,
  OUT_FOR_DELIVERY: 0,
  DELIVERED: 0,
  CANCELLED: 0,
};

const revenue = (view: StatsView) =>
  view.revenueByDay.map(({ day, revenueVnd }) => `${day} ${String(revenueVnd)}`);
const ranked = (rows: StatsView['topProducts']) =>
  rows.map(({ nameEn, count }) => `${nameEn} ${String(count)}`);

describe('GET /admin/stats (design §7.3)', () => {
  const schema = useTestSchema();
  let client: OrdersClient;
  let realAdmin: Actor;
  let admin1: Actor;
  let admin2: Actor;
  const sandbox1 = randomUUID();
  const sandbox2 = randomUUID();

  const stats = async (actor: Actor, search = DEC_1_TO_3): Promise<StatsView> => {
    const reply = await client.call('GET', `/admin/stats${search}`, { actor });
    expect(reply.status).toBe(200);
    return statsSchema.parse(reply.body);
  };

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma);
    const product = await client.productIds();
    const ingredient = await client.ingredientIds();
    const side = (slug: string, quantity: number): LineInput => ({
      kind: 'PRODUCT',
      productId: product[slug] ?? '',
      quantity,
    });
    const bowl = (portions: Record<string, number>, quantity: number): LineInput => ({
      kind: 'CUSTOM_BOWL',
      selection: Object.entries(portions).map(([slug, count]) => ({
        ingredientId: ingredient[slug] ?? '',
        portions: count,
      })),
      quantity,
    });
    await schema.prisma.sandbox.createMany({
      data: [sandbox1, sandbox2].map((id) => ({
        id,
        ipHash: 'test',
        expiresAt: new Date('2099-01-01T00:00:00.000Z'),
      })),
    });
    realAdmin = await client.user('ADMIN');
    admin1 = await client.user('ADMIN', sandbox1);
    admin2 = await client.user('ADMIN', sandbox2);
    const real = await client.user();
    const guest1 = await client.user('CUSTOMER', sandbox1);
    const guest2 = await client.user('CUSTOMER', sandbox2);
    const seedGuest = await client.user('CUSTOMER', SEED_SANDBOX_ID);
    const plan = { rice: 1, salmon: 1, edamame: 1, shoyu: 1 };
    const doubleSalmon = { rice: 1, salmon: 2, shoyu: 1 };
    const brownTuna = { 'brown-rice': 1, tuna: 1, avocado: 1, cucumber: 1, ponzu: 1 };
    const orders: [Actor, LineInput, number, 'DELIVERED' | 'CANCELLED' | 'PLACED', string][] = [
      [real, bowl(plan, 1), 115_000, 'DELIVERED', '2026-12-01T05:00:00Z'],
      [real, side('miso-soup', 2), 65_000, 'DELIVERED', '2026-12-01T23:30:00Z'],
      [real, bowl(doubleSalmon, 1), 150_000, 'DELIVERED', '2026-12-02T10:00:00Z'],
      [real, bowl(doubleSalmon, 2), 285_000, 'CANCELLED', '2026-12-02T03:00:00Z'],
      [real, side('miso-soup', 1), 40_000, 'PLACED', '2026-12-03T01:00:00Z'],
      [real, bowl(brownTuna, 2), 249_000, 'DELIVERED', '2026-12-03T03:00:00Z'],
      [real, side('miso-soup', 1), 40_000, 'DELIVERED', '2026-11-30T16:59:00Z'],
      [real, side('miso-soup', 1), 40_000, 'DELIVERED', '2026-12-03T17:00:00Z'],
      [guest1, side('gyoza', 1), 60_000, 'DELIVERED', '2026-12-02T04:00:00Z'],
      [guest2, side('gyoza', 2), 105_000, 'DELIVERED', '2026-12-02T05:00:00Z'],
      [seedGuest, side('miso-soup', 1), 40_000, 'DELIVERED', '2026-12-03T02:00:00Z'],
    ];
    for (const [owner, line, totalVnd, status, createdAt] of orders) {
      const { id } = orderOf(await client.place(owner, cashOrder([line], totalVnd)));
      if (status === 'CANCELLED') expect((await client.cancel(owner, id)).status).toBe(200);
      if (status === 'DELIVERED')
        for (const to of ['PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'])
          expect((await client.transition(realAdmin, id, { to })).status).toBe(200);
      await schema.prisma.order.update({ where: { id }, data: { createdAt: new Date(createdAt) } });
    }
  });

  afterAll(async () => {
    await client.app.close();
  });

  it('revenue counts only DELIVERED orders and matches a hand-computed total', async () => {
    const view = await stats(realAdmin);
    expect(revenue(view)).toEqual(['2026-12-01 115000', '2026-12-02 380000', '2026-12-03 289000']);
    expect(view.revenueByDay.reduce((sum, day) => sum + day.revenueVnd, 0)).toBe(784_000);
  });

  it('an order at 23:30 UTC falls on the next local day, and a range ends at local midnight', async () => {
    expect(revenue(await stats(realAdmin, '?from=2026-12-01&to=2026-12-01'))).toEqual([
      '2026-12-01 115000',
    ]);
    expect(revenue(await stats(realAdmin, '?from=2026-12-02&to=2026-12-02'))).toEqual([
      '2026-12-02 380000',
    ]);
    expect((await stats(realAdmin, '?from=2026-12-04&to=2026-12-04')).ordersByStatus).toEqual({
      ...ZERO_STATUSES,
      DELIVERED: 1,
    });
  });

  it('sandbox 1’s admin does not see sandbox 2’s revenue; both see the seed sandbox’s', async () => {
    expect(revenue(await stats(admin1))).toEqual([
      '2026-12-01 0',
      '2026-12-02 60000',
      '2026-12-03 40000',
    ]);
    expect(revenue(await stats(admin2))).toEqual([
      '2026-12-01 0',
      '2026-12-02 105000',
      '2026-12-03 40000',
    ]);
    expect((await stats(admin1)).ordersByStatus).toEqual({ ...ZERO_STATUSES, DELIVERED: 2 });
  });

  it('counts every order of the range by status, and averages the DELIVERED ones', async () => {
    const view = await stats(realAdmin);
    expect(view.ordersByStatus).toEqual({
      ...ZERO_STATUSES,
      PLACED: 1,
      DELIVERED: 7,
      CANCELLED: 1,
    });
    expect(view.averageOrderVnd).toBe(112_000);
  });

  it('ranks the top 5 products and custom-bowl ingredients by quantity, and averages custom-bowl kcal per bowl, from DELIVERED orders', async () => {
    const view = await stats(realAdmin);
    expect(ranked(view.topProducts)).toEqual(['Miso soup 3', 'Vegetable gyoza 3']);
    expect(ranked(view.topIngredients)).toEqual([
      'Salmon 3',
      'Avocado 2',
      'Brown rice 2',
      'Cucumber 2',
      'Ponzu 2',
    ]);
    expect(view.averageBowlKcal).toBe(522);
  });

  it('answers a range without orders with zeros and no averages', async () => {
    expect(await stats(realAdmin, '?from=2026-11-29&to=2026-11-29')).toEqual({
      revenueByDay: [{ day: '2026-11-29', revenueVnd: 0 }],
      ordersByStatus: ZERO_STATUSES,
      averageOrderVnd: null,
      topProducts: [],
      topIngredients: [],
      averageBowlKcal: null,
    });
  });

  it('takes up to 366 days and refuses a longer range or one that ends before it starts', async () => {
    expect((await stats(realAdmin, '?from=2025-12-02&to=2026-12-02')).revenueByDay).toHaveLength(
      366,
    );
    for (const search of [
      '?from=2025-12-01&to=2026-12-02',
      '?from=2026-12-03&to=2026-12-01',
      '?from=2026-12-01',
      '?from=2026-12-01&to=2026-13-01',
    ])
      expectProblem(
        await client.call('GET', `/admin/stats${search}`, { actor: realAdmin }),
        400,
        'VALIDATION_FAILED',
      );
  });
});
