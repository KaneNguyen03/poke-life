import {
  CSRF_HEADER,
  meResponseSchema,
  productSchema,
  SLOT_HEADER,
  type MeResponse,
  type SessionResponse,
  type Slot,
} from '@poke-life/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createApiClient,
  REFRESH_RACE_RETRY_MS,
  resolveApiOrigin,
  type ApiClient,
  type Locks,
  type OpenChannel,
} from './client.js';

const NETWORK_DELAY_MS = 50;

const USERS: Record<Slot, MeResponse> = {
  customer: {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'customer@example.test',
    name: 'Test Customer',
    phone: null,
    role: 'CUSTOMER',
    locale: 'en',
    sandboxId: null,
  },
  admin: {
    id: '00000000-0000-4000-8000-000000000002',
    email: 'admin@example.test',
    name: 'Test Admin',
    phone: null,
    role: 'ADMIN',
    locale: 'en',
    sandboxId: '00000000-0000-4000-8000-000000000501',
  },
};

const GUEST: MeResponse = {
  id: '00000000-0000-4000-8000-000000000003',
  email: 'guest-1@sandbox.invalid',
  name: 'Demo guest',
  phone: null,
  role: 'CUSTOMER',
  locale: 'en',
  sandboxId: '00000000-0000-4000-8000-000000000502',
};

function fakeLocks(): Locks & { names: string[] } {
  const tails = new Map<string, Promise<unknown>>();
  const names: string[] = [];
  return {
    names,
    request<T>(name: string, task: () => Promise<T>): Promise<T> {
      names.push(name);
      const previous = tails.get(name) ?? Promise.resolve();
      const run = previous.then(task, task);
      tails.set(
        name,
        run.catch(() => undefined),
      );
      return run;
    },
  };
}

function fakeBroadcast(): { open: OpenChannel; received: Map<string, unknown[]> } {
  const subscribers = new Map<string, Set<(message: unknown) => void>>();
  const received = new Map<string, unknown[]>();
  const open: OpenChannel = (name, onMessage) => {
    const own = (message: unknown) => {
      received.set(name, [...(received.get(name) ?? []), message]);
      onMessage(message);
    };
    const group = subscribers.get(name) ?? new Set();
    group.add(own);
    subscribers.set(name, group);
    return {
      post: (message) => {
        const copy: unknown = structuredClone(message);
        for (const subscriber of group)
          if (subscriber !== own)
            queueMicrotask(() => {
              subscriber(copy);
            });
      },
      close: () => group.delete(own),
    };
  };
  return { open, received };
}

function problem(status: number, code: string): Response {
  return Response.json(
    {
      type: `urn:poke-life:problem:${code.toLowerCase().replaceAll('_', '-')}`,
      title: code,
      status,
      code,
      detail: code,
      traceId: 'trace-1',
    },
    { status },
  );
}

class RecordingStorage implements Storage {
  private readonly items = new Map<string, string>();
  get length(): number {
    return this.items.size;
  }
  clear(): void {
    this.items.clear();
  }
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.items.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.items.delete(key);
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
  values(): string[] {
    return [...this.items].map(([key, value]) => `${key}=${value}`);
  }
}

class FakeApi {
  readonly calls: {
    url: string;
    path: string;
    slot: string | null;
    credentials: RequestCredentials | undefined;
    csrf: string | null;
    bearer: string | null;
    at: number;
  }[] = [];
  readonly refreshAnswers: ('race' | 'session' | 'UNAUTHENTICATED' | 'SANDBOX_EXPIRED')[] = [];
  expiresIn = 900;
  sandboxExpired = false;
  private readonly valid = new Map<string, Slot>();
  private readonly issued: Record<Slot, number> = { customer: 0, admin: 0 };

  expire(token: string): void {
    this.valid.delete(token);
  }

  private issue(slot: Slot, user = USERS[slot]): SessionResponse {
    this.issued[slot] += 1;
    const accessToken = `access-${slot}-${this.issued[slot]}`;
    this.valid.set(accessToken, slot);
    return { accessToken, expiresIn: this.expiresIn, user };
  }

