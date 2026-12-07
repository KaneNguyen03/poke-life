import {
  CSRF_HEADER,
  CSRF_HEADER_VALUE,
  sandboxSessionResponseSchema,
  sessionResponseSchema,
  SLOT_HEADER,
  type LoginBody,
  type MeResponse,
  type RegisterBody,
  type SessionResponse,
  type Slot,
} from '@poke-life/contracts';
import { ApiError } from './api-error.js';

export const API_PREFIX = '/api/v1';
export const REFRESH_RACE_RETRY_MS = 200;
const EXPIRY_MARGIN_MS = 5_000;

export interface Locks {
  request<T>(name: string, task: () => Promise<T>): Promise<T>;
}

export interface SessionChannel {
  post(message: HandOff): void;
  close(): void;
}

export type OpenChannel = (name: string, onMessage: (message: unknown) => void) => SessionChannel;

export interface Parser<T> {
  parse(value: unknown): T;
}

export interface ApiClientDeps {
  slot: Slot;
  origin: string;
  fetch: typeof fetch;
  locks: Locks;
  openChannel: OpenChannel;
  now: () => number;
}

export type SessionState =
  { status: 'unknown' } | { status: 'signed-out' } | { status: 'signed-in'; user: MeResponse };

export type HandOff = { kind: 'session'; session: SessionResponse } | { kind: 'signed-out' };

export interface ApiClient {
  readonly slot: Slot;
  getState: () => SessionState;
  subscribe: (listener: () => void) => () => void;
  restore(): Promise<void>;
  login(body: LoginBody): Promise<MeResponse>;
  register(body: RegisterBody): Promise<MeResponse>;
  logout(): Promise<void>;
  request<T>(path: string, parser: Parser<T>, init?: RequestInit): Promise<T>;
  /**
   * The slot's access token for its socket; given the token the server `rejected` or expired, a
   * newer one through the same refresh as requests.
   */
  accessToken(rejected?: string): Promise<string>;
  publicGet<T>(path: string, parser: Parser<T>): Promise<T>;
  startDemo(): Promise<MeResponse>;
  openDemoAdminSession(): Promise<void>;
  close(): void;
}

interface HeldToken {
  accessToken: string;
  expiresAt: number;
}

export function resolveApiOrigin(configured: string | undefined): string {
  return (configured ?? '').trim().replace(/\/+$/, '');
}

export function slotLockName(slot: Slot): string {
  return `poke-refresh:${slot}`;
}

function parseHandOff(message: unknown): HandOff | null {
  if (typeof message !== 'object' || message === null || !('kind' in message)) return null;
  if (message.kind === 'signed-out') return { kind: 'signed-out' };
  if (message.kind !== 'session' || !('session' in message)) return null;
  const session = sessionResponseSchema.safeParse(message.session);
  return session.success ? { kind: 'session', session: session.data } : null;
}

const delay = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

