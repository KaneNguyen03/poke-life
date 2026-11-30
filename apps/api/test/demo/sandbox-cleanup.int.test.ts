import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { sandboxSessionResponseSchema, sessionResponseSchema } from '@poke-life/contracts';
import type { PrismaClient } from '@prisma/client';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp } from '../setup/app.js';
import { DemoClient, ManualClock, ORIGIN } from '../setup/demo-client.js';
import { useTestSchema } from '../setup/test-schema.js';
import { Clock } from '../../src/modules/auth/clock.js';
import { PrismaService } from '../../src/modules/prisma/prisma.service.js';
import {
  SANDBOX_CLEANUP_ADVISORY_LOCK,
  SandboxCleanup,
} from '../../src/modules/demo/sandbox-cleanup.js';
import {
  SEED_SANDBOX_EXPIRES_AT,
  SEED_SANDBOX_ID,
} from '../../src/modules/demo/sandbox.constants.js';

const MINUTE = 60_000;

describe('sandbox cleanup', () => {
  const schema = useTestSchema();
  const clock = new ManualClock();
  let app: INestApplication;
  let demo: DemoClient;
  let cleanup: SandboxCleanup;
  let ipCounter = 0;
  const ip = () => `203.0.113.${++ipCounter}`;
  const ingredientId = randomUUID();
  const productId = randomUUID();
  const realUserId = randomUUID();

  beforeAll(async () => {
    const db = schema.prisma;
    await db.ingredient.create({
      data: {
        id: ingredientId,
        slug: 'salmon',
        nameEn: 'Salmon',
        nameVi: 'Cá hồi',
        category: 'PROTEIN',
        kcalPerPortion: 180,
        priceVnd: 40_000,
        portionGrams: 80,
      },
    });
    await db.product.create({
      data: {
        id: productId,
        slug: 'edamame-side',
        kind: 'SIDE',
        nameEn: 'Edamame',
        nameVi: 'Đậu nành',
        descEn: 'Side',
        descVi: 'Món phụ',
        priceVnd: 30_000,
        kcal: 120,
      },
    });
    await db.sandbox.create({
      data: { id: SEED_SANDBOX_ID, ipHash: 'seed', expiresAt: SEED_SANDBOX_EXPIRES_AT },
    });
    await db.user.create({
      data: {
        id: realUserId,
        email: 'real@example.test',
        name: 'Real',
        passwordHash: 'not-a-real-hash',
      },
    });
    await placeOrder(db, realUserId, null);
    let baseUrl: string;
    ({ app, baseUrl } = await startApp({
      env: { TRUSTED_PROXY_IPS: ['127.0.0.1'], REGISTRATION_ENABLED: false, WEB_ORIGINS: [ORIGIN] },
      overrides: [
        { provide: PrismaService, useValue: schema.prisma },
        { provide: Clock, useValue: clock },
      ],
    }));
    demo = new DemoClient(baseUrl);
    cleanup = app.get(SandboxCleanup);
  });

  afterAll(async () => {
    await app.close();
  });

  async function placeOrder(
    db: PrismaClient,
    userId: string,
    sandboxId: string | null,
    actorId?: string,
  ) {
    const orderId = randomUUID();
    await db.order.create({
      data: {
        id: orderId,
        userId,
        sandboxId,
        status: 'PLACED',
        subtotalVnd: 100_000,
        deliveryFeeVnd: 15_000,
        totalVnd: 115_000,
        totalKcal: 300,
        contactName: 'Fictional Name',
        phone: '0900000000',
        address: '1 Fictional Street',
        idempotencyKey: randomUUID(),
        requestHash: 'test',
        lines: {
          create: [
            {
              id: randomUUID(),
              kind: 'PRODUCT',
              productId,
              nameEn: 'Edamame',
              nameVi: 'Đậu nành',
              unitPriceVnd: 30_000,
              unitKcal: 120,
              quantity: 1,
            },
            {
              id: randomUUID(),
              kind: 'CUSTOM_BOWL',
              nameEn: 'Custom bowl',
              nameVi: 'Bát tự chọn',
              unitPriceVnd: 70_000,
              unitKcal: 180,
              quantity: 1,
              ingredients: {
                create: [{ ingredientId, portions: 1, kcalPerPortion: 180, priceVnd: 40_000 }],
              },
            },
          ],
        },
        events: {
          create: [
            { id: randomUUID(), to: 'AWAITING_PAYMENT' },
            { id: randomUUID(), from: 'AWAITING_PAYMENT', to: 'PLACED', actorId: actorId ?? null },
          ],
        },
        payment: {
          create: {
            id: randomUUID(),
            method: 'SIMULATED_CARD',
            status: 'SUCCEEDED',
            amountVnd: 115_000,
          },
        },
      },
    });
    return orderId;
  }

  async function sandboxThroughEveryFlow(): Promise<string> {
    const { body, jar } = await demo.createSandbox(ip());
    const session = sandboxSessionResponseSchema.parse(body);
    expect((await demo.adminSession(ip(), session.accessToken, jar)).status).toBe(204);
    const admin = sessionResponseSchema.parse(
      await (await demo.refresh(ip(), 'admin', jar)).json(),
    );
    const customer = sessionResponseSchema.parse(
      await (await demo.refresh(ip(), 'customer', jar)).json(),
    );
    const patched = await fetch(`${demo.baseUrl}/me`, {
      method: 'PATCH',
      headers: {
        authorization: `Bearer ${customer.accessToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ phone: '0900000000', locale: 'en' }),
    });
    expect(patched.status).toBe(200);
    await placeOrder(schema.prisma, session.user.id, session.sandbox.id, admin.user.id);
    await placeOrder(schema.prisma, session.user.id, session.sandbox.id);
    expect(await rowsOf(session.sandbox.id)).toMatchObject({ sandbox: 1, users: 2, orders: 2 });
    return session.sandbox.id;
  }

  async function expireAt(sandboxId: string, msAgo: number) {
    await schema.prisma.sandbox.update({
      where: { id: sandboxId },
      data: { expiresAt: new Date(clock.ms - msAgo) },
    });
  }

  const idsSeenIn = new Map<string, { userIds: Set<string>; orderIds: Set<string> }>();

  async function rowsOf(sandboxId: string) {
    const db = schema.prisma;
    const seen = idsSeenIn.get(sandboxId) ?? { userIds: new Set(), orderIds: new Set() };
    idsSeenIn.set(sandboxId, seen);
    for (const { id } of await db.user.findMany({ where: { sandboxId }, select: { id: true } }))
      seen.userIds.add(id);
    for (const { id } of await db.order.findMany({ where: { sandboxId }, select: { id: true } }))
      seen.orderIds.add(id);
    const userIds = [...seen.userIds];
    const orderIds = [...seen.orderIds];
    return {
      sandbox: await db.sandbox.count({ where: { id: sandboxId } }),
      users: await db.user.count({ where: { id: { in: userIds } } }),
      refreshTokens: await db.refreshToken.count({ where: { userId: { in: userIds } } }),
      orders: await db.order.count({ where: { id: { in: orderIds } } }),
      lines: await db.orderLine.count({ where: { orderId: { in: orderIds } } }),
      events: await db.orderEvent.count({ where: { orderId: { in: orderIds } } }),
      payments: await db.payment.count({ where: { orderId: { in: orderIds } } }),
    };
  }

  const GONE = {
    sandbox: 0,
    users: 0,
    refreshTokens: 0,
    orders: 0,
    lines: 0,
    events: 0,
    payments: 0,
  };

  it('removes a sandbox expired 20 minutes ago in which every flow wrote rows, completely, and keeps one expired 10 minutes ago', async () => {
    const old = await sandboxThroughEveryFlow();
    const recent = await sandboxThroughEveryFlow();
    const exactlyAtCutoff = await sandboxThroughEveryFlow();
    await expireAt(old, 20 * MINUTE);
    await expireAt(recent, 10 * MINUTE);
    await expireAt(exactlyAtCutoff, 15 * MINUTE);
    const before = await rowsOf(old);
    expect(before).toMatchObject({ sandbox: 1, users: 2, orders: 2, payments: 2 });
    expect(before.refreshTokens).toBeGreaterThanOrEqual(4);

    const result = await cleanup.run();
    expect(result.deleted).toBe(1);
    expect(result.cutoff.getTime()).toBe(clock.ms - 15 * MINUTE);
    expect(await rowsOf(old)).toEqual(GONE);
    expect(await rowsOf(recent)).toMatchObject({ sandbox: 1, users: 2, orders: 2 });
    expect(await rowsOf(exactlyAtCutoff)).toMatchObject({ sandbox: 1, users: 2, orders: 2 });
    await expireAt(recent, 20 * MINUTE);
    await expireAt(exactlyAtCutoff, 20 * MINUTE);
    expect((await cleanup.run()).deleted).toBe(2);
  });

  it('leaves the seed sandbox, real users, their orders and the catalog alone, even when the seed sandbox looks expired', async () => {
    const db = schema.prisma;
    const seedGuest = randomUUID();
    await db.user.create({
      data: {
        id: seedGuest,
        email: 'seed-guest@sandbox.invalid',
        name: 'Seed guest',
        passwordHash: 'not-a-real-hash',
        sandboxId: SEED_SANDBOX_ID,
      },
    });
    await placeOrder(db, seedGuest, SEED_SANDBOX_ID);
    const realWithoutOrders = randomUUID();
    await db.user.create({
      data: {
        id: realWithoutOrders,
        email: 'real-no-orders@example.test',
        name: 'Real, no orders',
        role: 'ADMIN',
        passwordHash: 'not-a-real-hash',
      },
    });
    await expireAt(SEED_SANDBOX_ID, 365 * 24 * 60 * MINUTE);
    const doomed = await sandboxThroughEveryFlow();
    await expireAt(doomed, 20 * MINUTE);
    const catalog = async () => ({
      ingredients: await db.ingredient.count(),
      products: await db.product.count(),
    });
    const catalogBefore = await catalog();

    expect((await cleanup.run()).deleted).toBe(1);
    expect(await rowsOf(doomed)).toEqual(GONE);
    expect(await rowsOf(SEED_SANDBOX_ID)).toMatchObject({ sandbox: 1, users: 1, orders: 1 });
    expect(await db.user.count({ where: { id: realUserId } })).toBe(1);
    expect(await db.order.count({ where: { userId: realUserId } })).toBe(1);
    expect(await db.user.count({ where: { id: realWithoutOrders } })).toBe(1);
    expect(await catalog()).toEqual(catalogBefore);
    await db.sandbox.update({
      where: { id: SEED_SANDBOX_ID },
      data: { expiresAt: SEED_SANDBOX_EXPIRES_AT },
    });
  });

  it('two overlapping runs both succeed and delete each sandbox once', async () => {
    const ids = [
      await sandboxThroughEveryFlow(),
      await sandboxThroughEveryFlow(),
      await sandboxThroughEveryFlow(),
    ];
    for (const id of ids) await expireAt(id, 20 * MINUTE);
    const results = await Promise.all([cleanup.run(), cleanup.run()]);
    expect(results.map((r) => r.deleted).sort()).toEqual([0, 3]);
    for (const id of ids) expect(await rowsOf(id)).toEqual(GONE);
  });

  it('waits while another run holds the cleanup lock, then deletes', async () => {
    const id = await sandboxThroughEveryFlow();
    await expireAt(id, 20 * MINUTE);
    const otherRun = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await otherRun.connect();
    const lock = String(SANDBOX_CLEANUP_ADVISORY_LOCK);
    try {
      await otherRun.query('SELECT pg_advisory_lock($1::bigint)', [lock]);
      let finished = false;
      const waiting = cleanup.run().then((result) => {
        finished = true;
        return result;
      });
      await new Promise((resolve) => setTimeout(resolve, 1_500));
      expect(finished).toBe(false);
      expect(await rowsOf(id)).toMatchObject({ sandbox: 1, users: 2 });

      await otherRun.query('SELECT pg_advisory_unlock($1::bigint)', [lock]);
      expect((await waiting).deleted).toBe(1);
      expect(await rowsOf(id)).toEqual(GONE);
    } finally {
      await otherRun.end();
    }
  });
});
