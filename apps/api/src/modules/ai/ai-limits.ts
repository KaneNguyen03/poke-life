import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../../common/app-error.js';
import { Clock } from '../../common/clock.js';
import type { ClientKey } from '../http/client-ip.js';
import { RateLimiter, type RateLimitRule } from '../http/rate-limiter.js';

const DAY_MS = 86_400_000;

/** Design §9.4. Every request counts, served from the cache or not. */
export const AI_LIMITS = {
  userPerMinute: { limit: 3, windowMs: 60_000 },
  userPerDay: { limit: 15, windowMs: DAY_MS },
  ipPerDay: { limit: 30, windowMs: DAY_MS },
  totalPerDay: { limit: 300, windowMs: DAY_MS },
} as const satisfies Record<string, Pick<RateLimitRule, 'limit' | 'windowMs'>>;

@Injectable()
export class AiLimits {
  private readonly limiter: RateLimiter;

  constructor(@Inject(Clock) clock: Clock) {
    this.limiter = new RateLimiter(() => clock.now().getTime());
  }

  /** Counts the request under each limit in turn and refuses at the first one it passes. */
  count(userId: string, client: ClientKey): void {
    const ip = client.kind === 'ip' ? client.ip : 'shared';
    const buckets = [
      [`userPerMinute|${userId}`, AI_LIMITS.userPerMinute],
      [`userPerDay|${userId}`, AI_LIMITS.userPerDay],
      [`ipPerDay|${ip}`, AI_LIMITS.ipPerDay],
      ['totalPerDay', AI_LIMITS.totalPerDay],
    ] as const;
    for (const [key, rule] of buckets) {
      const { allowed, retryAfter } = this.limiter.hit(key, rule);
      if (!allowed)
        throw new AppError('RATE_LIMITED', `Too many requests. Try again in ${retryAfter} s.`, {
          headers: { 'Retry-After': String(retryAfter) },
        });
    }
  }
}
