import { Inject, Injectable } from '@nestjs/common';
import type { OrderView, SimulatePaymentBody } from '@poke-life/contracts';
import type { Actor } from '../../common/actor.js';
import { AppError } from '../../common/app-error.js';
import { OrdersService, type OrderEventInput } from '../orders/orders.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const OUTCOMES = {
  succeed: { to: 'PLACED', cardOutcome: 'CARD_PAID' },
  decline: { to: 'CANCELLED', cardOutcome: 'CARD_DECLINED' },
} as const satisfies Record<
  SimulatePaymentBody['outcome'],
  Required<Pick<OrderEventInput, 'to' | 'cardOutcome'>>
>;

/** The simulated card provider (design §5.5). It reads `Payment`; `OrdersService` writes it. */
@Injectable()
export class PaymentsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(OrdersService) private readonly orders: OrdersService,
  ) {}

  async simulate(
    actor: Actor,
    orderId: string,
    outcome: SimulatePaymentBody['outcome'],
  ): Promise<OrderView> {
    const payment = await this.prisma.payment.findFirst({
      where: { orderId, order: { userId: actor.userId } },
      select: { method: true, status: true },
    });
    if (!payment) throw new AppError('NOT_FOUND', 'No such order.');
    if (payment.method !== 'SIMULATED_CARD' || payment.status !== 'PENDING')
      throw new AppError('ORDER_INVALID_TRANSITION', 'This order has no card payment to make.');
    return this.orders.applyEvent({
      orderId,
      ...OUTCOMES[outcome],
      actor: 'system',
      actorId: null,
      where: { userId: actor.userId },
    });
  }
}
