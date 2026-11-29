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

/** Default bound on the keys held for one window length; about 15 MB at 150 bytes a key. */
export const DEFAULT_MAX_KEYS = 100_000;

/**
 * Fixed-window counters in memory. The API runs as a single instance (design §6.1).
 *
 * Buckets live in one map per window length. A bucket is re-inserted when its window restarts,
 * so each map is ordered by `resetAt` and expired buckets are always at its front: a request
 * drops them from the front and stops at the first live one, so its cost does not grow with the
 * number of keys. A map never holds more than `maxKeys`; when it is full, the bucket closest to
 * expiry is evicted.
 */
export class RateLimiter {
  private readonly windows = new Map<number, Map<string, Bucket>>();

  constructor(
    private readonly now: () => number = Date.now,
    private readonly maxKeys: number = DEFAULT_MAX_KEYS,
  ) {}

  hit(key: string, rule: Pick<RateLimitRule, 'limit' | 'windowMs'>): RateLimitResult {
    const now = this.now();
    let buckets = this.windows.get(rule.windowMs);
    if (!buckets) {
      buckets = new Map();
      this.windows.set(rule.windowMs, buckets);
    }
    for (const [oldKey, old] of buckets) {
      if (old.resetAt > now) break;
      buckets.delete(oldKey);
    }
    let bucket = buckets.get(key);
    if (!bucket) {
      if (buckets.size >= this.maxKeys) {
        const oldest = buckets.keys().next();
        if (!oldest.done) buckets.delete(oldest.value);
      }
      bucket = { count: 0, resetAt: now + rule.windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    return {
      allowed: bucket.count <= rule.limit,
      retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }

  /** Keys held across all windows. */
  get size(): number {
    let total = 0;
    for (const buckets of this.windows.values()) total += buckets.size;
    return total;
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
