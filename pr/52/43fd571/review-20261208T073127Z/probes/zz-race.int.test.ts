import { randomUUID } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import {
  ORDER_UNWATCH,
  ORDER_UPDATED,
  ORDER_WATCH,
  SOCKET_NAMESPACE,
  SOCKET_PATH,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from '@poke-life/contracts';
import { io, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { insertOrder, startOrdersApp, type OrdersClient } from '../../../test/orders/orders-client.js';
import { useTestSchema } from '../../../test/setup/test-schema.js';
import type { Actor } from '../../common/actor.js';
import { RealtimeGateway } from './realtime.gateway.js';

const ORIGIN = 'http://localhost:5173';
type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

describe('probe: order.watch racing order.unwatch (CodeRabbit on ff4f0b4)', () => {
  const schema = useTestSchema();
  let client: OrdersClient;
  let productId = '';
  let owner: Actor;
  let other: Actor;
  let admin: Actor;
  const sockets: ClientSocket[] = [];

  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma, { env: { TRUSTED_PROXY_IPS: ['127.0.0.1'], WEB_ORIGINS: [ORIGIN] } });
    productId = (await client.productIds())['miso-soup'] ?? '';
    owner = await client.user('CUSTOMER');
    other = await client.user('CUSTOMER');
    admin = await client.user('ADMIN');
  });
  afterAll(async () => {
    for (const s of sockets) s.disconnect();
    await client.app.close();
  });

  const connect = async (actor: Actor) => {
    const s: ClientSocket = io(`${new URL(client.baseUrl).origin}${SOCKET_NAMESPACE}`, {
      path: SOCKET_PATH, transports: ['websocket'], reconnection: false, forceNew: true,
      auth: { token: client.token(actor) }, extraHeaders: { origin: ORIGIN },
    });
    sockets.push(s);
    await new Promise<void>((resolve, reject) => { s.once('connect', () => resolve()); s.once('connect_error', reject); });
    return s;
  };
  const roomsOf = (s: ClientSocket) => [...(client.app.get(RealtimeGateway).server.sockets.get(s.id ?? '')?.rooms ?? [])].filter((r) => r.startsWith('order:'));

  it('reports, over 50 tries each, where watch-then-unwatch sent back to back leaves the socket', async () => {
    const orderId = await insertOrder(schema.prisma, { userId: owner.userId, sandboxId: owner.sandboxId, status: 'PLACED', productId });
    const results: Record<string, { inRoomAfterUnwatchAck: number; tries: number; acks: string[] }> = {};
    for (const [name, actor, target] of [
      ['owner, own order', owner, orderId],
      ['other customer, owner’s order', other, orderId],
      ['other customer, unknown order', other, randomUUID()],
      ['real admin, owner’s order', admin, orderId],
    ] as const) {
      const s = await connect(actor);
      const r = { inRoomAfterUnwatchAck: 0, tries: 50, acks: [] as string[] };
      for (let i = 0; i < r.tries; i += 1) {
        const watched = s.emitWithAck(ORDER_WATCH, { orderId: target });
        const unwatched = s.emitWithAck(ORDER_UNWATCH, { orderId: target });
        const [w, u] = await Promise.all([watched, unwatched]);
        if (i === 0) r.acks.push(JSON.stringify(w), JSON.stringify(u));
        if (roomsOf(s).includes(`order:${target}`)) r.inRoomAfterUnwatchAck += 1;
        await s.emitWithAck(ORDER_UNWATCH, { orderId: target });
      }
      results[name] = r;
    }
    const seen: unknown[] = [];
    const ownerSocket = await connect(owner);
    ownerSocket.on(ORDER_UPDATED, (u) => seen.push(u));
    const w = ownerSocket.emitWithAck(ORDER_WATCH, { orderId });
    const u = ownerSocket.emitWithAck(ORDER_UNWATCH, { orderId });
    await Promise.all([w, u]);
    const stuck = roomsOf(ownerSocket);
    expect((await client.transition(admin, orderId, { to: 'PREPARING' })).status).toBe(200);
    await new Promise((r) => setTimeout(r, 500));
    appendFileSync('/tmp/tmp.pPG2WtV1Mp/logs/36-watch-race.log', `RACE RESULTS ${JSON.stringify(results)}\n`);
    appendFileSync('/tmp/tmp.pPG2WtV1Mp/logs/36-watch-race.log', `RACE OWNER after watch+unwatch: order rooms ${JSON.stringify(stuck)}; events received for one transition: ${seen.length}\n`);
    expect(true).toBe(true);
  });
});
