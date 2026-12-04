import { placeOrderBodySchema } from '@poke-life/contracts';
import { describe, expect, it } from 'vitest';
import { isVietnameseMobile, phoneForOrder } from './phone.js';

describe('VN phone validation', () => {
  it.each(['0901 234 567', '+84 901 234 567', '0312345678', '0901.234.567', '0901-234-567'])(
    'accepts %s, and the body carries it as a phone the contract takes',
    (phone) => {
      expect(isVietnameseMobile(phone)).toBe(true);
      expect(placeOrderBodySchema.shape.phone.safeParse(phoneForOrder(phone)).success).toBe(true);
    },
  );

  it.each(['0123 456 789', '090 123 456', '84901234567', '0901/234/567', '+1 202 555 0101', ''])(
    'refuses %j',
    (phone) => {
      expect(isVietnameseMobile(phone)).toBe(false);
    },
  );

  it('removes spaces, dots and dashes, and nothing else', () => {
    expect(
      ['0901 234 567', '+84 901 234 567', '0901.234.567', '0901-234-567'].map(phoneForOrder),
    ).toEqual(['0901234567', '+84901234567', '0901234567', '0901234567']);
  });
});
