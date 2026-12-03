import { randomUUID } from 'node:crypto';
import type { OrderStatus } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Actor } from '../../src/common/actor.js';
import { SEED_SANDBOX_ID } from '../../src/modules/demo/sandbox.constants.js';
import { useTestSchema } from '../setup/test-schema.js';
import {
  cashOrder,
  insertOrder,
  orderOf,
  problemOf,
  startOrdersApp,
  type LineInput,
  type OrdersClient,
  type Reply,
} from '../orders/orders-client.js';

const S = ['AWAITING_PAYMENT', 'PLACED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'] as const;

const ADMIN_NO_REASON: Record<string, string[]> = {
  AWAITING_PAYMENT: ['409', '409', '409', '409', '409', '409'],
  PLACED: ['409', '409', '200', '409', '409', '200'],
  PREPARING: ['409', '409', '409', '200', '409', '200'],
  OUT_FOR_DELIVERY: ['409', '409', '409', '409', '200', '400'],
  DELIVERED: ['409', '409', '409', '409', '409', '409'],
  CANCELLED: ['409', '409', '409', '409', '409', '409'],
};
const OWNER_CANCEL: Record<string, string> = {
  AWAITING_PAYMENT: '200',
  PLACED: '200',
  PREPARING: '409',
  OUT_FOR_DELIVERY: '409',
  DELIVERED: '409',
  CANCELLED: '409',
};
const code = (r: Reply) =>
  r.status === 200 ? '200' : `${r.status}:${problemOf(r).code}`.replace(/^(\d+):.*/, '$1');
const full = (r: Reply) => (r.status === 200 ? '200' : `${r.status} ${problemOf(r).code}`);

