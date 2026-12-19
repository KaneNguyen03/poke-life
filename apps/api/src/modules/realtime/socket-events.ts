import {
  CHAT_SEND,
  ORDER_UNWATCH,
  ORDER_WATCH,
  type ChatClientToServerEvents,
  type ClientToServerEvents,
} from '@poke-life/contracts';

/**
 * Who may send each client-to-server event: the socket's own boot check and authorization matrix
 * (design §6.3), since both of the HTTP side walk controllers only. Every socket is signed in;
 * `owner or admin in scope` is checked again per order by `OrderWatchPolicy.canWatch`, and
 * `chat.send`'s thread by `ChatService.send`.
 */
export const SOCKET_EVENT_POLICIES = {
  [ORDER_WATCH]: 'owner or admin in scope',
  [ORDER_UNWATCH]: 'authenticated',
  [CHAT_SEND]: 'customer: own thread; admin: thread in write scope',
} as const satisfies Record<keyof (ClientToServerEvents & ChatClientToServerEvents), string>;
