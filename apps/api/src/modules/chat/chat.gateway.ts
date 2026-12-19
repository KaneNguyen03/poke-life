import { Inject, Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { CHAT_MESSAGE, CHAT_SEND, chatSendSchema, type ChatSendAck } from '@poke-life/contracts';
import { Prisma } from '@prisma/client';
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
import { ChatService, type SentMessage } from './chat.service.js';

const SENDS_PER_USER = { limit: 5, windowMs: 10_000 };

function failure(error: unknown): string {
  const code = error instanceof Prisma.PrismaClientKnownRequestError ? error.code : 'none';
  const kind = error instanceof Error ? error.constructor.name : typeof error;
  return `chat_send_failed code=${code} error=${kind}`;
}

/**
 * `chat.send` on `/rt`, whose handshake the realtime gateway authenticates. A stored message goes
 * to the customer's room and the rooms of the admins whose read scope covers the thread.
 */
@WebSocketGateway(REALTIME_GATEWAY)
export class ChatGateway {
  @WebSocketServer() readonly server!: RealtimeNamespace;
  private readonly limiter: RateLimiter;
  private readonly logger = new Logger(ChatGateway.name);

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
    if (!this.limiter.hit(actor.userId, SENDS_PER_USER).allowed)
      return { ok: false, code: 'RATE_LIMITED' };
    let sent: SentMessage | null;
    try {
      sent = await this.chat.send(actor, parsed.data);
    } catch (error) {
      this.logger.error(failure(error));
      return { ok: false, code: 'INTERNAL' };
    }
    if (!sent) return { ok: false, code: 'NOT_FOUND' };
    const { customerId, sandboxId } = sent.thread;
    const scopes = sandboxId === null ? [REAL_SCOPE] : [REAL_SCOPE, sandboxId];
    this.server
      .to([userRoom(customerId), ...scopes.map(adminRoom)])
      .emit(CHAT_MESSAGE, sent.message);
    return { ok: true, message: sent.message };
  }
}
