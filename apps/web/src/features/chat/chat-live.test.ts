import type { AdminChatThreadView, ChatMessageView } from '@poke-life/contracts';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../../shared/api/client.js';
import type { Subscriber } from '../../shared/realtime/realtime.js';
import { createChat, OWN_THREAD } from './chat-live.js';

const realtime = vi.hoisted(() => ({
  subscribers: [] as Subscriber<unknown>[],
  sends: [] as { payload: unknown; timeoutMs: number; ack: PromiseWithResolvers<unknown> }[],
}));

vi.mock('../../shared/realtime/realtime.js', () => ({
  subscribe: (
    _client: unknown,
    _event: string,
    _schema: unknown,
    subscriber: Subscriber<unknown>,
  ) => {
    realtime.subscribers.push(subscriber);
    return () => undefined;
  },
  emitWithAck: (_client: unknown, _event: string, payload: unknown, timeoutMs: number) => {
    const ack = Promise.withResolvers<unknown>();
    realtime.sends.push({ payload, timeoutMs, ack });
    return ack.promise;
  },
}));

const THREAD = '00000000-0000-4000-8000-00000000a001';
const OTHER = '00000000-0000-4000-8000-00000000a002';
const CUSTOMER = { id: '00000000-0000-4000-8000-00000000c001', name: 'Demo guest' };

