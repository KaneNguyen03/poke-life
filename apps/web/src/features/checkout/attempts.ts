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
  outcomeKnown: boolean;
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

const isWrittenNothing = (failure: ApiError) =>
  failure.status >= 400 &&
  failure.status < 500 &&
  failure.code !== 'INTERNAL' &&
  failure.code !== 'IDEMPOTENCY_KEY_REUSED';

export function refusalOf(failure: unknown): Refusal {
  if (!(failure instanceof ApiError))
    return { code: null, message: 'errors.generic', catalogChanged: false, outcomeKnown: false };
  const catalogChanged = CATALOG_CHANGED.includes(failure.code);
  return {
    code: failure.code,
    message: catalogChanged ? 'checkout.catalogChanged' : errorMessageKey(failure),
    catalogChanged,
    outcomeKnown: isWrittenNothing(failure),
  };
}

export function destinationOf(order: Pick<OrderView, 'id' | 'status'>): Destination {
  if (order.status === 'CANCELLED') return { kind: 'cancelled' };
  if (order.status === 'AWAITING_PAYMENT') return { kind: 'pay', path: `/pay/${order.id}` };
  return { kind: 'placed', path: `/order-placed/${order.id}` };
}

const sameBody = (a: PlaceOrderBody, b: PlaceOrderBody) => JSON.stringify(a) === JSON.stringify(b);

interface Held {
  key: string;
  sent: PlaceOrderBody[];
  unknown: boolean;
}

type Answer = Outcome | { kind: 'reused' };

async function answerOf(post: PostOrder, key: string, body: PlaceOrderBody): Promise<Answer> {
  try {
    return { kind: 'order', order: await post(key, body) };
  } catch (failure) {
    if (failure instanceof ApiError && failure.code === 'IDEMPOTENCY_KEY_REUSED')
      return { kind: 'reused' };
    if (failure instanceof ApiError && failure.code === 'CART_STALE' && failure.totals)
      return { kind: 'stale', attempt: { key, body }, totals: failure.totals };
    return { kind: 'refused', refusal: refusalOf(failure) };
  }
}

export function createAttempts(post: PostOrder, newKey: () => string) {
  let held: Held | null = null;

  const settle = (attempt: Held, outcome: Outcome): Outcome => {
    if (outcome.kind === 'refused' && !outcome.refusal.outcomeKnown) attempt.unknown = true;
    const ends = outcome.kind === 'order' || (outcome.kind === 'refused' && !attempt.unknown);
    if (held === attempt && ends) held = null;
    return outcome;
  };

  const send = async (attempt: Held, body: PlaceOrderBody): Promise<Outcome> => {
    const earlier = attempt.sent.filter((each) => !sameBody(each, body));
    if (earlier.length === attempt.sent.length) attempt.sent.push(body);
    for (const each of [body, ...earlier]) {
      const answer = await answerOf(post, attempt.key, each);
      if (answer.kind !== 'reused') return settle(attempt, answer);
    }
    return settle(attempt, {
      kind: 'refused',
      refusal: refusalOf(new ApiError(422, 'IDEMPOTENCY_KEY_REUSED')),
    });
  };

  return {
    press(body: PlaceOrderBody): Promise<Outcome> {
      const current =
        held && (held.unknown || held.sent.some((each) => sameBody(each, body)))
          ? held
          : (held = { key: newKey(), sent: [], unknown: false });
      return send(current, body);
    },
    confirm({ attempt, totals }: Stale): Promise<Outcome> {
      if (held?.key !== attempt.key)
        held = { key: attempt.key, sent: [attempt.body], unknown: false };
      return send(held, { ...attempt.body, expectedTotalVnd: totals.totalVnd });
    },
    reset() {
      if (!held?.unknown) held = null;
    },
  };
}

export type Attempts = ReturnType<typeof createAttempts>;
