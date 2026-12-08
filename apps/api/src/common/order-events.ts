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

/** A bus handler. An async one is awaited by nobody: its rejection is caught and logged. */
export type OrderEventHandler = (change: OrderStatusChanged) => void | Promise<void>;

/** The in-process bus: `orders` publishes after each commit, `realtime` listens. */
@Injectable()
export class OrderEvents {
  private readonly logger = new Logger(OrderEvents.name);
  private readonly handlers = new Set<OrderEventHandler>();

  /**
   * Calls every handler now, without waiting for any. A handler that throws, or whose promise
   * rejects, is logged: the request whose change committed still answers, and the other handlers
   * and later changes still run, the failed handler included.
   */
  publish(change: OrderStatusChanged): void {
    const failed = (error: unknown) => {
      this.logger.error(
        `order.status_changed handler failed for order ${change.orderId}`,
        error instanceof Error ? error.stack : String(error),
      );
    };
    for (const handler of this.handlers) {
      try {
        const result = handler(change);
        if (result instanceof Promise) result.catch(failed);
      } catch (error) {
        failed(error);
      }
    }
  }

  /**
   * Returns the function that stops the handler. A handler added during a publish runs in that
   * publish; the same function subscribed twice runs once, and either stop function removes it.
   */
  subscribe(handler: OrderEventHandler): () => void {
    this.handlers.add(handler);
    return () => {
      this.handlers.delete(handler);
    };
  }
}

@Module({ providers: [OrderEvents], exports: [OrderEvents] })
export class OrderEventsModule {}
