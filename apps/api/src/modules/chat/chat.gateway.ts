import { Inject } from '@nestjs/common';
import {
  ConnectedSocket,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { CHAT_MESSAGE, CHAT_SEND, chatSendSchema, type ChatSendAck } from '@poke-life/contracts';
import { Clock } from '../../common/clock.js';
import { REAL_SCOPE } from '../../common/order-watch.js';
import { RateLimiter } from '../http/rate-limiter.js';
import {
  adminRoom,
  REALTIME_GATEWAY,
  Unparsed,
  userRoom,
  type RealtimeNamespace,
  type RealtimeSocket,
} from '../realtime/realtime.gateway.js';
import { ChatService } from './chat.service.js';

/** Design §8: 5 messages per 10 s for each user, across all of the user's sockets. */
const SEND_LIMIT = { limit: 5, windowMs: 10_000 };

/**
 * `chat.send` on `/rt`, whose handshake the realtime gateway authenticates. A stored message goes
 * to the customer's room and the rooms of the admins whose read scope covers the thread.
 */
@WebSocketGateway(REALTIME_GATEWAY)
export class ChatGateway {
  @WebSocketServer() readonly server!: RealtimeNamespace;
  private readonly limiter: RateLimiter;

  constructor(
    @Inject(ChatService) private readonly chat: ChatService,
    @Inject(Clock) clock: Clock,
  ) {
    this.limiter = new RateLimiter(() => clock.now().getTime());
  }

  @SubscribeMessage(CHAT_SEND)
  async send(
    @ConnectedSocket() socket: RealtimeSocket,
    @Unparsed() body: unknown,
  ): Promise<ChatSendAck> {
    const parsed = chatSendSchema.safeParse(body);
    if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED' };
    const { actor } = socket.data;
    if (!this.limiter.hit(actor.userId, SEND_LIMIT).allowed)
      return { ok: false, code: 'RATE_LIMITED' };
    const sent = await this.chat.send(actor, parsed.data);
    if (!sent) return { ok: false, code: 'NOT_FOUND' };
    const { customerId, sandboxId } = sent.thread;
    const scopes = sandboxId === null ? [REAL_SCOPE] : [REAL_SCOPE, sandboxId];
    this.server
      .to([userRoom(customerId), ...scopes.map(adminRoom)])
      .emit(CHAT_MESSAGE, sent.message);
    return { ok: true, message: sent.message };
  }
}
