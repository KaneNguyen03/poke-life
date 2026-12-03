import { Inject, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppError } from '../../common/app-error.js';
import { Clock } from '../../common/clock.js';
import { OrdersService } from '../orders/orders.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const PAYMENT_EXPIRY_MS = 15 * 60_000;

export interface ExpiryResult {
  cutoff: Date;
  expired: number;
}

function codeOf(error: unknown): string {
  if (error instanceof AppError) return error.code;
  if (error instanceof Prisma.PrismaClientKnownRequestError) return error.code;
  return error instanceof Error ? error.name : 'unknown';
}

/** Cancels, one at a time, unpaid card orders placed more than 15 minutes ago (design §5.5). */
@Injectable()
export class PaymentExpiry {
  private readonly logger = new Logger(PaymentExpiry.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(OrdersService) private readonly orders: OrdersService,
    @Inject(Clock) private readonly clock: Clock,
  ) {}

  async run(): Promise<ExpiryResult> {
    const cutoff = new Date(this.clock.now().getTime() - PAYMENT_EXPIRY_MS);
    const unpaid = await this.prisma.payment.findMany({
      where: {
        method: 'SIMULATED_CARD',
        status: 'PENDING',
        order: { status: 'AWAITING_PAYMENT', createdAt: { lt: cutoff } },
      },
      orderBy: [{ order: { createdAt: 'asc' } }, { orderId: 'asc' }],
      select: { orderId: true },
    });
    let expired = 0;
    for (const { orderId } of unpaid) {
      try {
        await this.orders.applyEvent({
          orderId,
          to: 'CANCELLED',
          actor: 'system',
          actorId: null,
          where: {},
        });
        expired += 1;
      } catch (error) {
        this.logger.warn(`payment_expiry_skipped orderId=${orderId} code=${codeOf(error)}`);
      }
    }
    return { cutoff, expired };
  }
}
