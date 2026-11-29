import { describe, expect, it } from 'vitest';
import { healthResponseSchema } from './index.js';

describe('healthResponseSchema', () => {
  it('accepts the healthy response', () => {
    expect(healthResponseSchema.parse({ status: 'ok' })).toEqual({ status: 'ok' });
  });

  it('rejects other statuses and unknown keys', () => {
    expect(healthResponseSchema.safeParse({ status: 'down' }).success).toBe(false);
    expect(healthResponseSchema.safeParse({ status: 'ok', extra: 1 }).success).toBe(false);
  });
});
