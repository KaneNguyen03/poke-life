import { describe, expect, it } from 'vitest';
import { SEED_SANDBOX_ID } from '../../src/modules/demo/sandbox.constants.js';
import { useTestSchema } from '../../test/setup/test-schema.js';
import { seedOrders } from './orders.js';
import { seed } from './seed.js';

const DEV = { profile: 'dev', devAccountPassword: 'test-password-1' } as const;
const DEC_19_10AM_LOCAL = new Date('2026-12-19T03:00:00.000Z');
const FORTY_DAYS_LATER = new Date('2027-01-28T03:00:00.000Z');

const daysFrom = (first: string, count: number) =>
  Array.from({ length: count }, (_, index) =>
    new Date(Date.parse(first) + index * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );

describe('seed orders: 60 days of fictional orders in the seed sandbox', () => {
  const db = useTestSchema();

  const localDays = () =>
    db.prisma.$queryRaw<{ day: string; orders: number }[]>`
      SELECT (created_at AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text AS day,
        count(*)::int AS orders
      FROM orders WHERE sandbox_id = ${SEED_SANDBOX_ID}::uuid GROUP BY 1 ORDER BY 1`;

  it('fills each of the 60 local days before the run, and none from the run’s own day on', async () => {
    await seed(db.prisma, DEV);
    const written = await seedOrders(db.prisma, DEC_19_10AM_LOCAL);
    const days = await localDays();
    expect(days.map(({ day }) => day)).toEqual(daysFrom('2026-10-20', 60));
    expect(days.every(({ orders }) => orders > 0)).toBe(true);
    expect(days.reduce((sum, { orders }) => sum + orders, 0)).toBe(written);
  });

  it('a seed run with the clock 40 days ahead still fills the last 30 days, and replaces the older run', async () => {
    await seedOrders(db.prisma, DEC_19_10AM_LOCAL);
    const written = await seedOrders(db.prisma, FORTY_DAYS_LATER);
    const days = await localDays();
    expect(days.map(({ day }) => day)).toEqual(daysFrom('2026-11-29', 60));
    expect(days.slice(-30).map(({ day }) => day)).toEqual(daysFrom('2026-12-29', 30));
    expect(days.every(({ orders }) => orders > 0)).toBe(true);
    expect(await db.prisma.order.count({ where: { sandboxId: SEED_SANDBOX_ID } })).toBe(written);
  });

  it('numbers its orders in the order they were placed, so the board shows the newest days first', async () => {
    await seedOrders(db.prisma, DEC_19_10AM_LOCAL);
    const ids = (orderBy: 'number' | 'createdAt') =>
      db.prisma.order
        .findMany({ where: { sandboxId: SEED_SANDBOX_ID }, orderBy: { [orderBy]: 'asc' } })
        .then((orders) => orders.map(({ id }) => id));
    expect(await ids('number')).toEqual(await ids('createdAt'));
  });

  it('writes orders that read as ordinary ones: real-looking names and addresses, totals that add up', async () => {
    await seedOrders(db.prisma, DEC_19_10AM_LOCAL);
    const orders = await db.prisma.order.findMany({
      where: { sandboxId: SEED_SANDBOX_ID },
      include: { lines: true, user: true, payment: true },
    });
    for (const order of orders) {
      const text = [order.contactName, order.address, order.user.name, order.user.email].join(' ');
      expect(text).not.toMatch(/test|mock|fake|demo|example|lorem|dummy/i);
      const subtotal = order.lines.reduce((sum, l) => sum + l.unitPriceVnd * l.quantity, 0);
      expect([order.subtotalVnd, order.totalVnd, order.payment?.amountVnd]).toEqual([
        subtotal,
        subtotal + 15_000,
        subtotal + 15_000,
      ]);
      expect(['DELIVERED', 'CANCELLED']).toContain(order.status);
    }
  });
});
