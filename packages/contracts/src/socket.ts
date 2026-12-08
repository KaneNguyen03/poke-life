import { z } from 'zod';
import { orderStatusSchema } from './orders.js';

/** The Socket.IO namespace of the API's gateway (design §8). */
export const SOCKET_NAMESPACE = '/rt';

/** The Engine.IO path: under the API prefix, so the rule that routes `/api` routes the socket too. */
export const SOCKET_PATH = '/api/v1/socket.io';

export const ORDER_UPDATED = 'order.updated';
export const ORDER_WATCH = 'order.watch';
export const ORDER_UNWATCH = 'order.unwatch';

/** The handshake's `auth`: the access token of the tab's own slot (design §6.2). */
export const socketAuthSchema = z.object({ token: z.string().min(1) });

/**
 * Why the server refused a connection: `UNAUTHENTICATED` (no token, a bad or an expired one)
 * means refresh and retry; `FORBIDDEN` (an origin outside `WEB_ORIGINS`) means stop.
 */
export const SOCKET_REFUSALS = ['UNAUTHENTICATED', 'FORBIDDEN'] as const;
export type SocketRefusal = (typeof SOCKET_REFUSALS)[number];

/** Tells a page to fetch the order again; it never carries totals, the address or the user. */
export const orderUpdatedSchema = z.strictObject({
  id: z.uuid(),
  status: orderStatusSchema,
  at: z.iso.datetime(),
});
export type OrderUpdated = z.infer<typeof orderUpdatedSchema>;

export const watchOrderSchema = z.strictObject({ orderId: z.uuid() });
export type WatchOrder = z.infer<typeof watchOrderSchema>;

/** The answer to a watch: `NOT_FOUND` alike for an order that is not the caller's and one that does not exist. */
export const watchAckSchema = z.discriminatedUnion('ok', [
  z.strictObject({ ok: z.literal(true) }),
  z.strictObject({ ok: z.literal(false), code: z.enum(['NOT_FOUND', 'VALIDATION_FAILED']) }),
]);
export type WatchAck = z.infer<typeof watchAckSchema>;

export interface ServerToClientEvents {
  [ORDER_UPDATED]: (update: OrderUpdated) => void;
}

export interface ClientToServerEvents {
  [ORDER_WATCH]: (body: WatchOrder, ack: (answer: WatchAck) => void) => void;
  [ORDER_UNWATCH]: (body: WatchOrder, ack: (answer: WatchAck) => void) => void;
}
