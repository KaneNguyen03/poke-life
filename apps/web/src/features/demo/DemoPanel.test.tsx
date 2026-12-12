import type { MeResponse } from '@poke-life/contracts';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/api-error.js';
import type { SessionState } from '../../shared/api/client.js';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import { DemoActions, demoErrorKey, DemoPanel, openAdminView } from './DemoPanel.js';

const clients = vi.hoisted(() => ({
  customer: { openDemoAdminSession: vi.fn<() => Promise<void>>() },
  admin: { openDemoAdminSession: vi.fn<() => Promise<void>>() },
}));

vi.mock('../../shared/api/browser.js', () => ({
  clientFor: (slot: 'customer' | 'admin') => clients[slot],
}));

const USER: MeResponse = {
  id: '00000000-0000-4000-8000-000000000003',
  email: 'guest-1@sandbox.invalid',
  name: 'Demo guest',
  phone: null,
  role: 'CUSTOMER',
  locale: 'en',
  sandboxId: null,
};

const renderPanel = (session: SessionState) =>
  renderToStaticMarkup(
    <I18nProvider initialLocale="en">
      <DemoPanel session={session} />
    </I18nProvider>,
  );

const buttons = (html: string) =>
  [...html.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]);

describe('DemoPanel', () => {
  it('offers "Open admin view" to a sandbox guest, whose sandboxId is a uuid', () => {
    const guest = { ...USER, sandboxId: '00000000-0000-4000-8000-000000000502' };
    expect(buttons(renderPanel({ status: 'signed-in', user: guest }))).toEqual(['Open admin view']);
  });

  it('offers neither button to a real account, whose sandboxId is null', () => {
    expect(renderPanel({ status: 'signed-in', user: USER })).toBe('');
  });

  it('offers "Try the demo" when signed out, and nothing clickable while the session is unknown', () => {
    expect(buttons(renderPanel({ status: 'signed-out' }))).toEqual(['Try the demo']);
    expect(renderPanel({ status: 'unknown' })).toBe('');
  });
});

describe('the demo panel’s main action', () => {
  it('fills "Try the demo" with brand and keeps "Open admin view" quiet once a demo runs', () => {
    const guest = { ...USER, sandboxId: '00000000-0000-4000-8000-000000000502' };
    const filled = (html: string) =>
      (/<button [^>]*class="([^"]*)"/.exec(html)?.[1] ?? '').split(' ').includes('bg-brand');
    expect([
      filled(renderPanel({ status: 'signed-out' })),
      filled(renderPanel({ status: 'signed-in', user: guest })),
    ]).toEqual([true, false]);
  });
});

describe('openAdminView', () => {
  const open = vi.fn<(url: string, target: string) => object | null>();

  beforeEach(() => {
    vi.stubGlobal('window', { open });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it('asks the customer slot for admin-session, then opens /admin in a new tab once it answers', async () => {
    const adminSession = Promise.withResolvers<undefined>();
    clients.customer.openDemoAdminSession.mockReturnValueOnce(adminSession.promise);
    open.mockReturnValueOnce({});

    const outcome = openAdminView();
    await Promise.resolve();
    expect(open).not.toHaveBeenCalled();
    adminSession.resolve(undefined);

    await expect(outcome).resolves.toEqual({ error: null, popupBlocked: false });
    expect(open.mock.calls).toEqual([['/admin', '_blank']]);
    expect(clients.customer.openDemoAdminSession).toHaveBeenCalledTimes(1);
    expect(clients.admin.openDemoAdminSession).not.toHaveBeenCalled();
  });

  it('opens no tab when admin-session fails', async () => {
    clients.customer.openDemoAdminSession.mockRejectedValueOnce(
      new ApiError(401, 'UNAUTHENTICATED'),
    );

    await expect(openAdminView()).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(open).not.toHaveBeenCalled();
  });

  it('reports a blocked popup when window.open returns null', async () => {
    clients.customer.openDemoAdminSession.mockResolvedValueOnce(undefined);
    open.mockReturnValueOnce(null);

    await expect(openAdminView()).resolves.toEqual({ error: null, popupBlocked: true });
  });
});

describe('DemoActions', () => {
  const renderActions = (outcome: {
    error: ReturnType<typeof demoErrorKey> | null;
    popupBlocked: boolean;
  }) =>
    renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <DemoActions offer="open-admin" busy={false} outcome={outcome} onAct={() => undefined} />
      </I18nProvider>,
    );

  it('links to /admin in a new tab when the popup was blocked', () => {
    const html = renderActions({ error: null, popupBlocked: true });
    expect(html).toContain('Your browser blocked the new tab.');
    expect(/<a [^>]*href="\/admin" target="_blank">Open the admin view here<\/a>/.test(html)).toBe(
      true,
    );
  });

  it.each([
    [new ApiError(503, 'DEMO_FULL'), 'The demo is full right now. Try again later.'],
    [
      new ApiError(429, 'RATE_LIMITED'),
      'Too many demos were started from your network this hour. Try again later.',
    ],
    [new ApiError(401, 'UNAUTHENTICATED'), 'Your demo has ended. Start a new one.'],
    [new ApiError(500, 'INTERNAL'), 'Something went wrong. Try again.'],
    [new TypeError('Failed to fetch'), 'Something went wrong. Try again.'],
  ])('shows %s as its own text', (failure, text) => {
    const html = renderActions({ error: demoErrorKey(failure), popupBlocked: false });
    expect(/role="alert"[^>]*>([^<]*)</.exec(html)?.[1]).toBe(text);
  });
});
