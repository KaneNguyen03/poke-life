import { randomUUIDv7 } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type {
  IngredientView,
  OrderTotals,
  OrderView,
  PlaceOrderBody,
  ProductView,
} from '@poke-life/contracts';
import { initialOrderStatus } from '@poke-life/domain';
import { Prisma } from '@prisma/client';
import type { Actor } from '../../common/actor.js';
import { AppError } from '../../common/app-error.js';
import { OrderEvents, type OrderStatusChanged } from '../../common/order-events.js';
import { CatalogService } from '../catalog/catalog.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { priceOrder, type PricedLine } from './order-pricing.js';
import { orderInclude, toOrderView } from './order.views.js';
import { requestHash } from './request-hash.js';

export interface PlacedOrder {
  order: OrderView;
  created: boolean;
}

interface OrderDraft {
  userId: string;
  idempotencyKey: string;
  hash: string;
  body: PlaceOrderBody;
  lines: PricedLine[];
  totals: OrderTotals;
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

function withAscendingIds<T extends object>(items: readonly T[]): (T & { id: string })[] {
  let previous = '';
  return items.map((item) => {
    let id = randomUUIDv7();
    while (id <= previous) id = randomUUIDv7();
    previous = id;
    return { ...item, id };
  });
}

@Injectable()
export class OrderPlacement {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(CatalogService) private readonly catalog: CatalogService,
    @Inject(OrderEvents) private readonly events: OrderEvents,
  ) {}

  async place(actor: Actor, idempotencyKey: string, body: PlaceOrderBody): Promise<PlacedOrder> {
    const hash = requestHash(body);
    const earlier = await this.replay(actor.userId, idempotencyKey, hash);
    if (earlier) return earlier;

    const { lines, totals } = priceOrder(
      body.lines,
      await this.ingredientsFor(body),
      await this.productsFor(body),
    );
    if (totals.totalVnd !== body.expectedTotalVnd)
      throw new AppError('CART_STALE', 'Prices changed since the cart was filled.', { totals });

    const draft = { userId: actor.userId, idempotencyKey, hash, body, lines, totals };
    try {
      const placed = await this.prisma.$transaction((tx) => this.write(tx, draft));
      this.events.publish({ ...placed, userId: actor.userId, from: null });
      const row = await this.prisma.order.findUniqueOrThrow({
        where: { id: placed.orderId },
        include: orderInclude,
      });
      return { order: toOrderView(row), created: true };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const twin = await this.replay(actor.userId, idempotencyKey, hash);
      if (!twin) throw error;
      return twin;
    }
  }

  private async replay(
    userId: string,
    idempotencyKey: string,
    hash: string,
  ): Promise<PlacedOrder | null> {
    const row = await this.prisma.order.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey } },
      include: orderInclude,
    });
    if (!row) return null;
    if (row.requestHash !== hash)
      throw new AppError(
        'IDEMPOTENCY_KEY_REUSED',
        'This Idempotency-Key was already used for a different order.',
      );
    return { order: toOrderView(row), created: false };
  }

  private async ingredientsFor(body: PlaceOrderBody): Promise<IngredientView[]> {
    return body.lines.some((line) => line.kind === 'CUSTOM_BOWL') ? this.catalog.ingredients() : [];
  }

  private async productsFor(body: PlaceOrderBody): Promise<Map<string, ProductView>> {
    const ids = new Set(
      body.lines.flatMap((line) => (line.kind === 'PRODUCT' ? [line.productId] : [])),
    );
    const found = await Promise.all([...ids].map((id) => this.catalog.productById(id)));
    return new Map(found.flatMap((product) => (product ? [[product.id, product] as const] : [])));
  }

  private async write(
    tx: Prisma.TransactionClient,
    draft: OrderDraft,
  ): Promise<Pick<OrderStatusChanged, 'orderId' | 'sandboxId' | 'to' | 'at'>> {
    const { body, totals } = draft;
    const user = await tx.user.findUnique({
      where: { id: draft.userId },
      select: { sandboxId: true },
    });
    if (!user) throw new AppError('UNAUTHENTICATED', 'This account no longer exists.');

    const orderId = randomUUIDv7();
    const status = initialOrderStatus(body.paymentMethod);
    await tx.order.create({
      data: {
        id: orderId,
        userId: draft.userId,
        sandboxId: user.sandboxId,
        status,
        ...totals,
        contactName: body.contactName,
        phone: body.phone,
        address: body.address,
        note: body.note ?? null,
        idempotencyKey: draft.idempotencyKey,
        requestHash: draft.hash,
      },
    });
    const lines = withAscendingIds(draft.lines);
    await tx.orderLine.createMany({
      data: lines.map(({ id, snapshot }) => ({ id, orderId, ...snapshot })),
    });
    await tx.orderLineIngredient.createMany({
      data: lines.flatMap(({ id, ingredients }) =>
        ingredients.map((ingredient) => ({ orderLineId: id, ...ingredient })),
      ),
    });
    const recorded = await tx.orderEvent.create({
      data: { id: randomUUIDv7(), orderId, from: null, to: status, actorId: null },
      select: { createdAt: true },
    });
    await tx.payment.create({
      data: {
        id: randomUUIDv7(),
        orderId,
        method: body.paymentMethod,
        status: 'PENDING',
        amountVnd: totals.totalVnd,
      },
    });
    return { orderId, sandboxId: user.sandboxId, to: status, at: recorded.createdAt };
  }
}
