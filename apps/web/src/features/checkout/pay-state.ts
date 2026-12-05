import type { OrderView, SimulatePaymentBody } from '@poke-life/contracts';
import { ApiError } from '../../shared/api/api-error.js';
import type { MessageKey } from '../../shared/i18n/messages.js';
import { errorMessageKey } from '../auth/error-message.js';

export type PayState =
  'payable' | 'paid' | 'declined' | 'expired' | 'cancelled' | 'refunded' | 'cash';

type PayFacts = Pick<OrderView, 'status' | 'paymentStatus' | 'paymentMethod' | 'events'>;

export function payStateOf(order: PayFacts): PayState {
  if (order.status === 'CANCELLED') {
    if (order.paymentStatus === 'FAILED') return 'declined';
    if (order.paymentStatus === 'REFUNDED') return 'refunded';
    return order.events.at(-1)?.by === 'system' ? 'expired' : 'cancelled';
  }
  if (order.paymentMethod === 'CASH_ON_DELIVERY') return 'cash';
  return order.status === 'AWAITING_PAYMENT' ? 'payable' : 'paid';
}

export type SimulateFailure = { kind: 'fetch-again' } | { kind: 'error'; message: MessageKey };

const FETCH_AGAIN = new Set(['ORDER_INVALID_TRANSITION', 'ORDER_CONFLICT', 'UNAVAILABLE']);

export function simulateFailureOf(failure: unknown): SimulateFailure {
  const unknownOutcome =
    !(failure instanceof ApiError) || failure.status >= 500 || failure.code === 'INTERNAL';
  if (unknownOutcome || FETCH_AGAIN.has(failure.code)) return { kind: 'fetch-again' };
  return { kind: 'error', message: errorMessageKey(failure) };
}

export function afterPayRefetch(
  outcome: SimulatePaymentBody['outcome'],
  order: PayFacts,
): { emptyCart: boolean; notice: MessageKey | null } {
  const state = payStateOf(order);
  return {
    emptyCart: outcome === 'succeed' && state === 'paid',
    notice: state === 'payable' ? 'pay.notDone' : null,
  };
}
