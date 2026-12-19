import { readFileSync } from 'node:fs';
const c = await import('<scratch>/clone/packages/contracts/dist/index.js');
const log = readFileSync('<scratch>/logs/live/03-chat-round-trip.txt', 'utf8').split('\n');
const json = (prefix) => JSON.parse(log.find((l) => l.startsWith(prefix)).slice(prefix.length + 1));
const results = {
  'customer ack -> chatSendAckSchema': c.chatSendAckSchema.safeParse(json('customer chat.send ack')).success,
  'admin ack -> chatSendAckSchema': c.chatSendAckSchema.safeParse(json('admin chat.send ack')).success,
  'admin list body -> adminChatThreadSchema[]': json('GET /admin/chat/threads (admin)').body.every((t) => c.adminChatThreadSchema.safeParse(t).success),
  'refusal ack -> chatSendAckSchema': c.chatSendAckSchema.safeParse({ ok: false, code: 'NOT_FOUND' }).success,
  'exception event is not a ChatSendAck': c.chatSendAckSchema.safeParse({ status: 'error', message: 'Internal server error' }).success,
};
console.log(results);
