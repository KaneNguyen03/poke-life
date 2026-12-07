import { Injectable, Logger, Module } from '@nestjs/common';
import type { OrderStatusView } from '@poke-life/contracts';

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
  private readonly logger = new Logger(OrderEvents.name);
  private readonly handlers = new Set<(change: OrderStatusChanged) => void>();

  /**
   * Hands the change to every handler. A handler that throws is logged and skipped, so the
   * request whose change committed still answers, and the others and the next change still run.
   */
  publish(change: OrderStatusChanged): void {
    for (const handler of this.handlers) {
      try {
        handler(change);
      } catch (error) {
        this.logger.error(
          `order.status_changed handler failed for order ${change.orderId}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }

  /** Returns the function that stops the handler. */
  subscribe(handler: (change: OrderStatusChanged) => void): () => void {
    this.handlers.add(handler);
    return () => {
      this.handlers.delete(handler);
    };
  }
}

@Module({ providers: [OrderEvents], exports: [OrderEvents] })
export class OrderEventsModule {}
