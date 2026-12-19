import type { MeResponse, Slot } from '@poke-life/contracts';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiClient, SessionState } from '../../../shared/api/client.js';
import { I18nProvider } from '../../../shared/i18n/i18n.js';
import { AdminLayout } from './AdminLayout.js';

const sessions = vi.hoisted(() => new Map<string, unknown>());

vi.mock('../../../shared/api/browser.js', () => ({
  clientFor: (slot: string) => ({ slot, getState: () => sessions.get(slot) }),
}));

vi.mock('../../auth/session.js', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useSession: (client: ApiClient) => client.getState(),
}));

vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  Navigate: ({ to, replace }: { to: string; replace?: boolean }) =>
    `navigate:${to}:${replace === true ? 'replace' : 'push'}`,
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

function renderAdmin(slotSessions: Record<Slot, SessionState>) {
  for (const [slot, session] of Object.entries(slotSessions)) sessions.set(slot, session);
  return renderToStaticMarkup(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="admin" element={<AdminLayout />}>
            <Route index element={<p>admin page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  );
}

describe('AdminLayout', () => {
  beforeEach(() => {
    sessions.clear();
  });

  it("shows the admin-slot ADMIN's name and email around the admin page, whoever the customer slot holds", () => {
    const html = renderAdmin({ customer: signedIn(GUEST), admin: signedIn(ADMIN) });
    expect(html).toContain('Demo admin');
    expect(html).toContain('admin-1@sandbox.invalid');
    expect(html).toContain('<p>admin page</p>');
    expect(html).not.toContain('navigate:');
  });

  it('links its navigation to the admin home, the orders board, the catalog, the statistics dashboard and the support inbox, marking the page shown', () => {
    const html = renderAdmin({ customer: SIGNED_OUT, admin: signedIn(ADMIN) });
    const nav = /<nav aria-label="Admin"[^>]*>(.*?)<\/nav>/s.exec(html)?.[1] ?? '';
    expect(
      [...nav.matchAll(/<a ([^>]*)>([^<]*)<\/a>/g)].map(
        ([, attributes = '', label = '']) =>
          `${label} ${/href="([^"]*)"/.exec(attributes)?.[1] ?? 'no href'}${attributes.includes('aria-current="page"') ? ' current' : ''}`,
      ),
    ).toEqual([
      'Home /admin current',
      'Orders board /admin/orders',
      'Catalog /admin/catalog',
      'Statistics /admin/stats',
      'Support inbox /admin/chat',
    ]);
  });

  it("lets the admin's email break on a narrow phone, so the page never scrolls sideways", () => {
    const html = renderAdmin({ customer: SIGNED_OUT, admin: signedIn(ADMIN) });
    const line = /data-testid="admin-user" class="([^"]*)"/.exec(html)?.[1]?.split(' ');
    expect(line).toEqual(expect.arrayContaining(['min-w-0', 'wrap-break-word']));
  });

  it('replaces the page with /admin/login once the admin slot signs out', () => {
    expect(renderAdmin({ customer: signedIn(GUEST), admin: signedIn(ADMIN) })).toContain(
      'Demo admin',
    );
    expect(renderAdmin({ customer: signedIn(GUEST), admin: SIGNED_OUT })).toBe(
      'navigate:/admin/login:replace',
    );
  });

  it('replaces the page with /admin/login when the admin-slot user is not an ADMIN', () => {
    expect(renderAdmin({ customer: SIGNED_OUT, admin: signedIn(GUEST) })).toBe(
      'navigate:/admin/login:replace',
    );
  });
});
