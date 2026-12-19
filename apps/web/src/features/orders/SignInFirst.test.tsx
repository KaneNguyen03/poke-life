import type { ReactNode } from 'react';
import type { SessionState } from '../../shared/api/client.js';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { clientFor } from '../../shared/api/browser.js';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import type * as Session from '../auth/session.js';
import { headingsOfLevelOne } from '../checkout/test-orders.js';
import { OrderPage } from './OrderPage.js';
import { OrdersPage } from './OrdersPage.js';

const visitor = vi.hoisted((): { session: SessionState } => ({
  session: { status: 'signed-out' },
}));

vi.mock('../auth/session.js', async (importOriginal) => ({
  ...(await importOriginal<typeof Session>()),
  useSession: () => visitor.session,
}));

const render = (page: ReactNode) =>
  renderToStaticMarkup(
    <I18nProvider initialLocale="en">
      <MemoryRouter>{page}</MemoryRouter>
    </I18nProvider>,
  );

describe('the orders pages signed out', () => {
  afterAll(() => {
    clientFor('customer').close();
  });

  it('have one h1 each, "Your orders", with the sign-in form beside the demo under it as an h2', () => {
    expect(
      [render(<OrdersPage />), render(<OrderPage />)].map((html) => ({
        h1: headingsOfLevelOne(html),
        signIn: /<h2[^>]*>Sign in<\/h2>/.test(html),
      })),
    ).toEqual([
      { h1: ['Your orders'], signIn: true },
      { h1: ['Your orders'], signIn: true },
    ]);
  });

  it('give /orders/:id one h1 during the session check', () => {
    visitor.session = { status: 'unknown' };
    expect(headingsOfLevelOne(render(<OrderPage />))).toEqual(['Your order']);
    visitor.session = { status: 'signed-out' };
  });
});
