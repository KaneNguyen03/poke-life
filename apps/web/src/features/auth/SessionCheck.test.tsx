import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { afterAll, describe, expect, it, vi } from 'vitest';
import type { SessionState } from '../../shared/api/client.js';
import { clientFor } from '../../shared/api/browser.js';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import type * as Session from './session.js';
import { SessionCheck } from './SessionCheck.js';

const visitor = vi.hoisted((): { session: SessionState } => ({
  session: { status: 'signed-out' },
}));

vi.mock('./session.js', async (importOriginal) => ({
  ...(await importOriginal<typeof Session>()),
  useSession: () => visitor.session,
}));

const render = (page: ReactNode) =>
  renderToStaticMarkup(
    <I18nProvider initialLocale="en">
      <MemoryRouter>{page}</MemoryRouter>
    </I18nProvider>,
  );

describe('the session line', () => {
  afterAll(() => {
    clientFor('customer').close();
  });

  it('sets its own small text size, signed out and signed in, so no parent has to', () => {
    const signedOut = render(<SessionCheck />);
    visitor.session = {
      status: 'signed-in',
      user: {
        id: '00000000-0000-4000-8000-000000000003',
        email: 'guest-1@sandbox.invalid',
        name: 'Demo guest',
        phone: null,
        role: 'CUSTOMER',
        locale: 'en',
        sandboxId: '00000000-0000-4000-8000-000000000502',
      },
    };
    const signedIn = render(<SessionCheck />);
    visitor.session = { status: 'signed-out' };
    const rootClasses = (html: string) => /^<\w+ class="([^"]*)"/.exec(html)?.[1]?.split(' ') ?? [];
    expect(
      [rootClasses(signedOut), rootClasses(signedIn)].map((classes) => classes.includes('text-sm')),
    ).toEqual([true, true]);
  });
});
