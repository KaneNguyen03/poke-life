import { orderUpdatedSchema, type MeResponse, type OrderUpdated } from '@poke-life/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ApiClient, SessionState } from '../api/client.js';
import { emitWithAck, subscribe, type Subscriber } from './realtime.js';

const fake = vi.hoisted(() => {
  type Handler = (...args: never[]) => void;
  interface Options {
    path: string;
    transports: string[];
    auth: (send: (data: { token: string }) => void) => void;
  }
  class FakeSocket {
    readonly handlers = new Map<string, Handler[]>();
    readonly anyHandlers: ((event: string, payload: unknown) => void)[] = [];
    active = true;
    connected = false;
    closed = false;
    readonly sent: { timeoutMs: number; event: string; payload: unknown }[] = [];
    reconnects = 0;
    openedWithAnEarlierOneOpen = false;
    constructor(
      readonly url: string,
      readonly options: Options,
    ) {}
    on(event: string, handler: Handler) {
      this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
      return this;
    }
    onAny(handler: (event: string, payload: unknown) => void) {
      this.anyHandlers.push(handler);
      return this;
    }
    connect() {
      this.reconnects += 1;
      return this;
    }
    disconnect() {
      this.closed = true;
      return this;
    }
    timeout(timeoutMs: number) {
      return {
        emitWithAck: (event: string, payload: unknown) => {
          this.sent.push({ timeoutMs, event, payload });
          return Promise.resolve({ ok: true });
        },
      };
    }
    fire(event: 'connect'): void;
    fire(event: 'disconnect', reason: string): void;
    fire(event: 'connect_error', error: Error): void;
    fire(event: string, argument?: unknown) {
      for (const handler of this.handlers.get(event) ?? [])
        (handler as (value?: unknown) => void)(argument);
    }
    serverSends(event: string, payload: unknown) {
      for (const handler of this.anyHandlers) handler(event, payload);
    }
    handshake(): Promise<string> {
      return new Promise((resolve) => {
        this.options.auth(({ token }) => {
          resolve(token);
        });
      });
    }
  }
  return { FakeSocket, sockets: [] as FakeSocket[] };
});

vi.mock('socket.io-client', () => ({
  io: (url: string, options: ConstructorParameters<typeof fake.FakeSocket>[1]) => {
    const socket = new fake.FakeSocket(url, options);
    socket.openedWithAnEarlierOneOpen = fake.sockets.some((earlier) => !earlier.closed);
    fake.sockets.push(socket);
    return socket;
  },
}));

const ORDER = '00000000-0000-4000-8000-0000000000c1';
const UPDATE: OrderUpdated = { id: ORDER, status: 'PREPARING', at: '2026-12-07T03:00:00.000Z' };

const user = (id: string): MeResponse => ({
  id,
  email: `${id}@example.test`,
  name: 'Fictional visitor',
  phone: null,
  role: 'CUSTOMER',
  locale: 'en',
  sandboxId: null,
});
const VISITOR_A = user('00000000-0000-4000-8000-0000000000a1');
const VISITOR_B = user('00000000-0000-4000-8000-0000000000b1');

const unused = () => Promise.reject(new Error('not used by the socket'));

function fakeClient(initial: SessionState) {
  let state = initial;
  const listeners = new Set<() => void>();
  const tokens: (string | undefined)[] = [];
  let answer: (rejected: string | undefined) => Promise<string> = (rejected) =>
    Promise.resolve(rejected === undefined ? 'token-1' : `fresh-after-${rejected}`);
  const client: ApiClient = {
    slot: 'customer',
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    accessToken: (rejected) => {
      tokens.push(rejected);
      return answer(rejected);
    },
    restore: () => Promise.resolve(),
    login: unused,
    register: unused,
    logout: unused,
    request: unused,
    publicGet: unused,
    startDemo: unused,
    openDemoAdminSession: unused,
    close: () => undefined,
  };
  return {
    client,
    tokens,
    listeners,
    become(next: MeResponse | null) {
      state = next ? { status: 'signed-in', user: next } : { status: 'signed-out' };
      for (const listener of listeners) listener();
    },
    answerWith(next: typeof answer) {
      answer = next;
    },
  };
}

