import { placeOrderBodySchema } from '@poke-life/contracts';
import { describe, expect, it } from 'vitest';
import { isVietnameseMobile, phoneForOrder } from './phone.js';

describe('VN phone validation', () => {
  it.each(['0901 234 567', '+84 901 234 567', '0312345678'])(
    'accepts %s, and the body carries it as a phone the contract takes',
    (phone) => {
      expect(isVietnameseMobile(phone)).toBe(true);
      expect(placeOrderBodySchema.shape.phone.safeParse(phoneForOrder(phone)).success).toBe(true);
    },
  );

  it.each(['0123 456 789', '090 123 456', '0901-234-567', '84901234567', '+1 202 555 0101', ''])(
    'refuses %j',
    (phone) => {
      expect(isVietnameseMobile(phone)).toBe(false);
    },
  );

  it('removes the spaces and nothing else', () => {
    expect([phoneForOrder('0901 234 567'), phoneForOrder('+84 901 234 567')]).toEqual([
      '0901234567',
      '+84901234567',
    ]);
  });
});
