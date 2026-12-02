import { problemSchema } from '@poke-life/contracts';
import { describe, expect, it } from 'vitest';
import { AppError } from '../../common/app-error.js';
import { toProblem } from './problem.filter.js';

describe('toProblem', () => {
  it('copies the totals of a CART_STALE error into a problem the contract accepts', () => {
    const totals = {
      subtotalVnd: 170_000,
      deliveryFeeVnd: 15_000,
      totalVnd: 185_000,
      totalKcal: 745,
    };
    const { problem } = toProblem(new AppError('CART_STALE', 'Prices changed.', { totals }), 't-1');

    expect(problemSchema.parse(problem)).toEqual({
      type: 'urn:poke-life:problem:cart-stale',
      title: 'Prices changed',
      status: 409,
      code: 'CART_STALE',
      detail: 'Prices changed.',
      totals,
      traceId: 't-1',
    });
  });

  it('adds no totals member to other problems', () => {
    const { problem } = toProblem(new AppError('NOT_FOUND', 'No such order.'), 't-2');
    expect(problem).not.toHaveProperty('totals');
    expect(problemSchema.parse(problem).status).toBe(404);
  });

  it('refuses a totals member with a key the contract does not list', () => {
    const { problem } = toProblem(new AppError('NOT_FOUND', 'No such order.'), 't-3');
    const extra = {
      ...problem,
      totals: { subtotalVnd: 1, deliveryFeeVnd: 0, totalVnd: 1, totalKcal: 0, x: 1 },
    };
    expect(problemSchema.safeParse(extra).success).toBe(false);
  });
});
