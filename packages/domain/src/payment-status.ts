/** Payment statuses, as in the `PaymentStatus` enum of the schema. */
export const PAYMENT_STATUSES = ['PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED', 'VOIDED'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** What can happen to a payment (design §5.5). */
export const PAYMENT_EVENTS = [
  /** The simulated card "pay" succeeds. */
  'CARD_PAID',
  /** The simulated card "pay" is declined. */
  'CARD_DECLINED',
  /** A cash order becomes DELIVERED, so the cash was collected. */
  'CASH_COLLECTED',
  /** The order is cancelled, for any reason. */
  'ORDER_CANCELLED',
] as const;
export type PaymentEvent = (typeof PAYMENT_EVENTS)[number];

const NEXT: Readonly<Record<PaymentStatus, Partial<Record<PaymentEvent, PaymentStatus>>>> =
  Object.freeze({
    PENDING: {
      CARD_PAID: 'SUCCEEDED',
      CASH_COLLECTED: 'SUCCEEDED',
      CARD_DECLINED: 'FAILED',
      ORDER_CANCELLED: 'VOIDED',
    },
    SUCCEEDED: { ORDER_CANCELLED: 'REFUNDED' },
    FAILED: {},
    REFUNDED: {},
    VOIDED: {},
  });

/** The status after `event`, or `null` when the event is not valid in `current`. */
export function nextPaymentStatus(
  current: PaymentStatus,
  event: PaymentEvent,
): PaymentStatus | null {
  return NEXT[current][event] ?? null;
}