function recorder() {
  const events: OrderUpdated[] = [];
  let connects = 0;
  return {
    events,
    connects: () => connects,
    subscriber: {
      onEvent: (update: OrderUpdated) => events.push(update),
      onConnect: () => {
        connects += 1;
      },
    },
  };
}

const signedIn = (visitor: MeResponse): SessionState => ({ status: 'signed-in', user: visitor });

describe('the slot socket', () => {
  const stops: (() => void)[] = [];
  const follow = (
    client: ApiClient,
    subscriber: Subscriber<OrderUpdated> = recorder().subscriber,
  ) => {
    const stop = subscribe(client, 'order.updated', orderUpdatedSchema, subscriber);
    stops.push(stop);
    return stop;
  };

  afterEach(() => {
    for (const stop of stops.splice(0)) stop();
    fake.sockets.splice(0);
  });

  it('opens one socket on /rt for two subscribers, shares its events, and closes it after the last one leaves', () => {
    const { client, listeners } = fakeClient(signedIn(VISITOR_A));
    const first = recorder();
    const second = recorder();
    const stopFirst = follow(client, first.subscriber);
    const stopSecond = follow(client, second.subscriber);
    expect(fake.sockets).toHaveLength(1);
    const [socket] = fake.sockets;
    expect(socket?.url).toBe('/rt');
    expect(socket?.options).toMatchObject({
      path: '/api/v1/socket.io',
      transports: ['websocket'],
    });

    socket?.serverSends('order.updated', UPDATE);
    expect([first.events, second.events]).toEqual([[UPDATE], [UPDATE]]);

    stopFirst();
    expect(socket?.closed).toBe(false);
    stopSecond();
    expect(socket?.closed).toBe(true);
    expect(listeners.size).toBe(0);
  });

  it('opens nothing until the slot is signed in', () => {
    const session = fakeClient({ status: 'unknown' });
    follow(session.client);
    expect(fake.sockets).toHaveLength(0);
    session.become(VISITOR_A);
    expect(fake.sockets).toHaveLength(1);
  });

  it('hands over only events of the subscribed name that parse', () => {
    const { client } = fakeClient(signedIn(VISITOR_A));
    const seen = recorder();
    follow(client, seen.subscriber);
    const socket = fake.sockets[0];
    socket?.serverSends('chat.message', UPDATE);
    socket?.serverSends('order.updated', { ...UPDATE, totalVnd: 115_000 });
    socket?.serverSends('order.updated', { id: ORDER });
    socket?.serverSends('order.updated', UPDATE);
    expect(seen.events).toEqual([UPDATE]);
  });

  it('tells every subscriber when the socket cannot connect, from the very first attempt', () => {
    const { client } = fakeClient(signedIn(VISITOR_A));
    const seen: string[] = [];
    const record = (name: string) => ({
      onEvent: () => undefined,
      onConnect: () => seen.push(`${name} connected`),
      onDisconnect: () => seen.push(`${name} down`),
    });
    follow(client, record('a'));
    follow(client, record('b'));
    fake.sockets[0]?.fire('connect_error', new Error('FORBIDDEN'));
    fake.sockets[0]?.fire('connect');
    expect(seen).toEqual(['a down', 'b down', 'a connected', 'b connected']);
  });

  it('tells every subscriber when the connection drops, until it connects again', () => {
    const { client } = fakeClient(signedIn(VISITOR_A));
    const drops: string[] = [];
    const record = (name: string) => ({
      onEvent: () => undefined,
      onConnect: () => drops.push(`${name} connected`),
      onDisconnect: () => drops.push(`${name} dropped`),
    });
    follow(client, record('a'));
    follow(client, record('b'));
    fake.sockets[0]?.fire('connect');
    fake.sockets[0]?.fire('disconnect', 'transport close');
    fake.sockets[0]?.fire('connect');
    expect(drops).toEqual([
      'a connected',
      'b connected',
      'a dropped',
      'b dropped',
      'a connected',
      'b connected',
    ]);
  });

  it('tells every subscriber on each connection, the first and every reconnect', () => {
    const { client } = fakeClient(signedIn(VISITOR_A));
    const seen = recorder();
    follow(client, seen.subscriber);
    fake.sockets[0]?.fire('connect');
    fake.sockets[0]?.fire('connect');
    expect(seen.connects()).toBe(2);
  });

  it('hands the slot’s token to the handshake, and after the server closed the socket for expiry, a fresh one', async () => {
    const { client, tokens } = fakeClient(signedIn(VISITOR_A));
    follow(client);
    const socket = fake.sockets[0];
    expect(await socket?.handshake()).toBe('token-1');
    socket?.fire('disconnect', 'io server disconnect');
    expect(socket?.reconnects).toBe(1);
    expect(await socket?.handshake()).toBe('fresh-after-token-1');
    expect(tokens).toEqual([undefined, 'token-1']);
  });

  it('retries once with a fresh token after UNAUTHENTICATED, and stops after a second one or after FORBIDDEN', async () => {
    const { client, tokens } = fakeClient(signedIn(VISITOR_A));
    follow(client);
    const socket = fake.sockets[0];
    await socket?.handshake();
    if (socket) socket.active = false;
    socket?.fire('connect_error', new Error('UNAUTHENTICATED'));
    expect(await socket?.handshake()).toBe('fresh-after-token-1');
    socket?.fire('connect_error', new Error('UNAUTHENTICATED'));
    socket?.fire('connect_error', new Error('FORBIDDEN'));
    expect(socket?.reconnects).toBe(1);
    expect(tokens).toEqual([undefined, 'token-1']);
  });

  it('closes the old session’s socket when the session changes, before the new one opens, and delivers nothing from it', () => {
    const session = fakeClient(signedIn(VISITOR_A));
    const seen = recorder();
    follow(session.client, seen.subscriber);
    const old = fake.sockets[0];

    session.become(VISITOR_B);
    expect(
      fake.sockets.map((socket) => [socket.closed, socket.openedWithAnEarlierOneOpen]),
    ).toEqual([
      [true, false],
      [false, false],
    ]);
    old?.serverSends('order.updated', UPDATE);
    old?.fire('connect');
    expect([seen.events, seen.connects()]).toEqual([[], 0]);
    fake.sockets[1]?.serverSends('order.updated', UPDATE);
    expect(seen.events).toEqual([UPDATE]);
  });

  it('closes the socket on sign-out, and opens a new one for the next visitor', () => {
    const session = fakeClient(signedIn(VISITOR_A));
    follow(session.client);
    session.become(null);
    expect(fake.sockets.map((socket) => socket.closed)).toEqual([true]);
    session.become(VISITOR_B);
    expect(fake.sockets.map((socket) => socket.closed)).toEqual([true, false]);
  });

  it('never sends a token that arrives after its session ended', async () => {
    const session = fakeClient(signedIn(VISITOR_A));
    const late = Promise.withResolvers<string>();
    session.answerWith(() => late.promise);
    follow(session.client);
    const old = fake.sockets[0];
    let sent = false;
    old?.options.auth(() => {
      sent = true;
    });
    session.become(VISITOR_B);
    late.resolve('token-of-b');
    await late.promise;
    await Promise.resolve();
    expect(sent).toBe(false);
  });

  it('tells a subscriber that joins an already connected socket at once, and only that one', () => {
    const { client } = fakeClient(signedIn(VISITOR_A));
    const first = recorder();
    follow(client, first.subscriber);
    const [socket] = fake.sockets;
    if (socket) socket.connected = true;
    socket?.fire('connect');
    const late = recorder();
    follow(client, late.subscriber);
    expect([first.connects(), late.connects(), fake.sockets.length]).toEqual([1, 1, 1]);
  });

  it('sends an event with its time limit on the connected socket, and refuses at once, sending nothing, while it is not connected', async () => {
    const { client } = fakeClient(signedIn(VISITOR_A));
    await expect(emitWithAck(client, 'chat.send', { body: 'Hi' }, 10_000)).rejects.toThrow();
    follow(client);
    const [socket] = fake.sockets;
    await expect(emitWithAck(client, 'chat.send', { body: 'Hi' }, 10_000)).rejects.toThrow();
    if (socket) socket.connected = true;
    await expect(emitWithAck(client, 'chat.send', { body: 'Hi' }, 10_000)).resolves.toEqual({
      ok: true,
    });
    expect(socket?.sent).toEqual([
      { timeoutMs: 10_000, event: 'chat.send', payload: { body: 'Hi' } },
    ]);
  });
});
