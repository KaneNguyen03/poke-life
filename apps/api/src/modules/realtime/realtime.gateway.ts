import {
  createParamDecorator,
  Inject,
  type ExecutionContext,
  type OnModuleDestroy,
} from '@nestjs/common';
import {
  ConnectedSocket,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  type OnGatewayConnection,
  type OnGatewayInit,
} from '@nestjs/websockets';
import {
  ORDER_UNWATCH,
  ORDER_UPDATED,
  ORDER_WATCH,
  SOCKET_NAMESPACE,
  SOCKET_PATH,
  socketAuthSchema,
  watchOrderSchema,
  type ClientToServerEvents,
  type ServerToClientEvents,
  type SocketRefusal,
  type WatchAck,
} from '@poke-life/contracts';
import type { Namespace, Socket } from 'socket.io';
import { TOKEN_VERIFIER, type TokenVerifier, type VerifiedToken } from '../../common/actor.js';
import { Clock } from '../../common/clock.js';
import { OrderEvents, type OrderStatusChanged } from '../../common/order-events.js';
import { ORDER_WATCH_POLICY, REAL_SCOPE, type OrderWatchPolicy } from '../../common/order-watch.js';
import { AppConfig } from '../config/app-config.js';

type RealtimeSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  VerifiedToken
>;
type RealtimeNamespace = Namespace<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  VerifiedToken
>;

const userRoom = (userId: string) => `user:${userId}`;
const adminRoom = (scope: string) => `admins:${scope}`;
const orderRoom = (orderId: string) => `order:${orderId}`;
const refusal = (code: SocketRefusal) => new Error(code);
const refuseEveryHandshake = (_socket: Socket, next: (error: Error) => void) => {
  next(refusal('FORBIDDEN'));
};

// Nest runs global pipes on a message body param (https://docs.nestjs.com/websockets/pipes), and
// the HTTP body pipe refuses one without a zodDto; a custom param reaches the handler as sent.
const Unparsed = createParamDecorator((_data: unknown, context: ExecutionContext): unknown =>
  context.switchToWs().getData(),
);

/** The `/rt` namespace (design §8): handshake auth, rooms checked for ownership and scope. */
@WebSocketGateway({
  namespace: SOCKET_NAMESPACE,
  path: SOCKET_PATH,
  transports: ['websocket'],
  serveClient: false,
})
export class RealtimeGateway
  implements OnGatewayInit<RealtimeNamespace>, OnGatewayConnection<RealtimeSocket>, OnModuleDestroy
{
  @WebSocketServer() readonly server!: RealtimeNamespace;
  private readonly origins: ReadonlySet<string>;
  private stopListening: (() => void) | undefined;

  constructor(
    @Inject(TOKEN_VERIFIER) private readonly tokens: TokenVerifier,
    @Inject(ORDER_WATCH_POLICY) private readonly watching: OrderWatchPolicy,
    @Inject(OrderEvents) private readonly events: OrderEvents,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(AppConfig) config: AppConfig,
  ) {
    this.origins = new Set(config.env.WEB_ORIGINS);
  }

  afterInit(namespace: RealtimeNamespace): void {
    namespace.server.of('/').use(refuseEveryHandshake);
    namespace.use((socket, next) => {
      next(this.admit(socket));
    });
    this.stopListening = this.events.subscribe((change) => {
      namespace.to(roomsOf(change)).emit(ORDER_UPDATED, {
        id: change.orderId,
        status: change.to,
        at: change.at.toISOString(),
      });
    });
  }

  handleConnection(socket: RealtimeSocket): void {
    const { actor, expiresAt } = socket.data;
    const admins = actor.role === 'ADMIN' ? this.watching.adminScopes(actor).map(adminRoom) : [];
    void socket.join([userRoom(actor.userId), ...admins]);
    const expiry = setTimeout(() => {
      socket.disconnect(true);
    }, expiresAt.getTime() - this.clock.now().getTime());
    socket.once('disconnect', () => {
      clearTimeout(expiry);
    });
  }

  @SubscribeMessage(ORDER_WATCH)
  async watch(
    @ConnectedSocket() socket: RealtimeSocket,
    @Unparsed() body: unknown,
  ): Promise<WatchAck> {
    const parsed = watchOrderSchema.safeParse(body);
    if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED' };
    if (!(await this.watching.canWatch(socket.data.actor, parsed.data.orderId)))
      return { ok: false, code: 'NOT_FOUND' };
    await socket.join(orderRoom(parsed.data.orderId));
    return { ok: true };
  }

  @SubscribeMessage(ORDER_UNWATCH)
  async unwatch(
    @ConnectedSocket() socket: RealtimeSocket,
    @Unparsed() body: unknown,
  ): Promise<WatchAck> {
    const parsed = watchOrderSchema.safeParse(body);
    if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED' };
    await socket.leave(orderRoom(parsed.data.orderId));
    return { ok: true };
  }

  onModuleDestroy(): void {
    this.stopListening?.();
  }

  private admit(socket: RealtimeSocket): Error | undefined {
    if (!this.origins.has(socket.handshake.headers.origin ?? '')) return refusal('FORBIDDEN');
    const auth = socketAuthSchema.safeParse(socket.handshake.auth);
    const verified = auth.success ? this.tokens.verifyToken(auth.data.token) : null;
    if (!verified) return refusal('UNAUTHENTICATED');
    socket.data = verified;
    return undefined;
  }
}

function roomsOf(change: OrderStatusChanged): string[] {
  const sandbox = change.sandboxId === null ? [] : [adminRoom(change.sandboxId)];
  return [orderRoom(change.orderId), userRoom(change.userId), adminRoom(REAL_SCOPE), ...sandbox];
}
