import { describe, expect, it } from 'vitest';
import { bucketFor, RATE_LIMITS, RateLimiter, STRICTEST_RULE } from './rate-limiter.js';

const MINUTE = 60_000;
const HOUR = 3_600_000;

describe('RATE_LIMITS', () => {
  it('matches design §6.1: sign-in 10/min, sandbox creation 5/h per IP, writes 60/min per user', () => {
    // Written from the design, not from the code, so a changed value fails here.
    expect(RATE_LIMITS).toEqual({
      signIn: { limit: 10, windowMs: MINUTE, by: 'ip' },
      sandboxCreate: { limit: 5, windowMs: HOUR, by: 'ip' },
      writes: { limit: 60, windowMs: MINUTE, by: 'user' },
    });
  });
});

describe('RateLimiter', () => {
  it('lets 10 calls a minute through, refuses the 11th, and resets after the window', () => {
    let now = 0;
    const limiter = new RateLimiter(() => now);
    const rule = RATE_LIMITS.signIn;
    for (let i = 1; i <= 10; i++) expect(limiter.hit('a', rule).allowed).toBe(true);
    expect(limiter.hit('a', rule)).toEqual({ allowed: false, retryAfter: 60 });
    expect(limiter.hit('b', rule).allowed).toBe(true);
    now = 60_000;
    expect(limiter.hit('a', rule).allowed).toBe(true);
  });

  it('keys by client IP, the shared bucket, or the user', () => {
    expect(bucketFor('signIn', { kind: 'ip', ip: '198.51.100.1' }, 'u1').key).toBe(
      'signIn|ip:198.51.100.1',
    );
    expect(bucketFor('signIn', { kind: 'shared' }, undefined)).toEqual({
      key: 'signIn|shared',
      rule: STRICTEST_RULE,
    });
    expect(bucketFor('writes', { kind: 'shared' }, 'u1').key).toBe('writes|user:u1');
  });

  it('gives the shared bucket the strictest rate of all rules', () => {
    for (const rule of Object.values(RATE_LIMITS))
      expect(STRICTEST_RULE.limit / STRICTEST_RULE.windowMs).toBeLessThanOrEqual(
        rule.limit / rule.windowMs,
      );
  });
});
