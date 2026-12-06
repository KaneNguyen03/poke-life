import type { OrderStatusView } from '@poke-life/contracts';
import { canTransition } from '@poke-life/domain';
import { ApiError } from '../../shared/api/api-error.js';
import type { MessageKey } from '../../shared/i18n/messages.js';

export function ownerCanCancel(status: OrderStatusView): boolean {
  return canTransition(status, 'CANCELLED', 'owner');
}

export interface CancelState {
  step: 'idle' | 'asking' | 'sending';
  refused: boolean;
  notice: MessageKey | null;
}

export const CANCEL_IDLE: CancelState = { step: 'idle', refused: false, notice: null };

export function orderMovedUnderneath(failure: unknown): boolean {
  return (
    failure instanceof ApiError &&
    (failure.code === 'ORDER_INVALID_TRANSITION' || failure.code === 'ORDER_CONFLICT')
  );
}

export function cancelRefusalOf(failure: unknown): CancelState {
  if (failure instanceof ApiError && failure.code === 'ORDER_INVALID_TRANSITION')
    return { step: 'idle', refused: true, notice: 'order.cannotCancel' };
  return { step: 'idle', refused: false, notice: 'order.cancelFailed' };
}

export function afterRefetch(
  current: CancelState,
  refusal: CancelState,
  status: OrderStatusView,
): CancelState {
  if (current !== refusal) return current;
  if (status === 'CANCELLED') return { ...refusal, notice: 'orderPlaced.cancelled' };
  if (!ownerCanCancel(status)) return { ...refusal, notice: 'order.cannotCancel' };
  return refusal;
}
