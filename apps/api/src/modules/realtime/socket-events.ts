import { ORDER_UNWATCH, ORDER_WATCH, type ClientToServerEvents } from '@poke-life/contracts';

/**
 * Who may send each client-to-server event: the socket's own boot check and authorization matrix
 * (design §6.3), since both of the HTTP side walk controllers only. Every socket is signed in;
 * `owner or admin in scope` is checked again per order by `OrderWatchPolicy.canWatch`.
 */
export const SOCKET_EVENT_POLICIES = {
  [ORDER_WATCH]: 'owner or admin in scope',
  [ORDER_UNWATCH]: 'authenticated',
} as const satisfies Record<keyof ClientToServerEvents, string>;