  readonly fetch = async (input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
    const href = input instanceof Request ? input.url : input.toString();
    const url = new URL(href, 'http://web.example.test');
    const headers = new Headers(init.headers);
    const slot = headers.get(SLOT_HEADER) as Slot | null;
    this.calls.push({
      url: href,
      path: url.pathname,
      slot,
      credentials: init.credentials,
      csrf: headers.get(CSRF_HEADER),
      bearer: headers.get('authorization'),
      at: Date.now(),
    });
    await new Promise((resolve) => setTimeout(resolve, NETWORK_DELAY_MS));
    const bearer = headers.get('authorization')?.replace('Bearer ', '') ?? '';
    const answer = url.pathname === '/api/v1/auth/refresh' ? this.refreshAnswers.shift() : null;
    if (answer === 'race') return problem(409, 'REFRESH_RACE');
    if (answer === 'UNAUTHENTICATED' || answer === 'SANDBOX_EXPIRED') return problem(401, answer);
    if (url.pathname === '/api/v1/products') return Response.json([]);
    if (url.pathname === '/api/v1/demo/sandboxes')
      return Response.json({
        ...this.issue('customer', GUEST),
        sandbox: { id: GUEST.sandboxId, expiresAt: '2026-12-03T00:00:00.000Z' },
      });
    if (url.pathname === '/api/v1/demo/sandboxes/current/admin-session') {
      if (!this.valid.has(bearer)) return problem(401, 'UNAUTHENTICATED');
      if (this.sandboxExpired) return problem(401, 'SANDBOX_EXPIRED');
      return new Response(null, { status: 204 });
    }
    if (url.pathname === '/api/v1/auth/logout') return new Response(null, { status: 204 });
    if (url.pathname === '/api/v1/auth/login' || url.pathname === '/api/v1/auth/refresh')
      return Response.json(this.issue(slot ?? 'customer'));
    if (url.pathname === '/api/v1/me') {
      const owner = this.valid.get(bearer);
      if (owner) return Response.json(USERS[owner]);
      return problem(401, 'UNAUTHENTICATED');
    }
    return new Response(null, { status: 404 });
  };

  refreshes(slot: Slot): number {
    return this.calls.filter((call) => call.path === '/api/v1/auth/refresh' && call.slot === slot)
      .length;
  }
}

