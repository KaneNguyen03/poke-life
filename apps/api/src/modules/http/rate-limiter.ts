import type { ClientKey } from './client-ip.js';

export interface RateLimitRule {
  limit: number;
  windowMs: number;
  /** `user` counts per signed-in user and falls back to the client IP when anonymous. */
  by: 'ip' | 'user';
}

/** Limits from design §6.1. AI limits arrive with the AI module (§9.4). */
export const RATE_LIMITS = {
  signIn: { limit: 10, windowMs: 60_000, by: 'ip' },
  sandboxCreate: { limit: 5, windowMs: 3_600_000, by: 'ip' },
  writes: { limit: 60, windowMs: 60_000, by: 'user' },
} as const satisfies Record<string, RateLimitRule>;

export type RateLimitName = keyof typeof RATE_LIMITS;

/** The rule with the lowest rate, applied to the shared bucket of header-less proxied requests. */
export const STRICTEST_RULE: RateLimitRule = Object.values(RATE_LIMITS).reduce<RateLimitRule>(
  (strictest, rule) =>
    rule.limit / rule.windowMs < strictest.limit / strictest.windowMs ? rule : strictest,
  RATE_LIMITS.signIn,
);

export interface RateLimitResult {
  allowed: boolean;
  /** Seconds until the window resets. */
  retryAfter: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

const SWEEP_THRESHOLD = 10_000;

/** Fixed-window counters in memory. The API runs as a single instance (design §6.1). */
export class RateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(private readonly now: () => number = Date.now) {}

  hit(key: string, rule: Pick<RateLimitRule, 'limit' | 'windowMs'>): RateLimitResult {
    const now = this.now();
    if (this.buckets.size >= SWEEP_THRESHOLD) this.sweep(now);
    let bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + rule.windowMs };
      this.buckets.set(key, bucket);
    }
    bucket.count += 1;
    return {
      allowed: bucket.count <= rule.limit,
      retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }

  private sweep(now: number): void {
    for (const [key, bucket] of this.buckets) if (bucket.resetAt <= now) this.buckets.delete(key);
  }
}

/** The bucket key and the rule that applies to it, for one request under a named limit. */
export function bucketFor(
  name: RateLimitName,
  client: ClientKey,
  userId: string | undefined,
): { key: string; rule: Pick<RateLimitRule, 'limit' | 'windowMs'> } {
  const rule: RateLimitRule = RATE_LIMITS[name];
  if (rule.by === 'user' && userId !== undefined) return { key: `${name}|user:${userId}`, rule };
  if (client.kind === 'shared') return { key: `${name}|shared`, rule: STRICTEST_RULE };
  return { key: `${name}|ip:${client.ip}`, rule };
}