export function createApiClient(deps: ApiClientDeps): ApiClient {
  const { slot } = deps;
  const baseUrl = `${deps.origin}${API_PREFIX}`;
  const listeners = new Set<() => void>();
  let state: SessionState = { status: 'unknown' };
  let held: HeldToken | null = null;
  let refreshing: Promise<HeldToken | null> | null = null;

  const publish = (next: SessionState) => {
    state = next;
    for (const listener of listeners) listener();
  };

  const adopt = (session: SessionResponse): HeldToken => {
    held = {
      accessToken: session.accessToken,
      expiresAt: deps.now() + session.expiresIn * 1000,
    };
    publish({ status: 'signed-in', user: session.user });
    return held;
  };

  const forget = () => {
    held = null;
    publish({ status: 'signed-out' });
  };

  const channel = deps.openChannel(slotLockName(slot), (message) => {
    const handOff = parseHandOff(message);
    if (handOff?.kind === 'session') adopt(handOff.session);
    else if (handOff?.kind === 'signed-out') forget();
  });

  const isFresh = (token: HeldToken) => token.expiresAt - EXPIRY_MARGIN_MS > deps.now();

  const authRoute = (path: string, body?: unknown) =>
    deps.fetch(`${baseUrl}/auth/${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'content-type': 'application/json',
        [SLOT_HEADER]: slot,
        [CSRF_HEADER]: CSRF_HEADER_VALUE,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

  const begin = (session: SessionResponse): MeResponse => {
    adopt(session);
    channel.post({ kind: 'session', session });
    return session.user;
  };

  const startSession = async (response: Response): Promise<MeResponse> => {
    if (!response.ok) throw await ApiError.from(response);
    return begin(sessionResponseSchema.parse(await response.json()));
  };

  const rotate = async (): Promise<HeldToken | null> => {
    let response = await authRoute('refresh');
    if (response.status === 409) {
      const error = await ApiError.from(response);
      if (error.code !== 'REFRESH_RACE') throw error;
      await delay(REFRESH_RACE_RETRY_MS);
      response = await authRoute('refresh');
    }
    if (response.status === 401) {
      forget();
      return null;
    }
    await startSession(response);
    return held;
  };

  const refresh = (stale: string | null): Promise<HeldToken | null> => {
    refreshing ??= deps.locks
      .request(slotLockName(slot), () => {
        if (held && held.accessToken !== stale && isFresh(held)) return Promise.resolve(held);
        return rotate();
      })
      .finally(() => {
        refreshing = null;
      });
    return refreshing;
  };

  const currentToken = async (): Promise<HeldToken> => {
    const token = held && isFresh(held) ? held : await refresh(held?.accessToken ?? null);
    if (!token) throw ApiError.unauthenticated();
    return token;
  };

  const withToken = (path: string, token: HeldToken, init: RequestInit) => {
    const headers = new Headers(init.headers);
    headers.set('authorization', `Bearer ${token.accessToken}`);
    if (init.body !== undefined) headers.set('content-type', 'application/json');
    return deps.fetch(`${baseUrl}${path}`, { ...init, headers });
  };

  const authorized = async (path: string, init: RequestInit): Promise<Response> => {
    let token = await currentToken();
    let response = await withToken(path, token, init);
    if (response.status === 401) {
      const renewed = await refresh(token.accessToken);
      if (!renewed) throw ApiError.unauthenticated();
      token = renewed;
      response = await withToken(path, token, init);
    }
    if (!response.ok) throw await ApiError.from(response);
    return response;
  };

  return {
    slot,
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async restore() {
      if (state.status !== 'unknown') return;
      try {
        await refresh(null);
      } catch {
        if (held === null) publish({ status: 'signed-out' });
      }
    },
    async login(body) {
      return startSession(await authRoute('login', body));
    },
    async register(body) {
      return startSession(await authRoute('register', body));
    },
    async logout() {
      const response = await authRoute('logout');
      forget();
      channel.post({ kind: 'signed-out' });
      if (!response.ok) throw await ApiError.from(response);
    },
    async request(path, parser, init = {}) {
      const response = await authorized(path, init);
      return parser.parse(await response.json());
    },
    async accessToken(rejected) {
      const token = rejected === undefined ? await currentToken() : await refresh(rejected);
      if (!token) throw ApiError.unauthenticated();
      return token.accessToken;
    },
    async publicGet(path, parser) {
      const response = await deps.fetch(`${baseUrl}${path}`, { credentials: 'omit' });
      if (!response.ok) throw await ApiError.from(response);
      return parser.parse(await response.json());
    },
    async startDemo() {
      const response = await deps.fetch(`${baseUrl}/demo/sandboxes`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!response.ok) throw await ApiError.from(response);
      const { accessToken, expiresIn, user } = sandboxSessionResponseSchema.parse(
        await response.json(),
      );
      return begin({ accessToken, expiresIn, user });
    },
    async openDemoAdminSession() {
      await authorized('/demo/sandboxes/current/admin-session', {
        method: 'POST',
        credentials: 'include',
      });
    },
    close() {
      channel.close();
      listeners.clear();
    },
  };
}
