import type { MeResponse, Slot } from '@poke-life/contracts';
import { createMemoryRouter, matchRoutes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ApiClient, SessionState } from '../shared/api/client.js';
import { routes } from './routes.js';

type FakeClient = Pick<ApiClient, 'slot' | 'getState' | 'subscribe' | 'restore'>;

const slots = vi.hoisted(() => ({ clients: new Map<Slot, FakeClient>() }));

vi.mock('../shared/api/browser.js', () => ({
  clientFor: (slot: Slot) => slots.clients.get(slot),
}));

const GUEST: MeResponse = {
  id: '00000000-0000-4000-8000-000000000003',
  email: 'guest-1@sandbox.invalid',
  name: 'Demo guest',
  phone: null,
  role: 'CUSTOMER',
  locale: 'en',
  sandboxId: '00000000-0000-4000-8000-000000000502',
};
const ADMIN: MeResponse = {
  ...GUEST,
  id: '00000000-0000-4000-8000-000000000004',
  email: 'admin-1@sandbox.invalid',
  name: 'Demo admin',
  role: 'ADMIN',
};

const signedIn = (user: MeResponse): SessionState => ({ status: 'signed-in', user });
const SIGNED_OUT: SessionState = { status: 'signed-out' };

function fakeClient(slot: Slot, restored: SessionState): FakeClient {
  let state: SessionState = { status: 'unknown' };
  return {
    slot,
    getState: () => state,
    subscribe: () => () => undefined,
    restore: () =>
      new Promise((resolve) => {
        setTimeout(() => {
          state = restored;
          resolve();
        }, 0);
      }),
  };
}

const SETTLE_LIMIT_MS = 2_000;
const opened: ReturnType<typeof createMemoryRouter>[] = [];

async function visit(path: string, sessions: Record<Slot, SessionState>) {
  for (const slot of ['customer', 'admin'] as const)
    slots.clients.set(slot, fakeClient(slot, sessions[slot]));
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  opened.push(router);
  const deadline = Date.now() + SETTLE_LIMIT_MS;
  while (Date.now() < deadline) {
    const { initialized, navigation, location, historyAction, errors } = router.state;
    if (initialized && navigation.state === 'idle')
      return [location.pathname, historyAction, errors];
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  return ['unsettled', router.state.location.pathname];
}

describe('the admin route guard', () => {
  afterEach(() => {
    for (const router of opened.splice(0)) router.dispose();
  });

  it('sends a customer visiting /admin without an admin-slot session to /admin/login', async () => {
    const ended = await visit('/admin', { customer: signedIn(GUEST), admin: SIGNED_OUT });
    expect(ended).toEqual(['/admin/login', 'REPLACE', null]);
  });

  it('keeps an admin-slot ADMIN on /admin while the customer slot is signed out', async () => {
    const ended = await visit('/admin', { customer: SIGNED_OUT, admin: signedIn(ADMIN) });
    expect(ended).toEqual(['/admin', 'POP', null]);
  });

  it('sends an admin-slot user whose role is not ADMIN to /admin/login', async () => {
    const ended = await visit('/admin', { customer: SIGNED_OUT, admin: signedIn(GUEST) });
    expect(ended).toEqual(['/admin/login', 'REPLACE', null]);
  });

  it('guards an unknown /admin path too', async () => {
    const signedOut = await visit('/admin/no-such-page', {
      customer: SIGNED_OUT,
      admin: SIGNED_OUT,
    });
    const admin = await visit('/admin/no-such-page', {
      customer: SIGNED_OUT,
      admin: signedIn(ADMIN),
    });
    expect([signedOut, admin]).toEqual([
      ['/admin/login', 'REPLACE', null],
      ['/admin/no-such-page', 'POP', null],
    ]);
  });

  it('loads /admin/login while both slots are signed out, without a redirect loop', async () => {
    const ended = await visit('/admin/login', { customer: SIGNED_OUT, admin: SIGNED_OUT });
    expect(ended).toEqual(['/admin/login', 'POP', null]);
  });
});

describe('the admin catalog route', () => {
  it('serves /admin/catalog from the catalog page, loaded with the admin chunk', async () => {
    const route = matchRoutes(routes, '/admin/catalog')?.at(-1)?.route;
    const loaded = typeof route?.lazy === 'function' ? await route.lazy() : undefined;
    const { CatalogPage } = await import('../features/admin/catalog/CatalogPage.js');
    expect([route?.path, loaded?.Component]).toEqual(['catalog', CatalogPage]);
  });
});

describe('the admin support inbox route', () => {
  it('serves /admin/chat from the inbox, loaded with the admin chunk', async () => {
    const route = matchRoutes(routes, '/admin/chat')?.at(-1)?.route;
    const loaded = typeof route?.lazy === 'function' ? await route.lazy() : undefined;
    const { ChatInbox } = await import('../features/admin/chat/ChatInbox.js');
    expect([route?.path, loaded?.Component]).toEqual(['chat', ChatInbox]);
  });
});

describe('the order routes', () => {
  it('resolves /orders and /orders/:orderId to their pages, eagerly', () => {
    const id = '00000000-0000-4000-8000-000000000901';
    const resolved = ['/orders', `/orders/${id}`].map((path) => {
      const match = matchRoutes(routes, path)?.at(-1);
      return [match?.route.path, match?.params.orderId, match?.route.lazy === undefined];
    });
    expect(resolved).toEqual([
      ['orders', undefined, true],
      ['orders/:orderId', id, true],
    ]);
  });
});

describe('the checkout routes', () => {
  it('resolves /checkout, /pay/:orderId and /order-placed/:orderId to their pages, eagerly', () => {
    const id = '00000000-0000-4000-8000-000000000901';
    const resolved = ['/checkout', `/pay/${id}`, `/order-placed/${id}`].map((path) => {
      const match = matchRoutes(routes, path)?.at(-1);
      return [match?.route.path, match?.params.orderId, match?.route.lazy === undefined];
    });
    expect(resolved).toEqual([
      ['checkout', undefined, true],
      ['pay/:orderId', id, true],
      ['order-placed/:orderId', id, true],
    ]);
  });
});
