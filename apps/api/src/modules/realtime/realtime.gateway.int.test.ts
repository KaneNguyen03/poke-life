import { randomUUID } from 'node:crypto';
import { MetadataScanner, ModulesContainer } from '@nestjs/core';
import { GATEWAY_METADATA } from '@nestjs/websockets/constants.js';
import { GatewayMetadataExplorer } from '@nestjs/websockets/gateway-metadata-explorer.js';
import {
  ORDER_UNWATCH,
  ORDER_UPDATED,
  ORDER_WATCH,
  SOCKET_NAMESPACE,
  SOCKET_PATH,
  type ClientToServerEvents,
  type OrderUpdated,
  type ServerToClientEvents,
  type WatchAck,
  type WatchOrder,
} from '@poke-life/contracts';
import { io, type Socket } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  insertOrder,
  startOrdersApp,
  type OrdersClient,
} from '../../../test/orders/orders-client.js';
import { DemoClient, ManualClock } from '../../../test/setup/demo-client.js';
import { useTestSchema } from '../../../test/setup/test-schema.js';
import type { Actor } from '../../common/actor.js';
import { Clock } from '../../common/clock.js';
import { RealtimeGateway } from './realtime.gateway.js';
import { SOCKET_EVENT_POLICIES } from './socket-events.js';

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
type Caller =
  'anonymous' | 'customerA' | 'customerB' | 'realAdmin' | 'sandbox1Admin' | 'sandbox2Admin';
type Answer = 'refused' | WatchAck;

const ORIGIN = 'http://localhost:5173';
const SEED_SANDBOX_ID = '00000000-5eed-4000-8000-000000000001';
const GRACE_MS = 300;
const OK = { ok: true } as const;
const NOT_FOUND = { ok: false, code: 'NOT_FOUND' } as const;

