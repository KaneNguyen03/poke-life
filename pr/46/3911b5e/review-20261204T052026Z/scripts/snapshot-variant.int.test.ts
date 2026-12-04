import { orderSchema } from '@poke-life/contracts';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Actor } from '../../src/common/actor.js';
import { useTestSchema } from '../setup/test-schema.js';
import {
  expectProblem,
  insertOrder,
  startOrdersApp,
  type OrdersClient,
} from '../orders/orders-client.js';

async function until(check: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error('Timed out waiting for the condition');
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

describe('QA variant (not part of the PR): the read race with the lock on order_events, read before payments', () => {
  const schema = useTestSchema();
  let client: OrdersClient;
  let customer: Actor;
  let productId: string;

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma);
    productId = (await client.productIds())['miso-soup'] ?? '';
    customer = await client.user();
  });
  afterAll(async () => {
    await client.app.close();
  });

  it.each([
    ['one order', (id: string) => client.order(customer, id)],
    ['the owner’s list', () => client.call('GET', '/orders', { actor: customer })],
  ])('reads %s from one snapshot when the order is deleted while its events are read', async (_read, read) => {
    const id = await insertOrder(schema.prisma, { userId: customer.userId, sandboxId: null, status: 'PLACED', productId });
    const other = new pg.Client({ connectionString: process.env.DATABASE_URL, options: `-c search_path="${schema.name}"` });
    await other.connect();
    try {
      await other.query('BEGIN');
      await other.query('LOCK TABLE order_events IN ACCESS EXCLUSIVE MODE');
      const reading = read(id);
      const statement = `SELECT %"${schema.name}"."order_events"%`;
      await until(async () => {
        const [row] = await schema.prisma.$queryRaw<{ waiting: number }[]>`
          SELECT count(*)::int AS waiting FROM pg_stat_activity WHERE wait_event_type = 'Lock' AND query LIKE ${statement}`;
        return row?.waiting === 1;
      });
      await other.query('DELETE FROM orders WHERE id = $1', [id]);
      await other.query('COMMIT');
      const reply = await reading;
      expect(reply.status).toBe(200);
      const views = orderSchema.array().parse([reply.body].flat());
      expect(views.find((view) => view.id === id)).toMatchObject({ status: 'PLACED', paymentStatus: 'PENDING' });
    } finally {
      await other.end();
    }
    expectProblem(await client.order(customer, id), 404, 'NOT_FOUND');
  });
});
