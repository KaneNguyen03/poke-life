import type { Actor } from './actor.js';

/** The admin scope that covers every order: a real admin's (design §6.5). */
export const REAL_SCOPE = 'real';

/** Who may follow which order over the socket. Implemented by `orders`, which owns the rule. */
export interface OrderWatchPolicy {
  /** The sandboxes an admin reads, or `REAL_SCOPE`: `scopeFor(actor, 'read')` as room keys. */
  adminScopes(actor: Actor): string[];
  /** Its owner, or an admin whose read scope covers it; false alike for others and unknown ids. */
  canWatch(actor: Actor, orderId: string): Promise<boolean>;
}

/** Injection token of the `OrderWatchPolicy`. */
export const ORDER_WATCH_POLICY = Symbol('ORDER_WATCH_POLICY');
