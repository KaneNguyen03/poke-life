import { z } from 'zod';
import { MAX_PAGE_SIZE } from './common.js';

export const CHAT_SEND = 'chat.send';
export const CHAT_MESSAGE = 'chat.message';

/** Design §5.3: a message body is 1 to 2,000 characters, after trimming. */
export const MAX_CHAT_BODY = 2000;

export const chatMessageSchema = z.strictObject({
  id: z.uuid(),
  threadId: z.uuid(),
  fromStaff: z.boolean(),
  body: z.string(),
  createdAt: z.iso.datetime(),
});
export type ChatMessageView = z.infer<typeof chatMessageSchema>;

/** `unread`: a message arrived after the reader's side last read the thread. */
export const chatThreadSchema = z.strictObject({
  id: z.uuid(),
  lastMessageAt: z.iso.datetime().nullable(),
  unread: z.boolean(),
});
export type ChatThreadView = z.infer<typeof chatThreadSchema>;

export const adminChatThreadSchema = chatThreadSchema.extend({
  customer: z.strictObject({ id: z.uuid(), name: z.string() }),
});
export type AdminChatThreadView = z.infer<typeof adminChatThreadSchema>;

/** Newest first; `cursor` is the id of the last item of the previous page. */
export const chatPageQuerySchema = z.strictObject({
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(MAX_PAGE_SIZE),
});
export type ChatPageQuery = z.infer<typeof chatPageQuerySchema>;

/**
 * `GET /admin/chat/threads`: latest message first; `cursor` is the last row's `lastMessageAt` and
 * `id` joined by `_`, so a thread that gets a message between two pages does not move the cursor.
 */
export const adminChatThreadPageQuerySchema = chatPageQuerySchema.extend({
  cursor: z
    .string()
    .transform((value) => value.split('_'))
    .pipe(z.tuple([z.iso.datetime(), z.uuid()]))
    .optional(),
});
export type AdminChatThreadPageQuery = z.infer<typeof adminChatThreadPageQuerySchema>;

/**
 * `chat.send`. A customer writes to their own thread and may leave `threadId` out; an admin names
 * the thread. Unknown keys such as `senderId` are dropped: the sender is the socket's user.
 */
export const chatSendSchema = z.object({
  threadId: z.uuid().optional(),
  body: z
    .string()
    .trim()
    .min(1)
    .max(MAX_CHAT_BODY)
    .refine((value) => !value.includes('\u0000'), 'Text cannot contain a NUL character.'),
});
export type ChatSend = z.infer<typeof chatSendSchema>;

/**
 * `NOT_FOUND` alike for another customer's thread, one outside the admin's scope and none;
 * `INTERNAL` when the server could not store the message.
 */
export const chatSendAckSchema = z.discriminatedUnion('ok', [
  z.strictObject({ ok: z.literal(true), message: chatMessageSchema }),
  z.strictObject({
    ok: z.literal(false),
    code: z.enum(['VALIDATION_FAILED', 'NOT_FOUND', 'RATE_LIMITED', 'INTERNAL']),
  }),
]);
export type ChatSendAck = z.infer<typeof chatSendAckSchema>;

export interface ChatServerToClientEvents {
  [CHAT_MESSAGE]: (message: ChatMessageView) => void;
}

export interface ChatClientToServerEvents {
  [CHAT_SEND]: (body: ChatSend, ack: (answer: ChatSendAck) => void) => void;
}
