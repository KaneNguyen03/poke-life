import { SOCKET_NAMESPACE, SOCKET_PATH, type SocketRefusal } from '@poke-life/contracts';
import { io, type Socket } from 'socket.io-client';
import { resolveApiOrigin, type ApiClient } from '../api/client.js';

export interface EventSchema<T> {
  safeParse(value: unknown): { success: true; data: T } | { success: false };
}

export interface Subscriber<T> {
  onEvent: (payload: T) => void;
  /**
   * Runs on every connection, the first included, and at once when the subscriber joins a socket
   * that is already connected, so the subscriber fetches what it missed.
   */
  onConnect: () => void;
  /** Runs when the connection drops; events are missed until the next `onConnect`. */
  onDisconnect?: () => void;
}

interface Listener {
  event: string;
  deliver: (payload: unknown) => void;
  onConnect: () => void;
  onDisconnect: () => void;
}

interface Live {
  userId: string;
  socket: Socket;
}

interface Hub {
  listeners: Set<Listener>;
  live: Live | null;
  stop: () => void;
}

const RETRY_WITH_A_FRESH_TOKEN: SocketRefusal = 'UNAUTHENTICATED';
const origin = resolveApiOrigin(import.meta.env.VITE_API_ORIGIN);
const hubs = new Map<ApiClient, Hub>();

function signedInUser(client: ApiClient): string | null {
  const state = client.getState();
  return state.status === 'signed-in' ? state.user.id : null;
}

function close(hub: Hub): void {
  hub.live?.socket.disconnect();
  hub.live = null;
}

function connect(hub: Hub, client: ApiClient, userId: string): Live {
  let sent: string | undefined;
  let rejected: string | undefined;
  let retried = false;
  const socket = io(`${origin}${SOCKET_NAMESPACE}`, {
    path: SOCKET_PATH,
    transports: ['websocket'],
    forceNew: true,
    auth: (send) => {
      client.accessToken(rejected).then(
        (token) => {
          if (hub.live?.socket !== socket || signedInUser(client) !== userId) return;
          sent = token;
          rejected = undefined;
          send({ token });
        },
        () => undefined,
      );
    },
  });
  const listeners = () => (hub.live?.socket === socket ? [...hub.listeners] : []);
  socket.on('connect', () => {
    retried = false;
    for (const listener of listeners()) listener.onConnect();
  });
  socket.onAny((event: string, payload: unknown) => {
    for (const listener of listeners()) if (listener.event === event) listener.deliver(payload);
  });
  socket.on('connect_error', (error) => {
    for (const listener of listeners()) listener.onDisconnect();
    if (socket.active || retried || error.message !== RETRY_WITH_A_FRESH_TOKEN) return;
    retried = true;
    rejected = sent;
    socket.connect();
  });
  socket.on('disconnect', (reason) => {
    for (const listener of listeners()) listener.onDisconnect();
    if (reason !== 'io server disconnect') return;
    rejected = sent;
    socket.connect();
  });
  return { userId, socket };
}

function start(client: ApiClient): Hub {
  const hub: Hub = { listeners: new Set(), live: null, stop: () => undefined };
  const follow = () => {
    const userId = signedInUser(client);
    if (hub.live && hub.live.userId !== userId) close(hub);
    if (!hub.live && userId !== null) hub.live = connect(hub, client, userId);
  };
  hub.stop = client.subscribe(follow);
  hubs.set(client, hub);
  follow();
  return hub;
}

/**
 * Sends one event on the slot's open socket and resolves with its ack. Rejects at once when the
 * socket is not connected, so nothing is queued to go out later, and when no ack comes in
 * `timeoutMs`.
 */
export function emitWithAck(
  client: ApiClient,
  event: string,
  payload: unknown,
  timeoutMs: number,
): Promise<unknown> {
  const socket = hubs.get(client)?.live?.socket;
  if (!socket?.connected) return Promise.reject(new Error('The socket is not connected.'));
  return socket.timeout(timeoutMs).emitWithAck(event, payload);
}

/**
 * Listens to one server event on the slot's socket (design §8). A tab has one socket per slot,
 * shared by every subscriber, open while the slot is signed in and something subscribes. A
 * session change closes it before the new session's socket opens, so no event of the old
 * session reaches the new one.
 */
export function subscribe<T>(
  client: ApiClient,
  event: string,
  schema: EventSchema<T>,
  subscriber: Subscriber<T>,
): () => void {
  const listener: Listener = {
    event,
    deliver: (payload) => {
      const parsed = schema.safeParse(payload);
      if (parsed.success) subscriber.onEvent(parsed.data);
    },
    onConnect: () => {
      subscriber.onConnect();
    },
    onDisconnect: () => {
      subscriber.onDisconnect?.();
    },
  };
  const hub = hubs.get(client) ?? start(client);
  hub.listeners.add(listener);
  if (hub.live?.socket.connected) listener.onConnect();
  return () => {
    hub.listeners.delete(listener);
    if (hub.listeners.size > 0) return;
    hub.stop();
    close(hub);
    hubs.delete(client);
  };
}
