import {
  meResponseSchema,
  SLOT_HEADER,
  type MeResponse,
  type SessionResponse,
  type Slot,
} from '@poke-life/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createApiClient,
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
  },
  admin: {
    id: '00000000-0000-4000-8000-000000000002',
    email: 'admin@example.test',
    name: 'Test Admin',
    phone: null,
    role: 'ADMIN',
    locale: 'en',
  },
};

function fakeLocks(): Locks {
  const tails = new Map<string, Promise<unknown>>();
  return {
    request<T>(name: string, task: () => Promise<T>): Promise<T> {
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

class FakeApi {
  readonly calls: {
    url: string;
    path: string;
    slot: string | null;
    credentials: RequestCredentials | undefined;
  }[] = [];
  private readonly valid = new Map<string, Slot>();
  private readonly issued: Record<Slot, number> = { customer: 0, admin: 0 };

  expire(token: string): void {
    this.valid.delete(token);
  }

  private issue(slot: Slot): SessionResponse {
    this.issued[slot] += 1;
    const accessToken = `access-${slot}-${this.issued[slot]}`;
    this.valid.set(accessToken, slot);
    return { accessToken, expiresIn: 900, user: USERS[slot] };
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
    });
    await new Promise((resolve) => setTimeout(resolve, NETWORK_DELAY_MS));
    if (url.pathname === '/api/v1/auth/login' || url.pathname === '/api/v1/auth/refresh')
      return Response.json(this.issue(slot ?? 'customer'));
    if (url.pathname === '/api/v1/me') {
      const token = headers.get('authorization')?.replace('Bearer ', '') ?? '';
      const owner = this.valid.get(token);
      if (owner) return Response.json(USERS[owner]);
      return Response.json(
        {
          type: 'urn:poke-life:problem:unauthenticated',
          title: 'Authentication required',
          status: 401,
          code: 'UNAUTHENTICATED',
          detail: 'Expired.',
          traceId: 'trace-1',
        },
        { status: 401 },
      );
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
  let locks: Locks;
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
    vi.useRealTimers();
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
});
