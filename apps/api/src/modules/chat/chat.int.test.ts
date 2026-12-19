import { randomUUID } from 'node:crypto';
import { Logger, type INestApplication } from '@nestjs/common';
import { MetadataScanner } from '@nestjs/core';
import { GatewayMetadataExplorer } from '@nestjs/websockets/gateway-metadata-explorer.js';
import {
  adminChatThreadSchema,
  CHAT_MESSAGE,
  CHAT_SEND,
  chatMessageSchema,
  chatSendAckSchema,
  chatThreadSchema,
  SOCKET_NAMESPACE,
  SOCKET_PATH,
  type ChatClientToServerEvents,
  type ChatMessageView,
  type ChatSendAck,
  type ChatServerToClientEvents,
} from '@poke-life/contracts';
import { Prisma } from '@prisma/client';
import { io, type Socket } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { OrdersClient } from '../../../test/orders/orders-client.js';
import { startApp } from '../../../test/setup/app.js';
import { ManualClock } from '../../../test/setup/demo-client.js';
import { useTestSchema } from '../../../test/setup/test-schema.js';
import type { Actor } from '../../common/actor.js';
import { Clock } from '../../common/clock.js';
import { SandboxCleanup } from '../demo/sandbox-cleanup.js';
import { SEED_SANDBOX_EXPIRES_AT, SEED_SANDBOX_ID } from '../demo/sandbox.constants.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ChatGateway } from './chat.gateway.js';
import { ChatService } from './chat.service.js';

type ClientSocket = Socket<ChatServerToClientEvents, ChatClientToServerEvents>;
type Caller = 'customerA' | 'customerB' | 'realAdmin' | 'sandbox1Admin' | 'sandbox2Admin';
type Answer = ChatSendAck;

const ORIGIN = 'http://localhost:5173';
const GRACE_MS = 300;
const MINUTE = 60_000;
const NOT_FOUND = { ok: false, code: 'NOT_FOUND' } as const;
const INVALID = { ok: false, code: 'VALIDATION_FAILED' } as const;
const RATE_LIMITED = { ok: false, code: 'RATE_LIMITED' } as const;

