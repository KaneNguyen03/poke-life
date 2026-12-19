import { randomUUIDv7 } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type {
  AdminChatThreadPageQuery,
  AdminChatThreadView,
  ChatMessageView,
  ChatPageQuery,
  ChatSend,
  ChatThreadView,
} from '@poke-life/contracts';
import type { ChatMessage, ChatThread } from '@prisma/client';
import type { Actor } from '../../common/actor.js';
import { AppError } from '../../common/app-error.js';
import { Clock } from '../../common/clock.js';
import { scopeFor } from '../demo/scope.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface SentMessage {
  thread: Pick<ChatThread, 'customerId' | 'sandboxId'>;
  message: ChatMessageView;
}

const iso = (at: Date | null) => at?.toISOString() ?? null;
const unread = (lastMessageAt: Date | null, readAt: Date | null) =>
  lastMessageAt !== null && (readAt === null || readAt < lastMessageAt);
const page = ({ cursor, limit }: ChatPageQuery) => ({
  take: limit,
  ...(cursor === undefined ? {} : { cursor: { id: cursor }, skip: 1 }),
});

export function ascendingIds(): () => string {
  let last = '';
  return () => {
    let id = randomUUIDv7();
    while (id <= last) id = randomUUIDv7();
    last = id;
    return id;
  };
}

function customerOf(actor: Actor): string {
  if (actor.role !== 'CUSTOMER')
    throw new AppError('FORBIDDEN', 'The support thread is a customer’s; admins use the inbox.');
  return actor.userId;
}

function messageView(message: ChatMessage, customerId: string): ChatMessageView {
  return {
    id: message.id,
    threadId: message.threadId,
    fromStaff: message.senderId !== customerId,
    body: message.body,
    createdAt: message.createdAt.toISOString(),
  };
}

@Injectable()
export class ChatService {
  private readonly nextMessageId = ascendingIds();

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(Clock) private readonly clock: Clock,
  ) {}

  async ownThread(actor: Actor): Promise<ChatThreadView> {
    const thread = await this.openThread(customerOf(actor));
    return {
      id: thread.id,
      lastMessageAt: iso(thread.lastMessageAt),
      unread: unread(thread.lastMessageAt, thread.customerReadAt),
    };
  }

  async ownMessages(actor: Actor, query: ChatPageQuery): Promise<ChatMessageView[]> {
    const customerId = customerOf(actor);
    await this.prisma.chatThread.updateMany({
      where: { customerId },
      data: { customerReadAt: this.clock.now() },
    });
    const messages = await this.prisma.chatMessage.findMany({
      where: { thread: { customerId } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...page(query),
    });
    return messages.map((message) => messageView(message, customerId));
  }

  async adminThreads(
    actor: Actor,
    { cursor, limit }: AdminChatThreadPageQuery,
  ): Promise<AdminChatThreadView[]> {
    const [at, id] = cursor ?? [];
    const after =
      at && id ? [{ lastMessageAt: { lt: at } }, { lastMessageAt: at, id: { lt: id } }] : [];
    const threads = await this.prisma.chatThread.findMany({
      where: {
        ...scopeFor(actor, 'read'),
        lastMessageAt: { not: null },
        ...(after.length > 0 && { OR: after }),
      },
      orderBy: [{ lastMessageAt: 'desc' }, { id: 'desc' }],
      include: { customer: { select: { id: true, name: true } } },
      take: limit,
    });
    return threads.map((thread) => ({
      id: thread.id,
      lastMessageAt: iso(thread.lastMessageAt),
      unread: unread(thread.lastMessageAt, thread.staffReadAt),
      customer: thread.customer,
    }));
  }

  async adminMessages(
    actor: Actor,
    threadId: string,
    query: ChatPageQuery,
  ): Promise<ChatMessageView[]> {
    const thread = await this.prisma.chatThread.findFirst({
      where: { id: threadId, ...scopeFor(actor, 'read') },
    });
    if (!thread) throw new AppError('NOT_FOUND', 'No such thread.');
    await this.prisma.chatThread.updateMany({
      where: { id: threadId, ...scopeFor(actor, 'write') },
      data: { staffReadAt: this.clock.now() },
    });
    const messages = await this.prisma.chatMessage.findMany({
      where: { threadId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...page(query),
    });
    return messages.map((message) => messageView(message, thread.customerId));
  }

  /** Null when the actor may not write to that thread: another's, outside the scope, or none named. */
  async send(actor: Actor, { threadId, body }: ChatSend): Promise<SentMessage | null> {
    const fromStaff = actor.role === 'ADMIN';
    const thread = fromStaff
      ? await this.writableThread(actor, threadId)
      : await this.customerThread(actor.userId, threadId);
    if (!thread) return null;
    const at = this.clock.now();
    const [message] = await this.prisma.$transaction([
      this.prisma.chatMessage.create({
        data: {
          id: this.nextMessageId(),
          threadId: thread.id,
          senderId: actor.userId,
          body,
          createdAt: at,
        },
      }),
      this.prisma.chatThread.update({
        where: { id: thread.id },
        data: { lastMessageAt: at, ...(fromStaff ? { staffReadAt: at } : { customerReadAt: at }) },
      }),
    ]);
    return { thread, message: messageView(message, thread.customerId) };
  }

  private async customerThread(customerId: string, threadId: string | undefined) {
    const thread = await this.openThread(customerId);
    return threadId === undefined || threadId === thread.id ? thread : null;
  }

  private writableThread(actor: Actor, threadId: string | undefined) {
    if (threadId === undefined) return null;
    return this.prisma.chatThread.findFirst({
      where: { id: threadId, ...scopeFor(actor, 'write') },
    });
  }

  private async openThread(customerId: string): Promise<ChatThread> {
    const open = await this.prisma.chatThread.findUnique({ where: { customerId } });
    if (open) return open;
    const { sandboxId } = await this.prisma.user.findUniqueOrThrow({
      where: { id: customerId },
      select: { sandboxId: true },
    });
    await this.prisma.chatThread.createMany({
      data: { id: randomUUIDv7(), customerId, sandboxId },
      skipDuplicates: true,
    });
    return this.prisma.chatThread.findUniqueOrThrow({ where: { customerId } });
  }
}
