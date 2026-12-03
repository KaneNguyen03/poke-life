import { orderStatusSchema, paymentStatusSchema } from '@poke-life/contracts';
import { ORDER_STATUSES, PAYMENT_STATUSES } from '@poke-life/domain';
import { describe, expect, it } from 'vitest';

describe('status enums of the contracts', () => {
  it('list the order statuses of the domain, in its order', () => {
    expect(orderStatusSchema.options).toEqual([...ORDER_STATUSES]);
  });

  it('list the payment statuses of the domain, in its order', () => {
    expect(paymentStatusSchema.options).toEqual([...PAYMENT_STATUSES]);
  });
});
