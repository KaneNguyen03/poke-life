import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { PaymentExpiry } from './payment-expiry.js';

export const PAYMENT_EXPIRY_INTERVAL_MS = 60_000;

/**
 * Runs `PaymentExpiry` every minute inside the API process, never at boot and never twice at once.
 * `onModuleDestroy` runs before Prisma disconnects, so it waits for the run in flight there.
 */
@Injectable()
export class PaymentExpiryScheduler implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(PaymentExpiryScheduler.name);
  private timer: ReturnType<typeof setInterval> | undefined;
  private running: Promise<void> | undefined;

  constructor(@Inject(PaymentExpiry) private readonly expiry: Pick<PaymentExpiry, 'run'>) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => {
      this.tick();
    }, PAYMENT_EXPIRY_INTERVAL_MS);
    this.timer.unref();
  }

  async onModuleDestroy(): Promise<void> {
    clearInterval(this.timer);
    this.timer = undefined;
    await this.running;
  }

  private tick(): void {
    if (this.running) return;
    this.running = this.expiry
      .run()
      .then(
        ({ cutoff, expired }) => {
          if (expired > 0)
            this.logger.log(`payment_expiry cutoff=${cutoff.toISOString()} expired=${expired}`);
        },
        (error: unknown) => {
          this.logger.error(
            'payment_expiry_failed',
            error instanceof Error ? error.stack : String(error),
          );
        },
      )
      .finally(() => {
        this.running = undefined;
      });
  }
}
