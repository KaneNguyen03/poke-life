import type { OrderStatus, PaymentStatus } from '@poke-life/domain';
import { describe, expect, it } from 'vitest';
import { paymentStatusAfter, type CardOutcome, type PaymentStep } from './payment-step.js';

type Method = PaymentStep['method'];
type Row = [string, OrderStatus, OrderStatus, Method, PaymentStatus, CardOutcome | null];

const CARD = 'SIMULATED_CARD';
const CASH = 'CASH_ON_DELIVERY';

const ALLOWED: [...Row, PaymentStatus][] = [
  ['system pays', 'AWAITING_PAYMENT', 'PLACED', CARD, 'PENDING', 'CARD_PAID', 'SUCCEEDED'],
  ['system declines', 'AWAITING_PAYMENT', 'CANCELLED', CARD, 'PENDING', 'CARD_DECLINED', 'FAILED'],
  ['system expires', 'AWAITING_PAYMENT', 'CANCELLED', CARD, 'PENDING', null, 'VOIDED'],
  ['owner cancels', 'AWAITING_PAYMENT', 'CANCELLED', CARD, 'PENDING', null, 'VOIDED'],
  ['admin prepares', 'PLACED', 'PREPARING', CARD, 'SUCCEEDED', null, 'SUCCEEDED'],
  ['admin prepares', 'PLACED', 'PREPARING', CASH, 'PENDING', null, 'PENDING'],
  ['owner cancels', 'PLACED', 'CANCELLED', CARD, 'SUCCEEDED', null, 'REFUNDED'],
  ['owner cancels', 'PLACED', 'CANCELLED', CASH, 'PENDING', null, 'VOIDED'],
  ['admin cancels', 'PLACED', 'CANCELLED', CARD, 'SUCCEEDED', null, 'REFUNDED'],
  ['admin cancels', 'PLACED', 'CANCELLED', CASH, 'PENDING', null, 'VOIDED'],
  ['admin sends out', 'PREPARING', 'OUT_FOR_DELIVERY', CARD, 'SUCCEEDED', null, 'SUCCEEDED'],
  ['admin sends out', 'PREPARING', 'OUT_FOR_DELIVERY', CASH, 'PENDING', null, 'PENDING'],
  ['admin cancels', 'PREPARING', 'CANCELLED', CARD, 'SUCCEEDED', null, 'REFUNDED'],
  ['admin cancels', 'PREPARING', 'CANCELLED', CASH, 'PENDING', null, 'VOIDED'],
  ['admin delivers', 'OUT_FOR_DELIVERY', 'DELIVERED', CARD, 'SUCCEEDED', null, 'SUCCEEDED'],
  ['admin delivers', 'OUT_FOR_DELIVERY', 'DELIVERED', CASH, 'PENDING', null, 'SUCCEEDED'],
  ['admin cancels', 'OUT_FOR_DELIVERY', 'CANCELLED', CARD, 'SUCCEEDED', null, 'REFUNDED'],
  ['admin cancels', 'OUT_FOR_DELIVERY', 'CANCELLED', CASH, 'PENDING', null, 'VOIDED'],
];

const REFUSED: Row[] = [
  ['an unpaid card order prepared', 'PLACED', 'PREPARING', CARD, 'PENDING', null],
  ['an unpaid card order delivered', 'OUT_FOR_DELIVERY', 'DELIVERED', CARD, 'PENDING', null],
  ['an unpaid card order cancelled late', 'PREPARING', 'CANCELLED', CARD, 'PENDING', null],
  ['a FAILED payment cancelled', 'AWAITING_PAYMENT', 'CANCELLED', CARD, 'FAILED', null],
  ['a card paid twice', 'AWAITING_PAYMENT', 'PLACED', CARD, 'SUCCEEDED', 'CARD_PAID'],
  ['a VOIDED cash payment cancelled', 'PLACED', 'CANCELLED', CASH, 'VOIDED', null],
];

const step = ([, from, to, method, status, cardOutcome]: Row): PaymentStep => ({
  orderId: 'order-1',
  from,
  to,
  method,
  status,
  ...(cardOutcome ? { cardOutcome } : {}),
});

describe('paymentStatusAfter (design §5.5)', () => {
  it.each(ALLOWED)(
    '%s: %s → %s, %s %s (%s) leaves %s',
    (who, from, to, method, status, cardOutcome, expected) => {
      const row: Row = [who, from, to, method, status, cardOutcome];
      expect(paymentStatusAfter(step(row))).toBe(expected);
    },
  );

  it.each(REFUSED)('refuses %s: %s → %s, %s %s, naming the order', (...row) => {
    const [, from, to, method, status] = row;
    expect(() => paymentStatusAfter(step(row))).toThrow(
      `Order order-1: a ${method} payment in ${status} cannot follow ${from} → ${to}`,
    );
  });
});