describe('API client', () => {
  let api: FakeApi;
  let locks: ReturnType<typeof fakeLocks>;
  let broadcast: ReturnType<typeof fakeBroadcast>;
  const opened: ApiClient[] = [];

  const openTab = (slot: Slot, origin = '') => {
    const client = createApiClient({
      slot,
      origin,
      fetch: api.fetch,
      locks,
      openChannel: broadcast.open,
      now: () => Date.now(),
    });
    opened.push(client);
    return client;
  };

  const settle = async <T>(promise: Promise<T>): Promise<T> => {
    await vi.advanceTimersByTimeAsync(10 * NETWORK_DELAY_MS);
    return promise;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    api = new FakeApi();
    locks = fakeLocks();
    broadcast = fakeBroadcast();
  });

  afterEach(() => {
    for (const client of opened.splice(0)) client.close();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  const signIn = (client: ApiClient) =>
    settle(client.login({ email: USERS[client.slot].email, password: 'fake-password-1' }));

  const recordBrowserStorage = () => {
    const local = new RecordingStorage();
    const session = new RecordingStorage();
    const cookieWrites: string[] = [];
    vi.stubGlobal('localStorage', local);
    vi.stubGlobal('sessionStorage', session);
    vi.stubGlobal('document', {
      get cookie() {
        return cookieWrites.join('; ');
      },
      set cookie(value: string) {
        cookieWrites.push(value);
      },
    });
    return () => [...local.values(), ...session.values(), ...cookieWrites];
  };

  it('keeps every access token out of localStorage, sessionStorage and document.cookie', async () => {
    const stored = recordBrowserStorage();
    const customer = openTab('customer');
    const admin = openTab('admin');
    await signIn(customer);
    await signIn(admin);
    api.expire('access-customer-1');
    await settle(customer.request('/me', meResponseSchema));
    const reloaded = openTab('admin');
    await settle(reloaded.restore());

    expect(reloaded.getState()).toEqual({ status: 'signed-in', user: USERS.admin });
    expect(stored().filter((value) => value.includes('access-'))).toEqual([]);
  });

  it('keeps the demo access tokens out of localStorage, sessionStorage and document.cookie', async () => {
    const stored = recordBrowserStorage();
    const customer = openTab('customer');
    const otherTab = openTab('customer');
    await settle(customer.startDemo());
    await settle(customer.openDemoAdminSession());
    api.expire('access-customer-1');
    await settle(otherTab.openDemoAdminSession());

    expect(api.refreshes('customer')).toBe(1);
    expect(stored()).toEqual([]);
  });

  it('names the refresh lock after the slot, so the two slots never wait on each other', async () => {
    const customer = openTab('customer');
    const admin = openTab('admin');
    await settle(customer.restore());
    await settle(admin.restore());

    expect(locks.names).toEqual(['poke-refresh:customer', 'poke-refresh:admin']);
  });

  it('waits and retries once, with the rotated cookie, after 409 REFRESH_RACE', async () => {
    const customer = openTab('customer');
    api.refreshAnswers.push('race');
    await settle(customer.restore());

    const refreshes = api.calls.filter((call) => call.path === '/api/v1/auth/refresh');
    expect(refreshes).toHaveLength(2);
    const [first, second] = refreshes;
    expect((second?.at ?? 0) - (first?.at ?? 0)).toBeGreaterThanOrEqual(
      NETWORK_DELAY_MS + REFRESH_RACE_RETRY_MS,
    );
    expect(customer.getState()).toEqual({ status: 'signed-in', user: USERS.customer });
  });

  it('sends X-Requested-With: poke-web on every auth route', async () => {
    const customer = openTab('customer');
    await settle(customer.restore());
    await signIn(customer);
    await settle(customer.logout());

    const authCalls = api.calls.filter((call) => call.path.startsWith('/api/v1/auth/'));
    expect(authCalls.map((call) => [call.path, call.csrf])).toEqual([
      ['/api/v1/auth/refresh', 'poke-web'],
      ['/api/v1/auth/login', 'poke-web'],
      ['/api/v1/auth/logout', 'poke-web'],
    ]);
  });

  it('refreshes before a request once expiresIn has run out, without waiting for a 401', async () => {
    api.expiresIn = 60;
    const customer = openTab('customer');
    await signIn(customer);
    await vi.advanceTimersByTimeAsync(30_000);
    await settle(customer.request('/me', meResponseSchema));
    expect(api.refreshes('customer')).toBe(0);

    await vi.advanceTimersByTimeAsync(31_000);
    await settle(customer.request('/me', meResponseSchema));

    const sinceLogin = api.calls.slice(1).map((call) => [call.path, call.bearer]);
    expect(sinceLogin).toEqual([
      ['/api/v1/me', 'Bearer access-customer-1'],
      ['/api/v1/auth/refresh', null],
      ['/api/v1/me', 'Bearer access-customer-2'],
    ]);
  });

  it('two tabs of one slot that both get a 401 make one refresh call', async () => {
    const first = openTab('customer');
    const second = openTab('customer');
    await settle(first.login({ email: USERS.customer.email, password: 'fake-password-1' }));
    expect(second.getState()).toEqual({ status: 'signed-in', user: USERS.customer });

    api.expire('access-customer-1');
    const both = Promise.all([
      first.request('/me', meResponseSchema),
      second.request('/me', meResponseSchema),
    ]);
    const [firstMe, secondMe] = await settle(both);

    expect(api.refreshes('customer')).toBe(1);
    expect(firstMe).toEqual(USERS.customer);
    expect(secondMe).toEqual(USERS.customer);
    expect(api.calls.filter((call) => call.path === '/api/v1/me')).toHaveLength(4);
  });

  it('never delivers an admin-slot hand-off to a customer tab', async () => {
    const customer = openTab('customer');
    const admin = openTab('admin');
    const otherAdmin = openTab('admin');
    await settle(customer.login({ email: USERS.customer.email, password: 'fake-password-1' }));
    await settle(admin.login({ email: USERS.admin.email, password: 'fake-password-1' }));
    api.expire('access-admin-1');
    await settle(admin.request('/me', meResponseSchema));
    await settle(admin.logout().catch(() => undefined));

    expect(otherAdmin.getState()).toEqual({ status: 'signed-out' });
    expect(customer.getState()).toEqual({ status: 'signed-in', user: USERS.customer });
    const customerMessages = broadcast.received.get('poke-refresh:customer') ?? [];
    expect(JSON.stringify(customerMessages)).not.toContain('access-admin');
    expect(broadcast.received.get('poke-refresh:admin')).toHaveLength(3);

    const me = await settle(customer.request('/me', meResponseSchema));
    expect(me).toEqual(USERS.customer);
    expect(api.refreshes('customer')).toBe(0);
  });

  it('calls the configured API origin, or the same origin by default, with credentials on auth routes', async () => {
    const crossOrigin = openTab('admin', resolveApiOrigin('https://api.example.test/'));
    const sameOrigin = openTab('customer', resolveApiOrigin(undefined));

    await settle(crossOrigin.login({ email: USERS.admin.email, password: 'fake-password-1' }));
    await settle(sameOrigin.login({ email: USERS.customer.email, password: 'fake-password-1' }));
    api.expire('access-admin-1');
    await settle(crossOrigin.request('/me', meResponseSchema));

    expect(api.calls.map(({ url, slot, credentials }) => [url, slot, credentials])).toEqual([
      ['https://api.example.test/api/v1/auth/login', 'admin', 'include'],
      ['/api/v1/auth/login', 'customer', 'include'],
      ['https://api.example.test/api/v1/me', null, undefined],
      ['https://api.example.test/api/v1/auth/refresh', 'admin', 'include'],
      ['https://api.example.test/api/v1/me', null, undefined],
    ]);
  });

  it('starts a demo with credentials: include, then asks for the admin-slot cookie with credentials: include and resolves its 204', async () => {
    const customer = openTab('customer');
    expect(await settle(customer.startDemo())).toEqual(GUEST);
    await expect(settle(customer.openDemoAdminSession())).resolves.toBeUndefined();

    expect(api.calls.map(({ path, credentials, bearer }) => [path, credentials, bearer])).toEqual([
      ['/api/v1/demo/sandboxes', 'include', null],
      ['/api/v1/demo/sandboxes/current/admin-session', 'include', 'Bearer access-customer-1'],
    ]);
    expect(customer.getState()).toEqual({ status: 'signed-in', user: GUEST });
  });

  it('signs the customer out when admin-session answers 401 SANDBOX_EXPIRED and the refresh is refused', async () => {
    const customer = openTab('customer');
    await settle(customer.startDemo());
    api.sandboxExpired = true;
    api.refreshAnswers.push('SANDBOX_EXPIRED');

    const failure = await settle(customer.openDemoAdminSession().catch((error: unknown) => error));

    expect(failure).toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
    expect(api.calls.slice(1).map(({ path, slot }) => [path, slot])).toEqual([
      ['/api/v1/demo/sandboxes/current/admin-session', null],
      ['/api/v1/auth/refresh', 'customer'],
    ]);
    expect(customer.getState()).toEqual({ status: 'signed-out' });
  });

  it('hands the demo session to a second customer tab and never to an admin tab', async () => {
    const first = openTab('customer');
    const second = openTab('customer');
    const admin = openTab('admin');
    await settle(first.startDemo());

    expect(second.getState()).toEqual({ status: 'signed-in', user: GUEST });
    expect(admin.getState()).toEqual({ status: 'unknown' });
    expect(broadcast.received.get('poke-refresh:admin')).toBeUndefined();
    await settle(second.openDemoAdminSession());
    expect(api.refreshes('customer')).toBe(0);
  });

  it('calls a public route with no Authorization, no cookies and no refresh while signed out', async () => {
    const customer = openTab('customer');
    api.refreshAnswers.push('UNAUTHENTICATED');
    await settle(customer.restore());
    expect(customer.getState()).toEqual({ status: 'signed-out' });

    expect(await settle(customer.publicGet('/products', productSchema.array()))).toEqual([]);

    expect(api.calls.map(({ path, bearer, credentials }) => [path, bearer, credentials])).toEqual([
      ['/api/v1/auth/refresh', null, 'include'],
      ['/api/v1/products', null, 'omit'],
    ]);
  });

  it('gives the socket the held access token, and after the server refused it one newer token through one refresh shared by both tabs', async () => {
    const first = openTab('customer');
    const second = openTab('customer');
    await signIn(first);
    expect(await settle(first.accessToken())).toBe('access-customer-1');
    expect(api.refreshes('customer')).toBe(0);

    const both = Promise.all([
      first.accessToken('access-customer-1'),
      second.accessToken('access-customer-1'),
    ]);
    expect(await settle(both)).toEqual(['access-customer-2', 'access-customer-2']);
    expect(api.refreshes('customer')).toBe(1);
  });

  it('refuses a socket token once the refresh says the slot is signed out', async () => {
    const customer = openTab('customer');
    await signIn(customer);
    api.refreshAnswers.push('UNAUTHENTICATED');
    const refused = customer.accessToken('access-customer-1').catch((error: unknown) => error);
    expect(await settle(refused)).toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(customer.getState()).toEqual({ status: 'signed-out' });
  });
});
