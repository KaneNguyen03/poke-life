import { Injectable, Module } from '@nestjs/common';
import type { OrderStatusView } from '@poke-life/contracts';
import { Subject } from 'rxjs';

/** A committed status change of an order, the design's `order.status_changed` (§6.6). */
export interface OrderStatusChanged {
  orderId: string;
  userId: string;
  sandboxId: string | null;
  from: OrderStatusView | null;
  to: OrderStatusView;
  at: Date;
}

/** The in-process bus: `orders` publishes after each commit, `realtime` listens. */
@Injectable()
export class OrderEvents {
  private readonly changes = new Subject<OrderStatusChanged>();
  readonly statusChanged = this.changes.asObservable();

  publish(change: OrderStatusChanged): void {
    this.changes.next(change);
  }
}

@Module({ providers: [OrderEvents], exports: [OrderEvents] })
export class OrderEventsModule {}
