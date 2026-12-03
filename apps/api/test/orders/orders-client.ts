import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { orderSchema, problemSchema, type OrderView, type Problem } from '@poke-life/contracts';
import type {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import { expect } from 'vitest';
import { seed } from '../../prisma/seed/seed.js';
import type { Actor } from '../../src/common/actor.js';
import { AccessTokens } from '../../src/modules/auth/access-tokens.js';
import { PrismaService } from '../../src/modules/prisma/prisma.service.js';
import { startApp, type StartAppOptions } from '../setup/app.js';

export const FAKE_PASSWORD = 'fake-password-123';
export const CONTACT = {
  contactName: 'Fictional Customer',
  phone: '0900 000 000',
  address: '1 Fictional Street, District 1',
};

export interface Reply {
  status: number;
  body: unknown;
}

export type LineInput =
  | { kind: 'PRODUCT'; productId: string; quantity: number }
  | {
      kind: 'CUSTOM_BOWL';
      selection: { ingredientId: string; portions: number }[];
      quantity: number;
    };

export function cashOrder(lines: LineInput[], expectedTotalVnd: number) {
  return { paymentMethod: 'CASH_ON_DELIVERY', ...CONTACT, lines, expectedTotalVnd };
}

export function cardOrder(lines: LineInput[], expectedTotalVnd: number) {
  return { ...cashOrder(lines, expectedTotalVnd), paymentMethod: 'SIMULATED_CARD' };
}

export function orderOf(reply: Reply): OrderView {
  return orderSchema.parse(reply.body);
}

export function problemOf(reply: Reply): Problem {
  return problemSchema.parse(reply.body);
}

export function expectProblem(reply: Reply, status: number, code: string): Problem {
  expect({ status: reply.status, code: problemOf(reply).code }).toEqual({ status, code });
  return problemOf(reply);
}

export class OrdersClient {
  constructor(
    readonly app: INestApplication,
    readonly baseUrl: string,
    readonly prisma: PrismaClient,
  ) {}

  token(actor: Actor): string {
    return this.app.get(AccessTokens).sign(actor);
  }

  async user(role: Actor['role'] = 'CUSTOMER', sandboxId: string | null = null): Promise<Actor> {
    const userId = randomUUID();
    await this.prisma.user.create({
      data: {
        id: userId,
        email: `${userId}@example.test`,
        name: 'Fictional user',
        role,
        sandboxId,
        passwordHash: 'not-a-real-hash',
      },
    });
    return { userId, role, sandboxId };
  }

  async call(
    method: string,
    path: string,
    options: { actor?: Actor; token?: string; body?: unknown; headers?: Record<string, string> },
  ): Promise<Reply> {
    const token = options.token ?? (options.actor ? this.token(options.actor) : undefined);
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
        ...options.headers,
      },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : undefined };
  }

  place(actor: Actor, body: unknown, key: string = randomUUID()): Promise<Reply> {
    return this.call('POST', '/orders', { actor, body, headers: { 'idempotency-key': key } });
  }

  order(actor: Actor, id: string): Promise<Reply> {
    return this.call('GET', `/orders/${id}`, { actor });
  }

  cancel(actor: Actor, id: string): Promise<Reply> {
    return this.call('POST', `/orders/${id}/cancel`, { actor });
  }

  transition(actor: Actor, id: string, body: { to: string; reason?: string }): Promise<Reply> {
    return this.call('POST', `/admin/orders/${id}/transition`, { actor, body });
  }

  simulate(actor: Actor, id: string, outcome: string): Promise<Reply> {
    return this.call('POST', `/payments/${id}/simulate`, { actor, body: { outcome } });
  }

  adminOrders(actor: Actor, search = ''): Promise<Reply> {
    return this.call('GET', `/admin/orders${search}`, { actor });
  }

  async ingredientIds(): Promise<Record<string, string>> {
    const rows = await this.prisma.ingredient.findMany({ select: { id: true, slug: true } });
    return Object.fromEntries(rows.map((row) => [row.slug, row.id]));
  }

  async productIds(): Promise<Record<string, string>> {
    const rows = await this.prisma.product.findMany({ select: { id: true, slug: true } });
    return Object.fromEntries(rows.map((row) => [row.slug, row.id]));
  }

  async rowCounts(where: Prisma.OrderWhereInput = {}) {
    const orders = await this.prisma.order.findMany({ where, select: { id: true } });
    const orderId = { in: orders.map((order) => order.id) };
    return {
      orders: orders.length,
      lines: await this.prisma.orderLine.count({ where: { orderId } }),
      ingredients: await this.prisma.orderLineIngredient.count({
        where: { orderLine: { orderId } },
      }),
      events: await this.prisma.orderEvent.count({ where: { orderId } }),
      payments: await this.prisma.payment.count({ where: { orderId } }),
    };
  }
}

export async function startOrdersApp(
  prisma: PrismaClient,
  options: StartAppOptions = {},
): Promise<OrdersClient> {
  await seed(prisma, { profile: 'dev', devAccountPassword: FAKE_PASSWORD });
  const { app, baseUrl } = await startApp({
    ...options,
    overrides: [{ provide: PrismaService, useValue: prisma }, ...(options.overrides ?? [])],
  });
  return new OrdersClient(app, baseUrl, prisma);
}

export async function insertOrder(
  prisma: PrismaClient,
  order: {
    id?: string;
    userId: string;
    sandboxId: string | null;
    status: OrderStatus;
    productId: string;
    payment?: { method: PaymentMethod; status: PaymentStatus };
    createdAt?: Date;
  },
): Promise<string> {
  const id = order.id ?? randomUUID();
  await prisma.order.create({
    data: {
      id,
      userId: order.userId,
      sandboxId: order.sandboxId,
      status: order.status,
      subtotalVnd: 100_000,
      deliveryFeeVnd: 15_000,
      totalVnd: 115_000,
      totalKcal: 100,
      ...CONTACT,
      idempotencyKey: randomUUID(),
      requestHash: 'fixture',
      ...(order.createdAt ? { createdAt: order.createdAt } : {}),
      lines: {
        create: {
          id: randomUUID(),
          kind: 'PRODUCT',
          productId: order.productId,
          nameEn: 'Fixture product',
          nameVi: 'Sản phẩm',
          unitPriceVnd: 100_000,
          unitKcal: 100,
          quantity: 1,
        },
      },
      events: { create: { id: randomUUID(), to: order.status } },
      payment: {
        create: {
          id: randomUUID(),
          ...(order.payment ?? { method: 'CASH_ON_DELIVERY', status: 'PENDING' }),
          amountVnd: 115_000,
        },
      },
    },
  });
  return id;
}
