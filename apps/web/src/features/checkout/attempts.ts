import type { ErrorCode, OrderTotals, OrderView, PlaceOrderBody } from '@poke-life/contracts';
import { ApiError } from '../../shared/api/api-error.js';
import type { MessageKey } from '../../shared/i18n/messages.js';
import { errorMessageKey } from '../auth/error-message.js';

export interface Attempt {
  key: string;
  body: PlaceOrderBody;
}

export type PostOrder = (key: string, body: PlaceOrderBody) => Promise<OrderView>;

export interface Refusal {
  code: ErrorCode | null;
  message: MessageKey;
  catalogChanged: boolean;
  sameAttempt: boolean;
}

export interface Stale {
  attempt: Attempt;
  totals: OrderTotals;
}

export type Outcome =
  | { kind: 'order'; order: OrderView }
  | ({ kind: 'stale' } & Stale)
  | { kind: 'refused'; refusal: Refusal };

export type Destination =
  { kind: 'pay'; path: string } | { kind: 'placed'; path: string } | { kind: 'cancelled' };

const CATALOG_CHANGED: readonly ErrorCode[] = [
  'INGREDIENT_UNAVAILABLE',
  'PRODUCT_UNAVAILABLE',
  'VALIDATION_FAILED',
];

export function refusalOf(failure: unknown): Refusal {
  if (!(failure instanceof ApiError))
    return { code: null, message: 'errors.generic', catalogChanged: false, sameAttempt: true };
  const catalogChanged = CATALOG_CHANGED.includes(failure.code);
  return {
    code: failure.code,
    message: catalogChanged ? 'checkout.catalogChanged' : errorMessageKey(failure),
    catalogChanged,
    sameAttempt: false,
  };
}

export function destinationOf(order: Pick<OrderView, 'id' | 'status'>): Destination {
  if (order.status === 'CANCELLED') return { kind: 'cancelled' };
  if (order.status === 'AWAITING_PAYMENT') return { kind: 'pay', path: `/pay/${order.id}` };
  return { kind: 'placed', path: `/order-placed/${order.id}` };
}

const sameBody = (a: PlaceOrderBody, b: PlaceOrderBody) => JSON.stringify(a) === JSON.stringify(b);

export function createAttempts(post: PostOrder, newKey: () => string) {
  let held: Attempt | null = null;

  const release = (attempt: Attempt) => {
    if (held === attempt) held = null;
  };

  const send = async (attempt: Attempt, body: PlaceOrderBody): Promise<Outcome> => {
    try {
      const order = await post(attempt.key, body);
      release(attempt);
      return { kind: 'order', order };
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === 'CART_STALE' && failure.totals)
        return { kind: 'stale', attempt, totals: failure.totals };
      const refusal = refusalOf(failure);
      if (!refusal.sameAttempt) release(attempt);
      return { kind: 'refused', refusal };
    }
  };

  return {
    press(body: PlaceOrderBody): Promise<Outcome> {
      held = held && sameBody(held.body, body) ? held : { key: newKey(), body };
      return send(held, body);
    },
    async confirm({ attempt, totals }: Stale): Promise<Outcome> {
      const outcome = await send(attempt, { ...attempt.body, expectedTotalVnd: totals.totalVnd });
      if (outcome.kind === 'refused' && outcome.refusal.code === 'IDEMPOTENCY_KEY_REUSED')
        return send(attempt, attempt.body);
      return outcome;
    },
    reset() {
      held = null;
    },
  };
}

export type Attempts = ReturnType<typeof createAttempts>;