const message = (
  n: number,
  fromStaff: boolean,
  body: string,
  threadId = THREAD,
): ChatMessageView => ({
  id: `00000000-0000-4000-8000-0000000001${String(n).padStart(2, '0')}`,
  threadId,
  fromStaff,
  body,
  createdAt: `2026-12-20T03:00:${String(n).padStart(2, '0')}.000Z`,
});
const thread = (id: string, second: number, unread = false): AdminChatThreadView => ({
  id,
  lastMessageAt: `2026-12-20T03:00:${String(second).padStart(2, '0')}.000Z`,
  unread,
  customer: CUSTOMER,
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const socket = () => {
  const [only] = realtime.subscribers;
  if (!only) throw new Error('the chat did not subscribe');
  return only;
};
const lastSend = () => {
  const send = realtime.sends.at(-1);
  if (!send) throw new Error('nothing was sent');
  return send;
};

let paths: string[];
let answer: (path: string) => Promise<unknown>;
const client = {
  request: (path: string) => {
    paths.push(path);
    return answer(path);
  },
} as Pick<ApiClient, 'request'> as ApiClient;

beforeEach(() => {
  paths = [];
  realtime.subscribers.splice(0);
  realtime.sends.splice(0);
});

describe('the customer’s drawer', () => {
  let history: ChatMessageView[];
  let ownThread: AdminChatThreadView;
  const start = () => {
    answer = (path) =>
      Promise.resolve(
        path === '/chat/thread' ? ownThread : path.includes('messages') ? history : [],
      );
    const chat = createChat(client, 'customer');
    chat.follow();
    return chat;
  };

  beforeEach(() => {
    history = [];
    ownThread = thread(THREAD, 1);
  });

  it('shows a sent message as pending until its ack, with a 10-second limit, then as sent', async () => {
    const chat = start();
    chat.open(OWN_THREAD);
    await settle();
    chat.send('Is the salmon fresh today?');
    expect(chat.getState().outgoing).toMatchObject([
      { body: 'Is the salmon fresh today?', failure: null },
    ]);
    expect(lastSend()).toMatchObject({
      payload: { body: 'Is the salmon fresh today?' },
      timeoutMs: 10_000,
    });
    lastSend().ack.resolve({ ok: true, message: message(1, false, 'Is the salmon fresh today?') });
    await settle();
    expect(chat.getState().outgoing).toEqual([]);
    expect(chat.getState().messages.map((each) => each.body)).toEqual([
      'Is the salmon fresh today?',
    ]);
  });

  it.each(['RATE_LIMITED', 'VALIDATION_FAILED', 'INTERNAL', 'NOT_FOUND'] as const)(
    'keeps the text with the reason %s when the server refuses it, and sends it again on retry',
    async (code) => {
      const chat = start();
      chat.open(OWN_THREAD);
      chat.send('Sixth in ten seconds');
      lastSend().ack.resolve({ ok: false, code });
      await settle();
      const [refused] = chat.getState().outgoing;
      expect(refused).toMatchObject({ body: 'Sixth in ten seconds', failure: code });
      chat.retry(refused?.key ?? -1);
      expect(chat.getState().outgoing).toMatchObject([
        { body: 'Sixth in ten seconds', failure: null },
      ]);
      expect(realtime.sends.map((send) => send.payload)).toEqual([
        { body: 'Sixth in ten seconds' },
        { body: 'Sixth in ten seconds' },
      ]);
    },
  );

  it('marks a message not sent when no ack comes in time, and drops the mark once it lands after all', async () => {
    const chat = start();
    chat.open(OWN_THREAD);
    await settle();
    chat.send('Hello? ');
    lastSend().ack.reject(new Error('operation has timed out'));
    await settle();
    expect(chat.getState().outgoing).toMatchObject([{ body: 'Hello? ', failure: 'NO_ACK' }]);
    socket().onEvent(message(2, true, 'Hello?'));
    socket().onEvent(message(3, false, 'Something else'));
    expect(chat.getState().outgoing).toMatchObject([{ body: 'Hello? ', failure: 'NO_ACK' }]);
    socket().onEvent(message(4, false, 'Hello?'));
    expect(chat.getState().outgoing).toEqual([]);
  });

  it('shows a message that arrives while the history loads once, not twice and not never', async () => {
    const chat = start();
    await settle();
    const held = Promise.withResolvers<ChatMessageView[]>();
    answer = () => held.promise;
    chat.open(OWN_THREAD);
    socket().onEvent(message(3, true, 'Yes, caught this morning.'));
    held.resolve([message(1, false, 'Fresh?')]);
    await settle();
    const bodies = () => chat.getState().messages.map((each) => each.body);
    expect(bodies()).toEqual(['Fresh?', 'Yes, caught this morning.']);
    answer = () =>
      Promise.resolve([message(3, true, 'Yes, caught this morning.'), message(1, false, 'Fresh?')]);
    socket().onConnect();
    await settle();
    expect(bodies()).toEqual(['Fresh?', 'Yes, caught this morning.']);
  });

  it('shows the chat as out of date while the socket is down, and catches up on reconnect before clearing it', async () => {
    const chat = start();
    chat.open(OWN_THREAD);
    await settle();
    socket().onDisconnect?.();
    expect(chat.getState().stale).toBe(true);
    history = [message(4, true, 'Sent while you were away.')];
    paths = [];
    socket().onConnect();
    expect(chat.getState().stale).toBe(true);
    await settle();
    expect(paths.sort()).toEqual(['/chat/thread', '/chat/thread/messages']);
    expect(chat.getState()).toMatchObject({ stale: false, messages: history });
  });

  it('shows the unread badge for a reply while the drawer is closed, and clears it when the drawer opens, and only then', async () => {
    const chat = start();
    await settle();
    socket().onEvent(message(5, false, 'My own message from another tab'));
    expect(chat.getState().threads[0]?.unread).toBe(false);
    socket().onEvent(message(6, true, 'A reply'));
    expect(chat.getState().threads[0]?.unread).toBe(true);
    socket().onConnect();
    await settle();
    expect(chat.getState().threads[0]?.unread).toBe(true);
    chat.open(OWN_THREAD);
    expect(chat.getState().threads[0]?.unread).toBe(false);
    socket().onEvent(message(7, true, 'Another reply, read as it comes'));
    expect(chat.getState().threads[0]?.unread).toBe(false);
  });

  it('keeps a message sent before the drawer closed, and shows its refusal when it opens again', async () => {
    const chat = start();
    chat.open(OWN_THREAD);
    chat.send('Closing right after sending');
    chat.close();
    lastSend().ack.resolve({ ok: false, code: 'INTERNAL' });
    await settle();
    chat.open(OWN_THREAD);
    expect(chat.getState().outgoing).toMatchObject([
      { body: 'Closing right after sending', failure: 'INTERNAL' },
    ]);
  });

  it('announces a message from the other side once, and never one of its own', async () => {
    const chat = start();
    chat.open(OWN_THREAD);
    await settle();
    socket().onEvent(message(8, false, 'Mine'));
    expect(chat.getState().arrived).toBeNull();
    const reply = message(9, true, 'Theirs');
    socket().onEvent(reply);
    expect(chat.getState().arrived).toBe(reply);
    socket().onEvent({ ...reply });
    expect(chat.getState().arrived).toBe(reply);
  });
});

describe('the admin inbox', () => {
  let pages: Record<string, AdminChatThreadView[]>;
  const FIRST = '/admin/chat/threads?limit=20';
  const start = async () => {
    answer = (path) => Promise.resolve(pages[path] ?? []);
    const chat = createChat(client, 'staff');
    chat.follow();
    await settle();
    return chat;
  };
  const order = (chat: ReturnType<typeof createChat>) =>
    chat.getState().threads.map((each) => `${each.id.slice(-4)}${each.unread ? ' unread' : ''}`);
  const twenty = (from: number) =>
    Array.from({ length: 20 }, (_, n) =>
      thread(`00000000-0000-4000-8000-0000000b${String(from - n).padStart(4, '0')}`, 50 - n),
    );

  beforeEach(() => {
    pages = {};
  });

  it('asks for the next page after the last row’s lastMessageAt and id, and stops after a short page', async () => {
    const first = twenty(1020);
    pages[FIRST] = first;
    const chat = await start();
    const last = first.at(-1);
    const cursor = `${last?.lastMessageAt ?? ''}_${last?.id ?? ''}`;
    expect(cursor).toBe('2026-12-20T03:00:31.000Z_00000000-0000-4000-8000-0000000b1001');
    expect(chat.getState().more).toBe(cursor);
    pages[`${FIRST}&cursor=${encodeURIComponent(cursor)}`] = [thread(OTHER, 10)];
    await chat.loadMore();
    expect(chat.getState().threads).toHaveLength(21);
    expect(chat.getState().more).toBeNull();
  });

  it('moves a listed thread to the top on a new message, repeating and dropping none, unread unless it is open', async () => {
    pages[FIRST] = [thread(OTHER, 30), thread(THREAD, 20)];
    const chat = await start();
    socket().onEvent(message(40, false, 'Still there?'));
    expect(order(chat)).toEqual(['a001 unread', 'a002']);
    chat.open(OTHER);
    socket().onEvent(message(41, false, 'Me too', OTHER));
    expect(order(chat)).toEqual(['a002', 'a001 unread']);
  });

  it('reloads the first page for a message on a thread it does not list, and keeps the rows of later pages', async () => {
    const first = twenty(1020);
    pages[FIRST] = first;
    const chat = await start();
    const cursor = chat.getState().more ?? '';
    pages[`${FIRST}&cursor=${encodeURIComponent(cursor)}`] = [thread(OTHER, 10)];
    await chat.loadMore();
    pages[FIRST] = [thread(THREAD, 59, true), ...first.slice(0, 19)];
    socket().onEvent(message(59, false, 'New here', THREAD));
    await settle();
    expect(order(chat)).toHaveLength(22);
    expect(order(chat)[0]).toBe('a001 unread');
    expect(new Set(order(chat)).size).toBe(22);
    expect(chat.getState().more).toBeNull();
  });

  it('clears the unread marker of the thread it opens, and of no other, and replies to that thread', async () => {
    pages[FIRST] = [thread(OTHER, 30, true), thread(THREAD, 20, true)];
    const chat = await start();
    expect(order(chat)).toEqual(['a002 unread', 'a001 unread']);
    chat.open(THREAD);
    expect(order(chat)).toEqual(['a002 unread', 'a001']);
    expect(paths.at(-1)).toBe(`/admin/chat/threads/${THREAD}/messages`);
    chat.send('Yes, caught this morning.');
    expect(lastSend().payload).toEqual({ threadId: THREAD, body: 'Yes, caught this morning.' });
  });
});

const startCustomer = (history: ChatMessageView[] = []) => {
  answer = (path) =>
    Promise.resolve(
      path === '/chat/thread' ? thread(THREAD, 1) : path.includes('messages') ? history : [],
    );
  const chat = createChat(client, 'customer');
  chat.follow();
  return chat;
};
const startStaff = async (threads: AdminChatThreadView[]) => {
  answer = (path) => Promise.resolve(path.startsWith('/admin/chat/threads?') ? threads : []);
  const chat = createChat(client, 'staff');
  chat.follow();
  await settle();
  return chat;
};
const drawn = (chat: ReturnType<typeof createChat>) => [
  ...chat.getState().messages.map((each) => each.body),
  ...chat.getState().outgoing.map((each) => `${each.body} (${each.failure ?? 'pending'})`),
];

describe('a sent message and its echo, which 17 emits before the ack', () => {
  const ECHO = message(10, false, 'Fresh?');

  it('draws one copy when the echo comes before the ack, at every step', async () => {
    const chat = startCustomer();
    chat.open(OWN_THREAD);
    await settle();
    chat.send('Fresh? ');
    socket().onEvent(ECHO);
    expect(drawn(chat)).toEqual(['Fresh?']);
    lastSend().ack.resolve({ ok: true, message: ECHO });
    await settle();
    expect(drawn(chat)).toEqual(['Fresh?']);
  });

  it('draws one copy when the ack comes before the echo', async () => {
    const chat = startCustomer();
    chat.open(OWN_THREAD);
    await settle();
    chat.send('Fresh?');
    lastSend().ack.resolve({ ok: true, message: ECHO });
    await settle();
    expect(drawn(chat)).toEqual(['Fresh?']);
    socket().onEvent(ECHO);
    expect(drawn(chat)).toEqual(['Fresh?']);
  });

  it('keeps the message, with no "Not confirmed", when the echo came and the ack never does', async () => {
    const chat = startCustomer();
    chat.open(OWN_THREAD);
    await settle();
    chat.send('Fresh?');
    socket().onEvent(ECHO);
    lastSend().ack.reject(new Error('operation has timed out'));
    await settle();
    expect(drawn(chat)).toEqual(['Fresh?']);
  });

  it('marks it "Not confirmed" when neither the echo nor the ack comes', async () => {
    const chat = startCustomer();
    chat.open(OWN_THREAD);
    await settle();
    chat.send('Fresh?');
    lastSend().ack.reject(new Error('operation has timed out'));
    await settle();
    expect(drawn(chat)).toEqual(['Fresh? (NO_ACK)']);
  });

  it('takes one echo for one message only, the first of two with the same text', async () => {
    const chat = startCustomer();
    chat.open(OWN_THREAD);
    await settle();
    chat.send('ok');
    chat.send('ok');
    socket().onEvent(message(11, false, 'ok'));
    expect(drawn(chat)).toEqual(['ok', 'ok (pending)']);
    expect(chat.getState().outgoing.map((each) => each.key)).toEqual([1]);
  });

  it('never takes a refused message for the echo of the same text', async () => {
    const chat = startCustomer();
    chat.open(OWN_THREAD);
    await settle();
    chat.send('ok');
    lastSend().ack.resolve({ ok: false, code: 'RATE_LIMITED' });
    await settle();
    socket().onEvent(message(12, false, 'ok'));
    expect(drawn(chat)).toEqual(['ok', 'ok (RATE_LIMITED)']);
  });
});

describe('matching within the thread (N3)', () => {
  it('keeps a "Not confirmed" reply when a reply with the same text is acked in another thread', async () => {
    const chat = await startStaff([thread(OTHER, 30), thread(THREAD, 20)]);
    chat.open(OTHER);
    chat.send('Thanks');
    const first = lastSend();
    chat.open(THREAD);
    chat.send('Thanks');
    lastSend().ack.reject(new Error('operation has timed out'));
    await settle();
    first.ack.resolve({ ok: true, message: message(13, true, 'Thanks', OTHER) });
    await settle();
    expect(chat.getState().outgoing).toMatchObject([
      { threadId: THREAD, body: 'Thanks', failure: 'NO_ACK' },
    ]);
  });

  it('keeps a pending reply when the late history of the thread the admin left holds the same text', async () => {
    const chat = await startStaff([thread(OTHER, 30), thread(THREAD, 20)]);
    const held = Promise.withResolvers<ChatMessageView[]>();
    answer = (path) => (path.includes(OTHER) ? held.promise : Promise.resolve([]));
    chat.open(OTHER);
    chat.open(THREAD);
    chat.send('Thanks');
    held.resolve([message(22, true, 'Thanks', OTHER)]);
    await settle();
    expect(chat.getState().outgoing).toMatchObject([
      { threadId: THREAD, body: 'Thanks', failure: null },
    ]);
  });

  it('clears the drawer’s failed history once a later fetch of it succeeds', async () => {
    const chat = startCustomer();
    await settle();
    answer = (path) =>
      path.includes('messages')
        ? Promise.reject(new Error('500'))
        : Promise.resolve(thread(THREAD, 1));
    chat.open(OWN_THREAD);
    await settle();
    expect(chat.getState().failed).toBe(true);
    answer = (path) =>
      Promise.resolve(path.includes('messages') ? [message(14, true, 'Back')] : thread(THREAD, 1));
    socket().onEvent(message(14, true, 'Back'));
    await settle();
    expect(chat.getState().failed).toBe(false);
  });
});

describe('the read marker, and unread only until the thread opens (S2)', () => {
  it('fetches the drawer’s messages, moving the read marker, for a reply read live', async () => {
    const chat = startCustomer();
    chat.open(OWN_THREAD);
    await settle();
    paths = [];
    socket().onEvent(message(15, true, 'Read as it comes'));
    expect(paths).toEqual(['/chat/thread/messages']);
  });

  it('fetches the open thread’s messages, moving the staff read marker, for a message read live', async () => {
    const chat = await startStaff([thread(THREAD, 20)]);
    chat.open(THREAD);
    await settle();
    paths = [];
    socket().onEvent(message(16, false, 'Read as it comes'));
    expect(paths).toEqual([`/admin/chat/threads/${THREAD}/messages`]);
  });

  it('fetches no messages on a reconnect while the drawer is closed, so the badge stays', async () => {
    const chat = startCustomer();
    await settle();
    socket().onEvent(message(17, true, 'A reply'));
    paths = [];
    socket().onConnect();
    await settle();
    expect(paths).toEqual(['/chat/thread']);
    expect(chat.getState().threads[0]?.unread).toBe(true);
  });

  it('keeps the badge when the customer’s own message lands while it shows', async () => {
    const chat = startCustomer();
    await settle();
    socket().onEvent(message(18, true, 'A reply'));
    socket().onEvent(message(19, false, 'Sent from another tab'));
    expect(chat.getState().threads[0]?.unread).toBe(true);
  });

  it('keeps the open thread read when a list refetch still says unread', async () => {
    const chat = await startStaff([thread(THREAD, 20)]);
    chat.open(THREAD);
    await settle();
    answer = (path) =>
      Promise.resolve(path.startsWith('/admin/chat/threads?') ? [thread(THREAD, 20, true)] : []);
    socket().onConnect();
    await settle();
    expect(chat.getState().threads[0]?.unread).toBe(false);
  });
});

describe('announcing a new message once (S3)', () => {
  it('clears the announcement when the drawer opens and when it closes', async () => {
    const chat = startCustomer();
    await settle();
    socket().onEvent(message(20, true, 'While closed'));
    expect(chat.getState().arrived?.body).toBe('While closed');
    chat.open(OWN_THREAD);
    expect(chat.getState().arrived).toBeNull();
    socket().onEvent(message(21, true, 'While open'));
    expect(chat.getState().arrived?.body).toBe('While open');
    chat.close();
    expect(chat.getState().arrived).toBeNull();
  });
});

describe('a failed thread list (S4)', () => {
  it('says the first page failed, and a retry that succeeds clears it', async () => {
    answer = () => Promise.reject(new Error('500'));
    const chat = createChat(client, 'staff');
    chat.follow();
    await settle();
    expect(chat.getState()).toMatchObject({ listed: false, listFailed: true });
    answer = (path) =>
      Promise.resolve(path.startsWith('/admin/chat/threads?') ? [thread(THREAD, 20)] : []);
    await chat.reload();
    expect(chat.getState()).toMatchObject({ listed: true, listFailed: false });
  });
});
