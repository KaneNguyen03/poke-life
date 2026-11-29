/** Order statuses, as in the `OrderStatus` enum of the schema. */
export const ORDER_STATUSES = [
  'AWAITING_PAYMENT',
  'PLACED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Who asks for a transition: the order's owner, an admin, or the system (payments, expiry). */
export const ORDER_ACTORS = ['owner', 'admin', 'system'] as const;
export type OrderActor = (typeof ORDER_ACTORS)[number];

export interface OrderTransition {
  from: OrderStatus;
  to: OrderStatus;
  actors: readonly OrderActor[];
  /** The caller must record why, e.g. a failed delivery. */
  reasonRequired: boolean;
}

/** Design §5.4. Every pair not listed here is invalid (409 ORDER_INVALID_TRANSITION). */
export const ORDER_TRANSITIONS: readonly OrderTransition[] = Object.freeze([
  { from: 'AWAITING_PAYMENT', to: 'PLACED', actors: ['system'], reasonRequired: false },
  { from: 'AWAITING_PAYMENT', to: 'CANCELLED', actors: ['system', 'owner'], reasonRequired: false },
  { from: 'PLACED', to: 'PREPARING', actors: ['admin'], reasonRequired: false },
  { from: 'PLACED', to: 'CANCELLED', actors: ['owner', 'admin'], reasonRequired: false },
  { from: 'PREPARING', to: 'OUT_FOR_DELIVERY', actors: ['admin'], reasonRequired: false },
  { from: 'PREPARING', to: 'CANCELLED', actors: ['admin'], reasonRequired: false },
  { from: 'OUT_FOR_DELIVERY', to: 'DELIVERED', actors: ['admin'], reasonRequired: false },
  // A failed delivery is recorded as this cancel.
  { from: 'OUT_FOR_DELIVERY', to: 'CANCELLED', actors: ['admin'], reasonRequired: true },
]);

function findTransition(from: OrderStatus, to: OrderStatus): OrderTransition | undefined {
  return ORDER_TRANSITIONS.find((t) => t.from === from && t.to === to);
}

export function canTransition(from: OrderStatus, to: OrderStatus, actor: OrderActor): boolean {
  return findTransition(from, to)?.actors.includes(actor) ?? false;
}

/** True when a valid transition from `from` to `to` must carry a reason. */
export function transitionRequiresReason(from: OrderStatus, to: OrderStatus): boolean {
  return findTransition(from, to)?.reasonRequired ?? false;
}

/** A card order waits for payment; a cash order is placed at once. */
export function initialOrderStatus(method: 'CASH_ON_DELIVERY' | 'SIMULATED_CARD'): OrderStatus {
  return method === 'SIMULATED_CARD' ? 'AWAITING_PAYMENT' : 'PLACED';
}
