import type { PaymentMethodView } from '@poke-life/contracts';
import {
  nextPaymentStatus,
  type OrderActor,
  type OrderStatus,
  type PaymentEvent,
  type PaymentStatus,
} from '@poke-life/domain';

export type CardOutcome = Extract<PaymentEvent, 'CARD_PAID' | 'CARD_DECLINED'>;

export interface PaymentStep {
  orderId: string;
  actor: OrderActor;
  from: OrderStatus;
  to: OrderStatus;
  method: PaymentMethodView;
  status: PaymentStatus;
  cardOutcome?: CardOutcome | undefined;
}

const PAID_STAGES: readonly OrderStatus[] = [
  'PLACED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

const CARD_OUTCOME_TARGETS: Readonly<Record<CardOutcome, OrderStatus>> = {
  CARD_PAID: 'PLACED',
  CARD_DECLINED: 'CANCELLED',
};

function fitsCardOutcome({ actor, to, cardOutcome }: PaymentStep): boolean {
  return (
    cardOutcome === undefined || (actor === 'system' && CARD_OUTCOME_TARGETS[cardOutcome] === to)
  );
}

function paymentEventOf({ to, method, cardOutcome }: PaymentStep): PaymentEvent | null {
  if (cardOutcome) return cardOutcome;
  if (to === 'CANCELLED') return 'ORDER_CANCELLED';
  if (to === 'DELIVERED' && method === 'CASH_ON_DELIVERY') return 'CASH_COLLECTED';
  return null;
}

function keepsCardRule({ method, from, to }: PaymentStep, next: PaymentStatus): boolean {
  if (method !== 'SIMULATED_CARD') return true;
  if (PAID_STAGES.includes(to)) return next === 'SUCCEEDED';
  if (to === 'CANCELLED' && PAID_STAGES.includes(from)) return next === 'REFUNDED';
  return true;
}

export function paymentStatusAfter(step: PaymentStep): PaymentStatus {
  const event = paymentEventOf(step);
  const next = event === null ? step.status : nextPaymentStatus(step.status, event);
  if (next === null || !fitsCardOutcome(step) || !keepsCardRule(step, next))
    throw new Error(
      `Order ${step.orderId}: a ${step.method} payment in ${step.status} cannot follow ` +
        `${step.from} → ${step.to} by ${step.actor} (${event ?? 'no payment event'}).`,
    );
  return next;
}
