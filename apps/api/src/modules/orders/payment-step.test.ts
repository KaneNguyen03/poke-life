import type { OrderActor, OrderStatus, PaymentStatus } from '@poke-life/domain';
import { describe, expect, it } from 'vitest';
import { paymentStatusAfter, type CardOutcome, type PaymentStep } from './payment-step.js';

type Method = PaymentStep['method'];
type Row = [
  OrderActor,
  string,
  OrderStatus,
  OrderStatus,
  Method,
  PaymentStatus,
  CardOutcome | null,
];

const CARD = 'SIMULATED_CARD';
const CASH = 'CASH_ON_DELIVERY';

const ALLOWED: [...Row, PaymentStatus][] = [
  ['system', 'pays', 'AWAITING_PAYMENT', 'PLACED', CARD, 'PENDING', 'CARD_PAID', 'SUCCEEDED'],
  [
    'system',
    'declines',
    'AWAITING_PAYMENT',
    'CANCELLED',
    CARD,
    'PENDING',
    'CARD_DECLINED',
    'FAILED',
  ],
  ['system', 'expires', 'AWAITING_PAYMENT', 'CANCELLED', CARD, 'PENDING', null, 'VOIDED'],
  ['owner', 'cancels', 'AWAITING_PAYMENT', 'CANCELLED', CARD, 'PENDING', null, 'VOIDED'],
  ['admin', 'prepares', 'PLACED', 'PREPARING', CARD, 'SUCCEEDED', null, 'SUCCEEDED'],
  ['admin', 'prepares', 'PLACED', 'PREPARING', CASH, 'PENDING', null, 'PENDING'],
  ['owner', 'cancels', 'PLACED', 'CANCELLED', CARD, 'SUCCEEDED', null, 'REFUNDED'],
  ['owner', 'cancels', 'PLACED', 'CANCELLED', CASH, 'PENDING', null, 'VOIDED'],
  ['admin', 'cancels', 'PLACED', 'CANCELLED', CARD, 'SUCCEEDED', null, 'REFUNDED'],
  ['admin', 'cancels', 'PLACED', 'CANCELLED', CASH, 'PENDING', null, 'VOIDED'],
  ['admin', 'sends out', 'PREPARING', 'OUT_FOR_DELIVERY', CARD, 'SUCCEEDED', null, 'SUCCEEDED'],
  ['admin', 'sends out', 'PREPARING', 'OUT_FOR_DELIVERY', CASH, 'PENDING', null, 'PENDING'],
  ['admin', 'cancels', 'PREPARING', 'CANCELLED', CARD, 'SUCCEEDED', null, 'REFUNDED'],
  ['admin', 'cancels', 'PREPARING', 'CANCELLED', CASH, 'PENDING', null, 'VOIDED'],
  ['admin', 'delivers', 'OUT_FOR_DELIVERY', 'DELIVERED', CARD, 'SUCCEEDED', null, 'SUCCEEDED'],
  ['admin', 'delivers', 'OUT_FOR_DELIVERY', 'DELIVERED', CASH, 'PENDING', null, 'SUCCEEDED'],
  ['admin', 'cancels', 'OUT_FOR_DELIVERY', 'CANCELLED', CARD, 'SUCCEEDED', null, 'REFUNDED'],
  ['admin', 'cancels', 'OUT_FOR_DELIVERY', 'CANCELLED', CASH, 'PENDING', null, 'VOIDED'],
];

const REFUSED: Row[] = [
  ['admin', 'prepares an unpaid card order', 'PLACED', 'PREPARING', CARD, 'PENDING', null],
  [
    'admin',
    'delivers an unpaid card order',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    CARD,
    'PENDING',
    null,
  ],
  ['admin', 'cancels an unpaid card order late', 'PREPARING', 'CANCELLED', CARD, 'PENDING', null],
  ['owner', 'cancels a FAILED payment', 'AWAITING_PAYMENT', 'CANCELLED', CARD, 'FAILED', null],
  ['system', 'pays a card twice', 'AWAITING_PAYMENT', 'PLACED', CARD, 'SUCCEEDED', 'CARD_PAID'],
  ['admin', 'cancels a VOIDED cash payment', 'PLACED', 'CANCELLED', CASH, 'VOIDED', null],
  ['system', 'pays into a cancel', 'AWAITING_PAYMENT', 'CANCELLED', CARD, 'PENDING', 'CARD_PAID'],
  ['system', 'places on a decline', 'AWAITING_PAYMENT', 'PLACED', CARD, 'PENDING', 'CARD_DECLINED'],
  ['owner', 'pays', 'AWAITING_PAYMENT', 'PLACED', CARD, 'PENDING', 'CARD_PAID'],
  ['owner', 'declines', 'AWAITING_PAYMENT', 'CANCELLED', CARD, 'PENDING', 'CARD_DECLINED'],
  ['admin', 'pays', 'AWAITING_PAYMENT', 'PLACED', CARD, 'PENDING', 'CARD_PAID'],
  ['admin', 'declines', 'AWAITING_PAYMENT', 'CANCELLED', CARD, 'PENDING', 'CARD_DECLINED'],
];

const step = ([actor, , from, to, method, status, cardOutcome]: Row): PaymentStep => ({
  orderId: 'order-1',
  actor,
  from,
  to,
  method,
  status,
  ...(cardOutcome ? { cardOutcome } : {}),
});

describe('paymentStatusAfter (design §5.5)', () => {
  it.each(ALLOWED)(
    '%s %s: %s → %s, %s %s (%s) leaves %s',
    (actor, what, from, to, method, status, cardOutcome, expected) => {
      const row: Row = [actor, what, from, to, method, status, cardOutcome];
      expect(paymentStatusAfter(step(row))).toBe(expected);
    },
  );

  it.each(REFUSED)('refuses: %s %s, %s → %s, %s %s (%s), naming the order', (...row) => {
    const [actor, , from, to, method, status] = row;
    expect(() => paymentStatusAfter(step(row))).toThrow(
      `Order order-1: a ${method} payment in ${status} cannot follow ${from} → ${to} by ${actor}`,
    );
  });
});
