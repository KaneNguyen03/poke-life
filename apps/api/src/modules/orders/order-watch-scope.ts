import { Global, Inject, Injectable, Module } from '@nestjs/common';
import type { Actor } from '../../common/actor.js';
import { ORDER_WATCH_POLICY, REAL_SCOPE, type OrderWatchPolicy } from '../../common/order-watch.js';
import { scopeFor } from '../demo/scope.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class OrderWatchScope implements OrderWatchPolicy {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  adminScopes(actor: Actor): string[] {
    const { sandboxId } = scopeFor(actor, 'read');
    if (sandboxId === undefined) return [REAL_SCOPE];
    return typeof sandboxId === 'string' ? [sandboxId] : sandboxId.in;
  }

  async canWatch(actor: Actor, orderId: string): Promise<boolean> {
    const scope = actor.role === 'ADMIN' ? scopeFor(actor, 'read') : { userId: actor.userId };
    return (await this.prisma.order.count({ where: { id: orderId, ...scope } })) > 0;
  }
}

/** Global, because `realtime` may not import `orders` (design §6.6). */
@Global()
@Module({
  imports: [PrismaModule],
  providers: [OrderWatchScope, { provide: ORDER_WATCH_POLICY, useExisting: OrderWatchScope }],
  exports: [ORDER_WATCH_POLICY],
})
export class OrderWatchModule {}
