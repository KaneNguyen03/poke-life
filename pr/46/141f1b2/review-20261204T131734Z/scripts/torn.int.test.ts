import { writeFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Actor } from '../../src/common/actor.js';
import { PaymentExpiryScheduler } from '../../src/modules/payments/payment-expiry.scheduler.js';
import { useTestSchema } from '../setup/test-schema.js';
import { insertOrder, startOrdersApp, type OrdersClient } from '../orders/orders-client.js';

const ROUNDS = Number(process.env.QA_ROUNDS ?? 200);
const OUT = process.env.QA_OUT ?? '/tmp/torn.json';

describe('QA (not part of the PR): GET /orders/:id racing a transition, is the view ever torn?', () => {
  const schema = useTestSchema();
  let client: OrdersClient;
  let customer: Actor;
  let admin: Actor;
  let productId: string;

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma, { overrides: [{ provide: PaymentExpiryScheduler, useValue: {} }] });
    productId = (await client.productIds())['miso-soup'] ?? '';
    customer = await client.user();
    admin = await client.user('ADMIN');
  });
  afterAll(async () => {
    await client.app.close();
  });

  it(`${ROUNDS} rounds`, async () => {
    const torn: unknown[] = [];
    const seen: Record<string, number> = {};
    for (let i = 0; i < ROUNDS; i++) {
      const id = await insertOrder(schema.prisma, { userId: customer.userId, sandboxId: null, status: 'PLACED', productId });
      const delay = i % 8;
      const [, read] = await Promise.all([
        client.transition(admin, id, { to: 'PREPARING' }),
        new Promise((r) => setTimeout(r, delay)).then(() => client.order(customer, id)),
      ]);
      const view = read.body as { status: string; events: { to: string }[] };
      const key = `${read.status} ${view.status} last-event=${view.events?.at(-1)?.to} events=${view.events?.length}`;
      seen[key] = (seen[key] ?? 0) + 1;
      if (read.status === 200 && view.status !== view.events.at(-1)?.to) torn.push({ round: i, key });
    }
    writeFileSync(OUT, JSON.stringify({ rounds: ROUNDS, seen, tornCount: torn.length, torn: torn.slice(0, 5) }, null, 2));
    expect(torn).toEqual([]);
  }, 600_000);
});