describe('the /rt socket', () => {
  const schema = useTestSchema();
  const clock = new ManualClock();
  const open: ClientSocket[] = [];
  let client: OrdersClient;
  let server: string;
  let productId: string;
  let actors: Record<Exclude<Caller, 'anonymous'>, Actor> & { sandbox1Customer: Actor };
  const sandbox1 = randomUUID();
  const sandbox2 = randomUUID();

  function connect(
    token: string | undefined,
    headers: Record<string, string> = { origin: ORIGIN },
    {
      namespace = SOCKET_NAMESPACE,
      query = {},
    }: { namespace?: string; query?: Record<string, string> } = {},
  ): ClientSocket {
    const socket: ClientSocket = io(`${server}${namespace}`, {
      path: SOCKET_PATH,
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
      auth: token === undefined ? {} : { token },
      query,
      extraHeaders: headers,
    });
    open.push(socket);
    return socket;
  }

  function handshake(socket: ClientSocket): Promise<string> {
    return new Promise((resolve) => {
      socket.once('connect', () => {
        resolve('connected');
      });
      socket.once('connect_error', (error) => {
        resolve(error.message);
      });
    });
  }

  async function connected(actor: Actor): Promise<ClientSocket> {
    const socket = connect(client.token(actor));
    expect(await handshake(socket)).toBe('connected');
    return socket;
  }

  const gateway = () => client.app.get(RealtimeGateway).server;

  function serverSocketOf(socket: ClientSocket) {
    const found = gateway().sockets.get(socket.id ?? '');
    if (!found) throw new Error('the server holds no socket for this client');
    return found;
  }

  function updates(socket: ClientSocket): OrderUpdated[] {
    const seen: OrderUpdated[] = [];
    socket.on(ORDER_UPDATED, (update) => seen.push(update));
    return seen;
  }

  const placedOrder = (owner: Actor) =>
    insertOrder(schema.prisma, {
      userId: owner.userId,
      sandboxId: owner.sandboxId,
      status: 'PLACED',
      productId,
    });

  async function prepare(admin: Actor, orderId: string): Promise<void> {
    expect((await client.transition(admin, orderId, { to: 'PREPARING' })).status).toBe(200);
  }

  async function settle(seen: () => number, count = 1): Promise<void> {
    await expect.poll(seen, { timeout: 5_000 }).toBe(count);
    await new Promise((resolve) => setTimeout(resolve, GRACE_MS));
  }

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma, {
      env: { TRUSTED_PROXY_IPS: ['127.0.0.1'], WEB_ORIGINS: [ORIGIN] },
      overrides: [{ provide: Clock, useValue: clock }],
    });
    server = new URL(client.baseUrl).origin;
    productId = (await client.productIds())['miso-soup'] ?? '';
    const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
    await schema.prisma.sandbox.createMany({
      data: [
        { id: sandbox1, ipHash: 'test', expiresAt: tomorrow },
        { id: sandbox2, ipHash: 'test', expiresAt: tomorrow },
      ],
    });
    actors = {
      customerA: await client.user('CUSTOMER'),
      customerB: await client.user('CUSTOMER'),
      realAdmin: await client.user('ADMIN'),
      sandbox1Admin: await client.user('ADMIN', sandbox1),
      sandbox2Admin: await client.user('ADMIN', sandbox2),
      sandbox1Customer: await client.user('CUSTOMER', sandbox1),
    };
  });

  afterEach(() => {
    for (const socket of open.splice(0)) socket.disconnect();
    clock.ms = Date.now();
  });

  afterAll(async () => {
    await client.app.close();
  });

  describe('handshake', () => {
    it('rejects a handshake without a token', async () => {
      expect(await handshake(connect(undefined))).toBe('UNAUTHENTICATED');
    });

    it('rejects a bad token, a tampered one and an expired one alike', async () => {
      const valid = client.token(actors.customerA);
      clock.ms -= 16 * 60_000;
      const expired = client.token(actors.customerA);
      clock.ms = Date.now();
      const tampered = `${valid.slice(0, -2)}${valid.endsWith('AA') ? 'BB' : 'AA'}`;
      for (const token of ['not-a-token', tampered, expired])
        expect(await handshake(connect(token))).toBe('UNAUTHENTICATED');
    });

    it('authenticates with the handshake token only: a refresh cookie, a bearer header or a query-string token alone is refused', async () => {
      const { response, jar } = await new DemoClient(client.baseUrl).createSandbox('198.51.100.7');
      expect(response.status).toBe(201);
      expect(jar.cookies.has('poke_rt_customer')).toBe(true);
      const token = client.token(actors.customerA);
      for (const header of [{ cookie: jar.header() }, { authorization: `Bearer ${token}` }])
        expect(await handshake(connect(undefined, { origin: ORIGIN, ...header }))).toBe(
          'UNAUTHENTICATED',
        );
      expect(await handshake(connect(undefined, { origin: ORIGIN }, { query: { token } }))).toBe(
        'UNAUTHENTICATED',
      );
    });

    it('refuses every handshake on the default namespace /, with or without a token, from any Origin, and keeps no socket of it', async () => {
      const token = client.token(actors.customerA);
      const attempts: [string | undefined, string][] = [
        [undefined, ORIGIN],
        [token, ORIGIN],
        [undefined, 'https://evil.example'],
      ];
      for (const [given, origin] of attempts)
        expect(await handshake(connect(given, { origin }, { namespace: '/' }))).toBe('FORBIDDEN');
      expect(gateway().server.of('/').sockets.size).toBe(0);
      await expect.poll(() => gateway().server.engine.clientsCount).toBe(0);
    });

    it('refuses an Origin outside WEB_ORIGINS, and a handshake with no Origin, even with a valid token', async () => {
      const token = client.token(actors.customerA);
      expect(await handshake(connect(token, { origin: 'https://evil.example' }))).toBe('FORBIDDEN');
      expect(await handshake(connect(token, {}))).toBe('FORBIDDEN');
      expect(await handshake(connect(token))).toBe('connected');
    });

    it('disconnects the socket when its token expires', async () => {
      clock.ms = Math.floor(Date.now() / 1000) * 1000;
      const token = client.token(actors.customerA);
      clock.ms += 15 * 60_000 - 1_000;
      const socket = connect(token);
      expect(await handshake(socket)).toBe('connected');
      const reason = await new Promise<string>((resolve) => {
        socket.once('disconnect', resolve);
      });
      expect(reason).toBe('io server disconnect');
    });

    it('drops the expiry timer of a socket that leaves before its token expires', async () => {
      clock.ms = Math.floor(Date.now() / 1000) * 1000;
      const token = client.token(actors.customerA);
      clock.ms += 15 * 60_000 - 1_000;
      const socket = connect(token);
      expect(await handshake(socket)).toBe('connected');
      const disconnect = vi.spyOn(serverSocketOf(socket), 'disconnect');
      socket.disconnect();
      await new Promise((resolve) => setTimeout(resolve, 1_500));
      expect(disconnect).not.toHaveBeenCalled();
    });
  });

  describe('rooms', () => {
    it('customer B cannot join A’s order room, and gets the same answer as for an order that does not exist', async () => {
      const orderId = await placedOrder(actors.customerA);
      const b = await connected(actors.customerB);
      const a = await connected(actors.customerA);
      const seenByA = updates(a);
      const seenByB = updates(b);
      expect(await b.emitWithAck(ORDER_WATCH, { orderId })).toEqual(NOT_FOUND);
      expect(await b.emitWithAck(ORDER_WATCH, { orderId: randomUUID() })).toEqual(NOT_FOUND);
      await prepare(actors.realAdmin, orderId);
      await settle(() => seenByA.length);
      expect(seenByB).toEqual([]);
    });

    it('sandbox 2’s admin gets no event of sandbox 1, which its own admin and the real admin get', async () => {
      const orderId = await placedOrder(actors.sandbox1Customer);
      const own = updates(await connected(actors.sandbox1Admin));
      const real = updates(await connected(actors.realAdmin));
      const other = updates(await connected(actors.sandbox2Admin));
      await prepare(actors.sandbox1Admin, orderId);
      await settle(() => own.length);
      expect(real.map((update) => update.id)).toEqual([orderId]);
      expect(other).toEqual([]);
    });

    it('a sandbox admin receives a seed order’s event, and cannot join the room of another sandbox’s order', async () => {
      const seedGuest = await client.user('CUSTOMER', SEED_SANDBOX_ID);
      const seedOrder = await placedOrder(seedGuest);
      const sandbox1Order = await placedOrder(actors.sandbox1Customer);
      const socket = await connected(actors.sandbox2Admin);
      const seen = updates(socket);
      expect(await socket.emitWithAck(ORDER_WATCH, { orderId: sandbox1Order })).toEqual(NOT_FOUND);
      await prepare(actors.realAdmin, seedOrder);
      await prepare(actors.sandbox1Admin, sandbox1Order);
      await settle(() => seen.length);
      expect(seen.map((update) => update.id)).toEqual([seedOrder]);
    });

    it('sends order.updated with exactly the order id, its new status and the time, once per socket', async () => {
      const orderId = await placedOrder(actors.customerA);
      const socket = await connected(actors.customerA);
      expect(await socket.emitWithAck(ORDER_WATCH, { orderId })).toEqual(OK);
      const seen = updates(socket);
      await prepare(actors.realAdmin, orderId);
      await settle(() => seen.length);
      const event = await schema.prisma.orderEvent.findFirstOrThrow({
        where: { orderId, to: 'PREPARING' },
      });
      expect(seen).toStrictEqual([
        { id: orderId, status: 'PREPARING', at: event.createdAt.toISOString() },
      ]);
    });
  });

  describe('client-to-server events', () => {
    const CALLERS: Caller[] = [
      'anonymous',
      'customerA',
      'customerB',
      'realAdmin',
      'sandbox1Admin',
      'sandbox2Admin',
    ];
    const ids = { customerA: '', sandbox1: '', seed: '' };
    const everyone = (answer: Answer) => ({
      customerA: answer,
      customerB: answer,
      realAdmin: answer,
      sandbox1Admin: answer,
      sandbox2Admin: answer,
    });
    const MATRIX: {
      name: string;
      event: typeof ORDER_WATCH | typeof ORDER_UNWATCH;
      body: () => WatchOrder;
      expect: Omit<Record<Caller, Answer>, 'anonymous'>;
    }[] = [
      {
        name: 'watch customer A’s order',
        event: ORDER_WATCH,
        body: () => ({ orderId: ids.customerA }),
        expect: {
          customerA: OK,
          customerB: NOT_FOUND,
          realAdmin: OK,
          sandbox1Admin: NOT_FOUND,
          sandbox2Admin: NOT_FOUND,
        },
      },
      {
        name: 'watch a sandbox-1 order',
        event: ORDER_WATCH,
        body: () => ({ orderId: ids.sandbox1 }),
        expect: {
          customerA: NOT_FOUND,
          customerB: NOT_FOUND,
          realAdmin: OK,
          sandbox1Admin: OK,
          sandbox2Admin: NOT_FOUND,
        },
      },
      {
        name: 'watch a seed-sandbox order',
        event: ORDER_WATCH,
        body: () => ({ orderId: ids.seed }),
        expect: {
          customerA: NOT_FOUND,
          customerB: NOT_FOUND,
          realAdmin: OK,
          sandbox1Admin: OK,
          sandbox2Admin: OK,
        },
      },
      {
        name: 'watch an order that does not exist',
        event: ORDER_WATCH,
        body: () => ({ orderId: randomUUID() }),
        expect: everyone(NOT_FOUND),
      },
      {
        name: 'watch with a malformed order id',
        event: ORDER_WATCH,
        body: () => ({ orderId: 'not-a-uuid' }),
        expect: everyone({ ok: false, code: 'VALIDATION_FAILED' }),
      },
      {
        name: 'unwatch customer A’s order',
        event: ORDER_UNWATCH,
        body: () => ({ orderId: ids.customerA }),
        expect: everyone(OK),
      },
    ];

    it('lists every event a gateway of the app handles in SOCKET_EVENT_POLICIES, and nothing they lack', () => {
      const explorer = new GatewayMetadataExplorer(new MetadataScanner());
      const eventsOf = (gateway: object) =>
        explorer.explore(gateway).map(({ message }) => String(message));
      const gateways = [...client.app.get(ModulesContainer).values()]
        .flatMap((module) => [...module.providers.values()])
        .filter(({ metatype }) => metatype && Reflect.hasMetadata(GATEWAY_METADATA, metatype))
        .map(({ instance }) => instance as object);
      expect(gateways.flatMap(eventsOf).sort()).toEqual(Object.keys(SOCKET_EVENT_POLICIES).sort());
      expect([...new Set(MATRIX.map(({ event }) => event))].sort()).toEqual(
        eventsOf(client.app.get(RealtimeGateway)).sort(),
      );
    });

    it('answers every event as its row says, and leaves the caller in the order’s room only after an accepted watch, for anonymous, customers A and B, and the three admins', async () => {
      ids.customerA = await placedOrder(actors.customerA);
      ids.sandbox1 = await placedOrder(actors.sandbox1Customer);
      ids.seed = await placedOrder(await client.user('CUSTOMER', SEED_SANDBOX_ID));
      const answers: [string, Caller, Answer, 'in its room' | 'not in it'][] = [];
      for (const caller of CALLERS) {
        const socket = connect(caller === 'anonymous' ? undefined : client.token(actors[caller]));
        const admitted = (await handshake(socket)) === 'connected';
        for (const { name, event, body } of MATRIX) {
          if (!admitted) {
            answers.push([name, caller, 'refused', 'not in it']);
            continue;
          }
          const message = body();
          const answer = await socket.emitWithAck(event, message);
          const joined = serverSocketOf(socket).rooms.has(`order:${message.orderId}`);
          answers.push([name, caller, answer, joined ? 'in its room' : 'not in it']);
        }
        socket.disconnect();
      }
      expect(answers).toEqual(
        CALLERS.flatMap((caller) =>
          MATRIX.map(({ name, event, expect: row }): [string, Caller, Answer, string] => {
            const answer = caller === 'anonymous' ? 'refused' : row[caller];
            const joins = event === ORDER_WATCH && answer !== 'refused' && answer.ok;
            return [name, caller, answer, joins ? 'in its room' : 'not in it'];
          }),
        ),
      );
    });
  });
});