describe('chat', () => {
  const schema = useTestSchema();
  const clock = new ManualClock();
  const open: ClientSocket[] = [];
  let app: INestApplication;
  let client: OrdersClient;
  let server: string;
  let actors: Record<Caller | 'sandbox1Customer' | 'seedCustomer', Actor>;
  const sandbox1 = randomUUID();
  const sandbox2 = randomUUID();

  async function connected(actor: Actor): Promise<ClientSocket> {
    const socket: ClientSocket = io(`${server}${SOCKET_NAMESPACE}`, {
      path: SOCKET_PATH,
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
      auth: { token: client.token(actor) },
      extraHeaders: { origin: ORIGIN },
    });
    open.push(socket);
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
    });
    return socket;
  }

  function received(socket: ClientSocket): ChatMessageView[] {
    const seen: ChatMessageView[] = [];
    socket.on(CHAT_MESSAGE, (message) => seen.push(chatMessageSchema.parse(message)));
    return seen;
  }

  const send = async (socket: ClientSocket, body: unknown): Promise<Answer> =>
    chatSendAckSchema.parse(await socket.timeout(5_000).emitWithAck(CHAT_SEND, body as never));

  async function settle(seen: () => number, count = 1): Promise<void> {
    await expect.poll(seen, { timeout: 2_000 }).toBe(count);
    await new Promise((resolve) => setTimeout(resolve, GRACE_MS));
  }

  const get = (actor: Actor | undefined, path: string) =>
    client.call('GET', path, actor ? { actor } : {});
  const messagesOf = async (actor: Actor, path = '/chat/thread/messages') =>
    chatMessageSchema.array().parse((await get(actor, path)).body);
  const inboxOf = async (admin: Actor, query = '') =>
    adminChatThreadSchema.array().parse((await get(admin, `/admin/chat/threads${query}`)).body);

  async function threadOf(customer: Actor): Promise<string> {
    const reply = await get(customer, '/chat/thread');
    expect(reply.status).toBe(200);
    return chatThreadSchema.parse(reply.body).id;
  }

  beforeAll(async () => {
    let baseUrl: string;
    ({ app, baseUrl } = await startApp({
      env: { TRUSTED_PROXY_IPS: ['127.0.0.1'], WEB_ORIGINS: [ORIGIN] },
      overrides: [
        { provide: PrismaService, useValue: schema.prisma },
        { provide: Clock, useValue: clock },
      ],
    }));
    client = new OrdersClient(app, baseUrl, schema.prisma);
    server = new URL(baseUrl).origin;
    const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
    await schema.prisma.sandbox.createMany({
      data: [
        { id: sandbox1, ipHash: 'test', expiresAt: tomorrow },
        { id: sandbox2, ipHash: 'test', expiresAt: tomorrow },
        { id: SEED_SANDBOX_ID, ipHash: 'seed', expiresAt: SEED_SANDBOX_EXPIRES_AT },
      ],
    });
    actors = {
      customerA: await client.user('CUSTOMER'),
      customerB: await client.user('CUSTOMER'),
      realAdmin: await client.user('ADMIN'),
      sandbox1Admin: await client.user('ADMIN', sandbox1),
      sandbox2Admin: await client.user('ADMIN', sandbox2),
      sandbox1Customer: await client.user('CUSTOMER', sandbox1),
      seedCustomer: await client.user('CUSTOMER', SEED_SANDBOX_ID),
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
    for (const socket of open.splice(0)) socket.disconnect();
    clock.ms += 11_000;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('chat.send and chat.message', () => {
    it('delivers a sandbox customer’s message within 2 s to the customer, the sandbox’s admin and the real admin, and the reply to the customer; a third client gets nothing', async () => {
      const customer = received(await connected(actors.sandbox1Customer));
      const ownAdmin = await connected(actors.sandbox1Admin);
      const ownAdminSeen = received(ownAdmin);
      const realAdmin = received(await connected(actors.realAdmin));
      const others = [actors.customerA, actors.customerB, actors.sandbox2Admin];
      const othersSeen = await Promise.all(
        others.map(async (actor) => received(await connected(actor))),
      );
      const sender = await connected(actors.sandbox1Customer);
      const ack = await send(sender, { body: 'Is the salmon fresh today?' });
      expect(ack).toMatchObject({ ok: true, message: { fromStaff: false } });
      await expect
        .poll(() => [customer.length, ownAdminSeen.length, realAdmin.length], { timeout: 2_000 })
        .toEqual([1, 1, 1]);
      expect(realAdmin).toEqual(ownAdminSeen);
      expect(customer).toEqual(ownAdminSeen);
      const threadId = ownAdminSeen[0]?.threadId;

      const reply = await send(ownAdmin, { threadId, body: 'Caught this morning.' });
      expect(reply).toMatchObject({ ok: true, message: { fromStaff: true, threadId } });
      await settle(() => customer.length, 2);
      expect(customer.map(({ body }) => body)).toEqual([
        'Is the salmon fresh today?',
        'Caught this morning.',
      ]);
      expect(othersSeen).toEqual([[], [], []]);
    });

    it('delivers a real customer’s message to the real admin and to no sandbox admin', async () => {
      const realAdmin = received(await connected(actors.realAdmin));
      const sandboxAdmins = [
        received(await connected(actors.sandbox1Admin)),
        received(await connected(actors.sandbox2Admin)),
      ];
      const otherCustomer = received(await connected(actors.customerB));
      await send(await connected(actors.customerA), { body: 'Hello from A' });
      await settle(() => realAdmin.length);
      expect([...sandboxAdmins, otherCustomer]).toEqual([[], [], []]);
    });

    it('delivers a seed-sandbox customer’s message to the real admin and to every sandbox admin, whose read scope covers it, and to no other customer', async () => {
      const admins = [
        received(await connected(actors.realAdmin)),
        received(await connected(actors.sandbox1Admin)),
        received(await connected(actors.sandbox2Admin)),
      ];
      const customers = [
        received(await connected(actors.customerA)),
        received(await connected(actors.customerB)),
      ];
      await send(await connected(actors.seedCustomer), { body: 'From the seed sandbox' });
      await expect
        .poll(() => admins.map(({ length }) => length), { timeout: 2_000 })
        .toEqual([1, 1, 1]);
      await new Promise((resolve) => setTimeout(resolve, GRACE_MS));
      expect(customers).toEqual([[], []]);
    });

    it('acks INTERNAL when the store fails, stores and sends nothing, and logs no part of the message', async () => {
      const body = 'QA-SECRET-BODY';
      vi.spyOn(app.get(ChatService), 'send').mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError(`Failing row contains (${body}).`, {
          code: 'P2010',
          clientVersion: Prisma.prismaVersion.client,
        }),
      );
      const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      const admin = received(await connected(actors.realAdmin));
      const before = await schema.prisma.chatMessage.count();
      expect(await send(await connected(actors.customerA), { body })).toEqual({
        ok: false,
        code: 'INTERNAL',
      });
      await new Promise((resolve) => setTimeout(resolve, GRACE_MS));
      expect(await schema.prisma.chatMessage.count()).toBe(before);
      expect(admin).toEqual([]);
      expect(logged.mock.calls).toEqual([
        ['chat_send_failed code=P2010 error=PrismaClientKnownRequestError'],
      ]);
    });

    it('lists messages stored in one millisecond in the order they were sent', async () => {
      const customer = await client.user('CUSTOMER');
      const socket = await connected(customer);
      const bodies = ['first', 'second', 'third', 'fourth', 'fifth'];
      for (const body of bodies) expect(await send(socket, { body })).toMatchObject({ ok: true });
      const listed = chatMessageSchema
        .array()
        .parse((await get(customer, '/chat/thread/messages')).body);
      expect(listed.map(({ body }) => body)).toEqual([...bodies].reverse());
      expect(new Set(listed.map(({ createdAt }) => createdAt)).size).toBe(1);
    });

    it('answers chat.send for every caller and thread as its row says, stores exactly the accepted messages, and refuses a socket without a token', async () => {
      const handled = new GatewayMetadataExplorer(new MetadataScanner())
        .explore(app.get(ChatGateway))
        .map(({ message }) => String(message));
      expect(handled).toEqual([CHAT_SEND]);
      const threads = {
        a: await threadOf(actors.customerA),
        sandbox1: await threadOf(actors.sandbox1Customer),
        seed: await threadOf(actors.seedCustomer),
      };
      const before = await schema.prisma.chatMessage.count();
      const ok = 'ok' as const;
      const rows: { name: string; body: () => unknown; expect: Record<Caller, Answer | 'ok'> }[] = [
        {
          name: 'own thread, no id',
          body: () => ({ body: 'mine' }),
          expect: {
            customerA: ok,
            customerB: ok,
            realAdmin: NOT_FOUND,
            sandbox1Admin: NOT_FOUND,
            sandbox2Admin: NOT_FOUND,
          },
        },
        {
          name: 'customer A’s thread',
          body: () => ({ threadId: threads.a, body: 'to A' }),
          expect: {
            customerA: ok,
            customerB: NOT_FOUND,
            realAdmin: ok,
            sandbox1Admin: NOT_FOUND,
            sandbox2Admin: NOT_FOUND,
          },
        },
        {
          name: 'a sandbox-1 thread',
          body: () => ({ threadId: threads.sandbox1, body: 'to sandbox 1' }),
          expect: {
            customerA: NOT_FOUND,
            customerB: NOT_FOUND,
            realAdmin: ok,
            sandbox1Admin: ok,
            sandbox2Admin: NOT_FOUND,
          },
        },
        {
          name: 'a seed-sandbox thread, which sandbox admins read but may not write',
          body: () => ({ threadId: threads.seed, body: 'to the seed sandbox' }),
          expect: { ...everyone(NOT_FOUND), realAdmin: ok },
        },
        {
          name: 'a thread that does not exist',
          body: () => ({ threadId: randomUUID(), body: 'to no one' }),
          expect: everyone(NOT_FOUND),
        },
        { name: 'an empty body', body: () => ({ body: '' }), expect: everyone(INVALID) },
        { name: 'a blank body', body: () => ({ body: '   ' }), expect: everyone(INVALID) },
        {
          name: 'a body of 2,001 characters',
          body: () => ({ threadId: threads.a, body: 'x'.repeat(2001) }),
          expect: everyone(INVALID),
        },
        {
          name: 'a malformed thread id',
          body: () => ({ threadId: 'not-a-uuid', body: 'hi' }),
          expect: everyone(INVALID),
        },
        {
          name: 'a body with a NUL character',
          body: () => ({ body: `a${String.fromCharCode(0)}b` }),
          expect: everyone(INVALID),
        },
        { name: 'no payload', body: () => 'hello', expect: everyone(INVALID) },
      ];
      const answers: [string, Caller, Answer | 'ok'][] = [];
      const expected: typeof answers = [];
      for (const caller of Object.keys(rows[0]?.expect ?? {}) as Caller[]) {
        const socket = await connected(actors[caller]);
        for (const row of rows) {
          const answer = await send(socket, row.body());
          answers.push([row.name, caller, answer.ok ? ok : answer]);
          expected.push([row.name, caller, row.expect[caller]]);
        }
      }
      expect(answers).toEqual(expected);
      const accepted = expected.filter(([, , answer]) => answer === ok).length;
      expect(await schema.prisma.chatMessage.count()).toBe(before + accepted);

      const anonymous = io(`${server}${SOCKET_NAMESPACE}`, {
        path: SOCKET_PATH,
        transports: ['websocket'],
        reconnection: false,
        forceNew: true,
        extraHeaders: { origin: ORIGIN },
      });
      open.push(anonymous);
      const refusal = await new Promise<string>((resolve) => {
        anonymous.once('connect', () => {
          resolve('connected');
        });
        anonymous.once('connect_error', (error) => {
          resolve(error.message);
        });
      });
      expect(refusal).toBe('UNAUTHENTICATED');
    });

    it('accepts a body of exactly 2,000 characters and trims the spaces around it', async () => {
      const socket = await connected(actors.customerB);
      expect(await send(socket, { body: 'x'.repeat(2000) })).toMatchObject({ ok: true });
      const ack = await send(socket, { body: '  hello  ' });
      expect(ack).toMatchObject({ ok: true, message: { body: 'hello' } });
    });

    it('ignores a spoofed senderId: the sender is the socket’s user', async () => {
      const threadId = await threadOf(actors.customerA);
      const customer = await connected(actors.customerA);
      const admin = await connected(actors.realAdmin);
      const fromCustomer = await send(customer, {
        body: 'spoofed as B',
        senderId: actors.customerB.userId,
      });
      const fromAdmin = await send(admin, {
        threadId,
        body: 'spoofed as A',
        senderId: actors.customerA.userId,
      });
      expect(fromAdmin).toMatchObject({ ok: true, message: { fromStaff: true } });
      const ids = [fromCustomer, fromAdmin].map((ack) => (ack.ok ? ack.message.id : ''));
      const stored = await schema.prisma.chatMessage.findMany({
        where: { id: { in: ids } },
        orderBy: { body: 'desc' },
        select: { body: true, senderId: true },
      });
      expect(stored).toEqual([
        { body: 'spoofed as B', senderId: actors.customerA.userId },
        { body: 'spoofed as A', senderId: actors.realAdmin.userId },
      ]);
    });

    it('refuses the 6th message in 10 s per user, across the user’s sockets, stores and sends none of it, and accepts again 10 s after the first', async () => {
      const first = await connected(actors.customerA);
      const second = await connected(actors.customerA);
      const admin = received(await connected(actors.realAdmin));
      const before = await schema.prisma.chatMessage.count();
      const answers: Answer[] = [];
      for (const socket of [first, second, first, second, first])
        answers.push(await send(socket, { body: `message ${String(answers.length + 1)}` }));
      expect(answers.map(({ ok }) => ok)).toEqual([true, true, true, true, true]);
      expect(await send(second, { body: 'sixth' })).toEqual(RATE_LIMITED);
      expect(await send(await connected(actors.customerB), { body: 'B is not limited' })).toEqual(
        expect.objectContaining({ ok: true }),
      );
      clock.ms += 9_999;
      expect(await send(first, { body: 'still too soon' })).toEqual(RATE_LIMITED);
      await settle(() => admin.length, 6);
      expect(await schema.prisma.chatMessage.count()).toBe(before + 6);
      expect(admin.map(({ body }) => body)).not.toContain('sixth');
      clock.ms += 1;
      expect(await send(first, { body: 'after the window' })).toMatchObject({ ok: true });
    });
  });

  describe('HTTP', () => {
    it('gives each customer their own thread and messages only, refuses admins the customer routes with 403 and anonymous callers with 401', async () => {
      const a = await connected(actors.customerA);
      expect(await send(a, { body: 'only for A' })).toMatchObject({ ok: true });
      const threadA = await threadOf(actors.customerA);
      const threadB = await threadOf(actors.customerB);
      expect(threadB).not.toBe(threadA);
      expect((await messagesOf(actors.customerB)).map(({ body }) => body)).not.toContain(
        'only for A',
      );
      expect(await messagesOf(actors.customerA)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ body: 'only for A', threadId: threadA }),
        ]),
      );
      for (const path of ['/chat/thread', '/chat/thread/messages']) {
        expect((await get(undefined, path)).status).toBe(401);
        for (const admin of ['realAdmin', 'sandbox1Admin', 'sandbox2Admin'] as const)
          expect((await get(actors[admin], path)).status).toBe(403);
      }
    });

    it('shows the real admin every thread, a sandbox admin its own sandbox’s and the seed sandbox’s, and answers another sandbox’s or a real customer’s thread with 404', async () => {
      await send(await connected(actors.customerA), { body: 'real customer' });
      await send(await connected(actors.sandbox1Customer), { body: 'sandbox 1 customer' });
      await send(await connected(actors.seedCustomer), { body: 'seed customer' });
      const threadA = await threadOf(actors.customerA);
      const thread1 = await threadOf(actors.sandbox1Customer);
      const seed = await threadOf(actors.seedCustomer);
      await threadOf(await client.user('CUSTOMER', sandbox2));
      const listed = async (admin: Caller) =>
        (await inboxOf(actors[admin])).map(({ id }) => id).sort();
      expect(await listed('realAdmin')).toEqual(expect.arrayContaining([threadA, thread1, seed]));
      expect(await listed('sandbox1Admin')).toEqual([thread1, seed].sort());
      expect(await listed('sandbox2Admin')).toEqual([seed]);
      const messages = (admin: Caller | undefined, thread: string) =>
        get(admin && actors[admin], `/admin/chat/threads/${thread}/messages`);
      const staffReadAt = async () =>
        (await schema.prisma.chatThread.findUniqueOrThrow({ where: { id: seed } })).staffReadAt;
      const before = await staffReadAt();
      clock.ms += 1_000;
      expect((await messages('sandbox2Admin', seed)).status).toBe(200);
      expect(await staffReadAt()).toEqual(before);
      expect((await messages('realAdmin', seed)).status).toBe(200);
      expect(await staffReadAt()).toEqual(new Date(clock.ms));
      expect(chatMessageSchema.array().parse((await messages('realAdmin', thread1)).body)).toEqual(
        expect.arrayContaining([expect.objectContaining({ body: 'sandbox 1 customer' })]),
      );
      expect((await messages('sandbox1Admin', thread1)).status).toBe(200);
      expect((await messages('sandbox2Admin', thread1)).status).toBe(404);
      expect((await messages('sandbox1Admin', threadA)).status).toBe(404);
      expect((await messages('customerB', threadA)).status).toBe(403);
      expect((await messages(undefined, threadA)).status).toBe(401);
      for (const caller of ['customerA', 'customerB'] as const)
        expect((await get(actors[caller], '/admin/chat/threads')).status).toBe(403);
      expect((await get(undefined, '/admin/chat/threads')).status).toBe(401);
    });

    it('marks a thread unread for the side that has not read the latest message, and read once that side reads the messages', async () => {
      const customer = await client.user('CUSTOMER');
      const unreadForStaff = async () =>
        (await inboxOf(actors.realAdmin)).find(({ customer: { id } }) => id === customer.userId)
          ?.unread;
      const unreadForCustomer = async () =>
        chatThreadSchema.parse((await get(customer, '/chat/thread')).body).unread;
      const threadId = await threadOf(customer);
      expect(await send(await connected(customer), { body: 'Hi' })).toMatchObject({ ok: true });
      expect([await unreadForStaff(), await unreadForCustomer()]).toEqual([true, false]);
      clock.ms += 1_000;
      await get(actors.realAdmin, `/admin/chat/threads/${threadId}/messages`);
      expect(await unreadForStaff()).toBe(false);
      clock.ms += 1_000;
      const admin = await connected(actors.realAdmin);
      expect(await send(admin, { threadId, body: 'Hello' })).toMatchObject({ ok: true });
      expect([await unreadForStaff(), await unreadForCustomer()]).toEqual([false, true]);
      clock.ms += 1_000;
      await get(customer, '/chat/thread/messages');
      expect(await unreadForCustomer()).toBe(false);
    });

    it('lists messages newest first, at most limit a page, and continues after the cursor', async () => {
      const customer = await client.user('CUSTOMER');
      const socket = await connected(customer);
      for (const body of ['one', 'two', 'three']) {
        clock.ms += 1;
        await send(socket, { body });
      }
      const first = await messagesOf(customer, '/chat/thread/messages?limit=2');
      expect(first.map(({ body }) => body)).toEqual(['three', 'two']);
      const rest = await messagesOf(
        customer,
        `/chat/thread/messages?limit=2&cursor=${first[1]?.id ?? ''}`,
      );
      expect(rest.map(({ body }) => body)).toEqual(['one']);
      expect((await get(customer, '/chat/thread/messages?limit=51')).status).toBe(400);
    });

    it('pages the inbox after the last row’s lastMessageAt and id, so a thread that moves to the top between pages is not shown twice', async () => {
      const sandbox = randomUUID();
      await schema.prisma.sandbox.create({
        data: { id: sandbox, ipHash: 'test', expiresAt: new Date(clock.ms + 24 * 3600 * 1000) },
      });
      const admin = await client.user('ADMIN', sandbox);
      const oldest = await client.user('CUSTOMER', sandbox);
      const middle = await client.user('CUSTOMER', sandbox);
      const newest = await client.user('CUSTOMER', sandbox);
      for (const customer of [oldest, middle, newest]) {
        clock.ms += 1_000;
        await send(await connected(customer), { body: 'Hello' });
      }
      const first = await inboxOf(admin, '?limit=2');
      expect(first.map(({ customer }) => customer.id)).toEqual([newest.userId, middle.userId]);
      clock.ms += 1_000;
      await send(await connected(middle), { body: 'Again' });
      const last = first[1];
      const cursor = encodeURIComponent(`${last?.lastMessageAt ?? ''}_${last?.id ?? ''}`);
      const next = await inboxOf(admin, `?limit=1&cursor=${cursor}`);
      expect(next.map(({ customer }) => customer.id)).toEqual([oldest.userId]);
      expect((await get(admin, '/admin/chat/threads?cursor=not-a-cursor')).status).toBe(400);
    });

    it('opens one thread for a customer whose first calls arrive together', async () => {
      const customer = await client.user('CUSTOMER');
      const service = app.get(ChatService);
      const threads = await Promise.allSettled(
        Array.from({ length: 20 }, () => service.ownThread(customer)),
      );
      expect(threads.map(({ status }) => status)).toEqual(Array(20).fill('fulfilled'));
    });

    it('files the thread under the user row’s sandbox even when the token names none', async () => {
      const guest = await client.user('CUSTOMER', sandbox2);
      await threadOf({ ...guest, sandboxId: null });
      const thread = await schema.prisma.chatThread.findUniqueOrThrow({
        where: { customerId: guest.userId },
      });
      expect(thread.sandboxId).toBe(sandbox2);
    });
  });

  it('cleanup of a sandbox whose customer, guest admin and the real admin have all sent messages succeeds and leaves no rows behind', async () => {
    const sandbox = randomUUID();
    await schema.prisma.sandbox.create({
      data: { id: sandbox, ipHash: 'test', expiresAt: new Date(clock.ms + MINUTE) },
    });
    const guest = await client.user('CUSTOMER', sandbox);
    const guestAdmin = await client.user('ADMIN', sandbox);
    const threadId = await threadOf(guest);
    expect(await send(await connected(guest), { body: 'from the guest' })).toMatchObject({
      ok: true,
    });
    for (const admin of [guestAdmin, actors.realAdmin])
      expect(await send(await connected(admin), { threadId, body: 'from staff' })).toMatchObject({
        ok: true,
      });
    const rows = async () => ({
      sandbox: await schema.prisma.sandbox.count({ where: { id: sandbox } }),
      users: await schema.prisma.user.count({
        where: { id: { in: [guest.userId, guestAdmin.userId] } },
      }),
      threads: await schema.prisma.chatThread.count({ where: { id: threadId } }),
      messages: await schema.prisma.chatMessage.count({ where: { threadId } }),
      senders: (
        await schema.prisma.chatMessage.findMany({
          where: { threadId },
          select: { senderId: true },
        })
      )
        .map(({ senderId }) => senderId)
        .sort(),
    });
    expect(await rows()).toEqual({
      sandbox: 1,
      users: 2,
      threads: 1,
      messages: 3,
      senders: [guest.userId, guestAdmin.userId, actors.realAdmin.userId].sort(),
    });
    await schema.prisma.sandbox.update({
      where: { id: sandbox },
      data: { expiresAt: new Date(clock.ms - 20 * MINUTE) },
    });
    expect((await app.get(SandboxCleanup).run()).deleted).toBe(1);
    expect(await rows()).toEqual({ sandbox: 0, users: 0, threads: 0, messages: 0, senders: [] });
    expect(await schema.prisma.user.count({ where: { id: actors.realAdmin.userId } })).toBe(1);
  });

  function everyone(answer: Answer): Record<Caller, Answer> {
    return {
      customerA: answer,
      customerB: answer,
      realAdmin: answer,
      sandbox1Admin: answer,
      sandbox2Admin: answer,
    };
  }
});