describe('QA probes on PR 38', () => {
  const schema = useTestSchema();
  let client: OrdersClient;
  let productId: string;
  let ingredient: Record<string, string>;
  const sandbox1 = randomUUID();
  const sandbox2 = randomUUID();

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma);
    productId = (await client.productIds())['miso-soup'] ?? '';
    ingredient = await client.ingredientIds();
    const tomorrow = new Date(Date.now() + 86_400_000);
    await schema.prisma.sandbox.createMany({
      data: [
        { id: sandbox1, ipHash: 'qa', expiresAt: tomorrow },
        { id: sandbox2, ipHash: 'qa', expiresAt: tomorrow },
      ],
    });
  });
  afterAll(async () => {
    await client.app.close();
  });

  const orderIn = (status: OrderStatus, owner: Actor) =>
    insertOrder(schema.prisma, { userId: owner.userId, sandboxId: owner.sandboxId, status, productId });

  for (const who of ['real admin', 'sandbox admin on its own sandbox'] as const) {
    it(`admin route, ${who}: all 36 pairs without a reason match design §5.4`, async () => {
      const sbx = who === 'real admin' ? null : sandbox1;
      const admin = await client.user('ADMIN', sbx);
      const owner = await client.user('CUSTOMER', sbx);
      const got: Record<string, string[]> = {};
      for (const from of S) {
        got[from] = [];
        for (const to of S) {
          const id = await orderIn(from, owner);
          const r = await client.transition(admin, id, { to });
          got[from].push(code(r));
          const row = await schema.prisma.order.findUniqueOrThrow({ where: { id } });
          expect(row.status).toBe(r.status === 200 ? to : from);
          const events = await schema.prisma.orderEvent.count({ where: { orderId: id } });
          expect(events).toBe(r.status === 200 ? 2 : 1);
          if (r.status === 409) expect(problemOf(r).code).toBe('ORDER_INVALID_TRANSITION');
        }
      }
      expect(got).toEqual(ADMIN_NO_REASON);
    });
  }

  it('OUT_FOR_DELIVERY → CANCELLED: blank, whitespace-only, tab/newline and real reason', async () => {
    const admin = await client.user('ADMIN');
    const owner = await client.user();
    const out: Record<string, string> = {};
    for (const [name, reason] of [
      ['absent', undefined],
      ['empty', ''],
      ['spaces', '   '],
      ['tab-newline', '\t\n '],
      ['nbsp', ' '],
      ['real', 'Nobody home'],
    ] as const) {
      const id = await orderIn('OUT_FOR_DELIVERY', owner);
      const r = await client.transition(admin, id, reason === undefined ? { to: 'CANCELLED' } : { to: 'CANCELLED', reason });
      out[name] = full(r);
      if (r.status === 200) expect(orderOf(r).events.at(-1)?.reason).toBe(reason);
    }
    expect(out).toEqual({
      absent: '400 VALIDATION_FAILED',
      empty: '400 VALIDATION_FAILED',
      spaces: '400 VALIDATION_FAILED',
      'tab-newline': '400 VALIDATION_FAILED',
      nbsp: '400 VALIDATION_FAILED',
      real: '200',
    });
  });

  it('owner cancel route from every status, and other callers', async () => {
    const owner = await client.user();
    const got: Record<string, string> = {};
    for (const from of S) {
      const id = await orderIn(from, owner);
      const r = await client.cancel(owner, id);
      got[from] = code(r);
      if (r.status === 200) expect(orderOf(r).events.at(-1)).toMatchObject({ from, to: 'CANCELLED', by: 'owner' });
    }
    expect(got).toEqual(OWNER_CANCEL);
    const id = await orderIn('PLACED', owner);
    expect(full(await client.cancel(await client.user('ADMIN'), id))).toBe('404 NOT_FOUND');
    expect(full(await client.cancel(await client.user('ADMIN', sandbox1), id))).toBe('404 NOT_FOUND');
    expect(full(await client.transition(owner, id, { to: 'CANCELLED' }))).toBe('403 FORBIDDEN');
    expect(full(await client.transition(await client.user('ADMIN'), id, { to: 'SHIPPED' }))).toBe('400 VALIDATION_FAILED');
  });

  it('sandbox 2 admin sees and moves none of sandbox 1’s orders, by any target, list filter or page', async () => {
    const c1 = await client.user('CUSTOMER', sandbox1);
    const ids1 = [];
    for (const st of S) ids1.push(await orderIn(st, c1));
    const admin2 = await client.user('ADMIN', sandbox2);
    const seen = new Set<string>();
    for (const search of ['', '?limit=1', ...S.map((s) => `?status=${s}`)]) {
      const r = await client.adminOrders(admin2, search);
      expect(r.status).toBe(200);
      for (const o of r.body as { id: string }[]) seen.add(o.id);
    }
    let cursor = '';
    for (let i = 0; i < 100; i++) {
      const r = await client.adminOrders(admin2, `?limit=1${cursor}`);
      const page = r.body as { id: string; number: number }[];
      if (page.length === 0) break;
      for (const o of page) seen.add(o.id);
      cursor = `&cursor=${page.at(-1)?.number}`;
    }
    for (const id of ids1) expect(seen.has(id)).toBe(false);
    for (const id of ids1)
      for (const to of S) expect(full(await client.transition(admin2, id, { to, reason: 'x' }))).toBe('404 NOT_FOUND');
    for (const id of ids1) expect(full(await client.order(admin2, id))).toBe('404 NOT_FOUND');
    const rows = await schema.prisma.order.findMany({ where: { id: { in: ids1 } }, select: { status: true, version: true } });
    expect(rows.map((r) => r.version)).toEqual(rows.map(() => 0));
    const seedGuest = await client.user('CUSTOMER', SEED_SANDBOX_ID);
    const seedOrder = await orderIn('PLACED', seedGuest);
    const admin1 = await client.user('ADMIN', sandbox1);
    expect((await client.adminOrders(admin1)).body as { id: string }[]).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: seedOrder })]),
    );
    for (const to of S) expect(full(await client.transition(admin1, seedOrder, { to, reason: 'x' }))).toBe('403 DEMO_READ_ONLY');
  });

  for (const table of ['order_lines', 'order_line_ingredients', 'order_events'] as const) {
    it(`a failure injected on insert into ${table} leaves no order, line, ingredient, event or payment`, async () => {
      const fn = `qa_refuse_${table}`;
      await schema.prisma.$executeRawUnsafe(
        `CREATE FUNCTION ${fn}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'qa injected'; END $$`,
      );
      await schema.prisma.$executeRawUnsafe(
        `CREATE TRIGGER ${fn} BEFORE INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION ${fn}()`,
      );
      const customer = await client.user();
      const lines: LineInput[] = [
        {
          kind: 'CUSTOM_BOWL',
          selection: ['rice', 'salmon', 'shoyu'].map((slug) => ({ ingredientId: ingredient[slug] ?? '', portions: 1 })),
          quantity: 1,
        },
        { kind: 'PRODUCT', productId, quantity: 1 },
      ];
      const r = await client.place(customer, cashOrder(lines, 130_000));
      await schema.prisma.$executeRawUnsafe(`DROP TRIGGER ${fn} ON ${table}`);
      expect(full(r)).toBe('500 INTERNAL');
      expect(await client.rowCounts({ userId: customer.userId })).toEqual({
        orders: 0,
        lines: 0,
        ingredients: 0,
        events: 0,
        payments: 0,
      });
      const orphans = await schema.prisma.$queryRawUnsafe<{ n: number }[]>(
        `SELECT (SELECT count(*) FROM order_lines l WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.id = l.order_id))::int
              + (SELECT count(*) FROM payments p WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.id = p.order_id))::int AS n`,
      );
      expect(orphans[0]?.n).toBe(0);
    });
  }

  it('a failure injected on the transition’s event insert leaves the order as it was', async () => {
    const admin = await client.user('ADMIN');
    const owner = await client.user();
    const id = await orderIn('PLACED', owner);
    await schema.prisma.$executeRawUnsafe(
      `CREATE FUNCTION qa_refuse_event() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW."from" IS NOT NULL THEN RAISE EXCEPTION 'qa injected'; END IF; RETURN NEW; END $$`,
    );
    await schema.prisma.$executeRawUnsafe(
      'CREATE TRIGGER qa_refuse_event BEFORE INSERT ON order_events FOR EACH ROW EXECUTE FUNCTION qa_refuse_event()',
    );
    const r = await client.transition(admin, id, { to: 'PREPARING' });
    await schema.prisma.$executeRawUnsafe('DROP TRIGGER qa_refuse_event ON order_events');
    expect(full(r)).toBe('500 INTERNAL');
    expect(await schema.prisma.order.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: 'PLACED', version: 0 });
    expect(await schema.prisma.orderEvent.count({ where: { orderId: id } })).toBe(1);
  });

  it('a transition whose transaction fails at COMMIT leaves neither the status change nor its event', async () => {
    const admin = await client.user('ADMIN');
    const owner = await client.user();
    const id = await orderIn('PLACED', owner);
    await schema.prisma.$executeRawUnsafe(
      `CREATE FUNCTION qa_refuse_commit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'qa injected at commit'; END $$`,
    );
    await schema.prisma.$executeRawUnsafe(
      'CREATE CONSTRAINT TRIGGER qa_refuse_commit AFTER UPDATE ON orders DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION qa_refuse_commit()',
    );
    const r = await client.transition(admin, id, { to: 'PREPARING' });
    await schema.prisma.$executeRawUnsafe('DROP TRIGGER qa_refuse_commit ON orders');
    expect(full(r)).toBe('500 INTERNAL');
    expect(await schema.prisma.order.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: 'PLACED', version: 0 });
    expect(await schema.prisma.orderEvent.count({ where: { orderId: id } })).toBe(1);
  });

  it('same key, one top-level field changed: 422 for each field', async () => {
    const customer = await client.user();
    const key = randomUUID();
    const base = { ...cashOrder([{ kind: 'PRODUCT', productId, quantity: 1 }], 40_000), note: 'Ring' };
    expect((await client.place(customer, base, key)).status).toBe(201);
    const got: Record<string, string> = {};
    for (const [field, value] of [
      ['address', '2 Other Street'],
      ['contactName', 'Other Name'],
      ['phone', '0911 111 111'],
      ['note', 'Knock'],
      ['expectedTotalVnd', 40_001],
      ['paymentMethod', 'SIMULATED_CARD'],
    ] as const)
      got[field] = full(await client.place(customer, { ...base, [field]: value }, key));
    expect(got).toEqual({
      address: '422 IDEMPOTENCY_KEY_REUSED',
      contactName: '422 IDEMPOTENCY_KEY_REUSED',
      phone: '422 IDEMPOTENCY_KEY_REUSED',
      note: '422 IDEMPOTENCY_KEY_REUSED',
      expectedTotalVnd: '422 IDEMPOTENCY_KEY_REUSED',
      paymentMethod: '422 IDEMPOTENCY_KEY_REUSED',
    });
  });

  it('prices only on the server: a body with the plan bowl and the soup, expected 185,000', async () => {
    const plan: LineInput = {
      kind: 'CUSTOM_BOWL',
      selection: [
        { ingredientId: ingredient.rice ?? '', portions: 1 },
        { ingredientId: ingredient.salmon ?? '', portions: 2 },
        { ingredientId: ingredient.edamame ?? '', portions: 1 },
        { ingredientId: ingredient.shoyu ?? '', portions: 1 },
      ],
      quantity: 3,
    };
    const r = await client.place(await client.user(), cashOrder([plan, { kind: 'PRODUCT', productId, quantity: 2 }], 3 * 145_000 + 2 * 25_000 + 15_000));
    expect(r.status).toBe(201);
    expect(orderOf(r)).toMatchObject({ subtotalVnd: 485_000, deliveryFeeVnd: 15_000, totalVnd: 500_000, totalKcal: 3 * 705 + 2 * 40 });
  });
});
