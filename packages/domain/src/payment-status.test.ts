import { describe, expect, it } from 'vitest';
import { PAYMENT_EVENTS, PAYMENT_STATUSES, nextPaymentStatus } from './index.js';

// Design §5.5, written out independently: "from>event" → to.
const EXPECTED: Record<string, string> = {
  'PENDING>CARD_PAID': 'SUCCEEDED',
  'PENDING>CASH_COLLECTED': 'SUCCEEDED',
  'PENDING>CARD_DECLINED': 'FAILED',
  'PENDING>ORDER_CANCELLED': 'VOIDED',
  'SUCCEEDED>ORDER_CANCELLED': 'REFUNDED',
};

const eventCases = PAYMENT_STATUSES.flatMap((from) =>
  PAYMENT_EVENTS.map((event) => ({ from, event, to: EXPECTED[`${from}>${event}`] ?? null })),
);

describe('nextPaymentStatus: every status × event', () => {
  it.each(eventCases)('$from on $event → $to', ({ from, event, to }) => {
    expect(nextPaymentStatus(from, event)).toBe(to);
  });
});

describe('payment status pairs [v1:D5]', () => {
  const reachable = new Set(
    eventCases.flatMap(({ from, event }) => {
      const to = nextPaymentStatus(from, event);
      return to ? [`${from}>${to}`] : [];
    }),
  );
  const pairs = PAYMENT_STATUSES.flatMap((from) =>
    PAYMENT_STATUSES.map((to) => ({ from, to, allowed: reachable.has(`${from}>${to}`) })),
  );
  const ALLOWED_PAIRS = [
    'PENDING>SUCCEEDED',
    'PENDING>FAILED',
    'PENDING>VOIDED',
    'SUCCEEDED>REFUNDED',
  ];

  it.each(pairs)('$from → $to: allowed=$allowed', ({ from, to, allowed }) => {
    expect(allowed).toBe(ALLOWED_PAIRS.includes(`${from}>${to}`));
  });

  it('leaves FAILED, VOIDED and REFUNDED terminal', () => {
    for (const from of ['FAILED', 'VOIDED', 'REFUNDED'] as const) {
      for (const event of PAYMENT_EVENTS) expect(nextPaymentStatus(from, event)).toBeNull();
    }
  });
});
