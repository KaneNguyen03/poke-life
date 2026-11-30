import { describe, expect, it } from 'vitest';
import {
  ORDER_ACTORS,
  ORDER_STATUSES,
  canTransition,
  initialOrderStatus,
  transitionRequiresReason,
} from './index.js';

// Design §5.4, written out independently of ORDER_TRANSITIONS: "from>to:actor".
const ALLOWED = new Set([
  'AWAITING_PAYMENT>PLACED:system',
  'AWAITING_PAYMENT>CANCELLED:system',
  'AWAITING_PAYMENT>CANCELLED:owner',
  'PLACED>PREPARING:admin',
  'PLACED>CANCELLED:owner',
  'PLACED>CANCELLED:admin',
  'PREPARING>OUT_FOR_DELIVERY:admin',
  'PREPARING>CANCELLED:admin',
  'OUT_FOR_DELIVERY>DELIVERED:admin',
  'OUT_FOR_DELIVERY>CANCELLED:admin',
]);

const cases = ORDER_STATUSES.flatMap((from) =>
  ORDER_STATUSES.flatMap((to) =>
    ORDER_ACTORS.map((actor) => ({
      from,
      to,
      actor,
      allowed: ALLOWED.has(`${from}>${to}:${actor}`),
    })),
  ),
);

describe('canTransition: all 36 order status pairs × 3 actors [v1:D5]', () => {
  it('covers 108 cases, 10 of them allowed', () => {
    expect(cases).toHaveLength(108);
    expect(cases.filter((c) => c.allowed)).toHaveLength(ALLOWED.size);
  });

  it.each(cases)('$from → $to by $actor: allowed=$allowed', ({ from, to, actor, allowed }) => {
    expect(canTransition(from, to, actor)).toBe(allowed);
  });
});

describe('transitionRequiresReason', () => {
  it('requires a reason only for the failed-delivery cancel', () => {
    const requiring = ORDER_STATUSES.flatMap((from) =>
      ORDER_STATUSES.filter((to) => transitionRequiresReason(from, to)).map(
        (to) => `${from}>${to}`,
      ),
    );
    expect(requiring).toEqual(['OUT_FOR_DELIVERY>CANCELLED']);
  });
});

describe('initialOrderStatus', () => {
  it('starts a card order awaiting payment and a cash order placed', () => {
    expect(initialOrderStatus('SIMULATED_CARD')).toBe('AWAITING_PAYMENT');
    expect(initialOrderStatus('CASH_ON_DELIVERY')).toBe('PLACED');
  });
});
