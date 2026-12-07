import { randomUUIDv7 } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type {
  AdminOrderPageQuery,
  OrderPageQuery,
  OrderView,
  PlaceOrderBody,
  TransitionBody,
} from '@poke-life/contracts';
import {
  canTransition,
  transitionRequiresReason,
  type OrderActor,
  type OrderStatus,
} from '@poke-life/domain';
import { Prisma } from '@prisma/client';
import type { Actor } from '../../common/actor.js';
import { AppError } from '../../common/app-error.js';
import { OrderEvents } from '../../common/order-events.js';
import { scopeFor } from '../demo/scope.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { OrderPlacement, type PlacedOrder } from './order-placement.js';
import { orderInclude, toOrderView } from './order.views.js';
import { paymentStatusAfter, type CardOutcome } from './payment-step.js';

/** A status change asked of `OrdersService.applyEvent`. */
export interface OrderEventInput {
  orderId: string;
  to: OrderStatus;
  actor: OrderActor;
  /** The acting user; null when the system acts (payments, expiry). */
  actorId: string | null;
  reason?: string | undefined;
  /** Narrows which orders this caller may move, for example `{ userId }` for an owner. */
  where: Prisma.OrderWhereInput;
  /** The simulated card's answer. Decline and expiry are the same order transition, so it says which. */
  cardOutcome?: CardOutcome | undefined;
}

const notFound = () => new AppError('NOT_FOUND', 'No such order.');
const conflict = () => new AppError('ORDER_CONFLICT', 'The order changed meanwhile; reload it.');
const busy = () => new AppError('UNAVAILABLE', 'The order is busy; try again.');
const isExpiredTransaction = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2028';

/** Owns `Order` and its children (design §6.6): placing, reading and moving orders. */
@Injectable()
export class OrdersService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(OrderPlacement) private readonly placement: OrderPlacement,
    @Inject(OrderEvents) private readonly events: OrderEvents,
  ) {}

  place(actor: Actor, idempotencyKey: string, body: PlaceOrderBody): Promise<PlacedOrder> {
    return this.placement.place(actor, idempotencyKey, body);
  }

  ownerOrders(actor: Actor, page: OrderPageQuery): Promise<OrderView[]> {
    return this.page({ userId: actor.userId }, page);
  }

  ownerOrder(actor: Actor, orderId: string): Promise<OrderView> {
    return this.find({ id: orderId, userId: actor.userId });
  }

  adminOrders(actor: Actor, query: AdminOrderPageQuery): Promise<OrderView[]> {
    const { status, ...page } = query;
    return this.page({ ...scopeFor(actor, 'read'), ...(status ? { status } : {}) }, page);
  }

  cancelAsOwner(actor: Actor, orderId: string): Promise<OrderView> {
    return this.applyEvent({
      orderId,
      to: 'CANCELLED',
      actor: 'owner',
      actorId: actor.userId,
      where: { userId: actor.userId },
    });
  }

  async transitionAsAdmin(actor: Actor, orderId: string, body: TransitionBody): Promise<OrderView> {
    const readable = await this.prisma.order.count({
      where: { id: orderId, ...scopeFor(actor, 'read') },
    });
    if (readable === 0) throw notFound();
    const writeScope = scopeFor(actor, 'write');
    const writable = await this.prisma.order.count({ where: { id: orderId, ...writeScope } });
    if (writable === 0)
      throw new AppError('DEMO_READ_ONLY', 'Demo admins move only their own sandbox’s orders.');
    return this.applyEvent({
      orderId,
      to: body.to,
      actor: 'admin',
      actorId: actor.userId,
      reason: body.reason,
      where: writeScope,
    });
  }

  /**
   * The one place an order's status changes after it is placed (design §5.4): checks the
   * transition, then updates the order only if nobody moved it meanwhile, records the event and
   * moves the payment (design §5.5), in one transaction, and publishes the change once it has
   * committed. 404 outside `where`, 409
   * `ORDER_INVALID_TRANSITION` for a pair the actor may not make, 400 when a required reason is
   * missing, 409 `ORDER_CONFLICT` on a lost race, 500 when the payment would break design §5.3.
   */
  async applyEvent(event: OrderEventInput): Promise<OrderView> {
    const order = await this.snapshot((tx) =>
      tx.order.findFirst({
        where: { ...event.where, id: event.orderId },
        select: {
          status: true,
          version: true,
          userId: true,
          sandboxId: true,
          payment: { select: { method: true, status: true } },
        },
      }),
    );
    if (!order) throw notFound();
    if (!canTransition(order.status, event.to, event.actor))
      throw new AppError(
        'ORDER_INVALID_TRANSITION',
        `An order cannot move from ${order.status} to ${event.to} this way.`,
      );
    const reason = event.reason?.trim() ?? '';
    if (reason === '' && transitionRequiresReason(order.status, event.to))
      throw new AppError('VALIDATION_FAILED', 'This transition needs a reason.', {
        errors: [{ path: 'reason', code: 'required' }],
      });
    const { payment } = order;
    if (!payment) throw new Error(`Order ${event.orderId} has no payment.`);
    const paymentStatus = paymentStatusAfter({
      orderId: event.orderId,
      actor: event.actor,
      from: order.status,
      to: event.to,
      method: payment.method,
      status: payment.status,
      cardOutcome: event.cardOutcome,
    });

    const committed = await this.prisma
      .$transaction(async (tx) => {
        const { count } = await tx.order.updateMany({
          where: { id: event.orderId, status: order.status, version: order.version },
          data: { status: event.to, version: { increment: 1 } },
        });
        if (count === 0) throw conflict();
        const recorded = await tx.orderEvent.create({
          data: {
            id: randomUUIDv7(),
            orderId: event.orderId,
            from: order.status,
            to: event.to,
            actorId: event.actorId,
            reason: reason === '' ? null : reason,
          },
          select: { createdAt: true },
        });
        const paid = await tx.payment.updateMany({
          where: { orderId: event.orderId, status: payment.status },
          data: { status: paymentStatus },
        });
        if (paid.count === 0) throw conflict();
        const view = toOrderView(
          await tx.order.findUniqueOrThrow({ where: { id: event.orderId }, include: orderInclude }),
        );
        return { view, at: recorded.createdAt };
      })
      .catch((error: unknown) => {
        throw isExpiredTransaction(error) ? conflict() : error;
      });
    this.events.publish({
      orderId: event.orderId,
      userId: order.userId,
      sandboxId: order.sandboxId,
      from: order.status,
      to: event.to,
      at: committed.at,
    });
    return committed.view;
  }

  private snapshot<T>(read: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma
      .$transaction(read, { isolationLevel: 'RepeatableRead' })
      .catch((error: unknown) => {
        throw isExpiredTransaction(error) ? busy() : error;
      });
  }

  private async find(where: Prisma.OrderWhereInput): Promise<OrderView> {
    const row = await this.snapshot((tx) => tx.order.findFirst({ where, include: orderInclude }));
    if (!row) throw notFound();
    return toOrderView(row);
  }

  private async page(where: Prisma.OrderWhereInput, page: OrderPageQuery): Promise<OrderView[]> {
    const rows = await this.snapshot((tx) =>
      tx.order.findMany({
        where: { ...where, ...(page.cursor === undefined ? {} : { number: { lt: page.cursor } }) },
        orderBy: { number: 'desc' },
        take: page.limit,
        include: orderInclude,
      }),
    );
    return rows.map(toOrderView);
  }
}
