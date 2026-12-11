import { mkdirSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';
import { MISO_SOUP, PLAN_BOWL } from '../features/bowl-builder/test-catalog.js';
import type * as CartStore from '../features/cart/cart-store.js';
import { useCart } from '../features/cart/cart-store.js';
import type { SessionState } from '../shared/api/client.js';
import { I18nProvider } from '../shared/i18n/i18n.js';
import { Header } from './Header.js';

vi.mock('../features/cart/cart-store.js', async (importOriginal) => {
  const real = await importOriginal<typeof CartStore>();
  const readNow = <T,>(select: (state: ReturnType<typeof real.useCart.getState>) => T) =>
    select(real.useCart.getState());
  return { ...real, useCart: Object.assign(readNow, real.useCart) };
});

const customer = vi.hoisted((): { session: SessionState } => ({
  session: { status: 'signed-out' },
}));

vi.mock('../shared/api/browser.js', () => ({
  clientFor: (slot: string) => ({ slot, getState: () => customer.session }),
}));

vi.mock('../features/auth/session.js', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useSession: (client: { getState: () => unknown }) => client.getState(),
}));

it('writes header markup for the width measurement', () => {
  useCart.setState({
    lines: [
      { kind: 'CUSTOM_BOWL', selection: PLAN_BOWL, quantity: 1 },
      { kind: 'PRODUCT', productId: MISO_SOUP.id, quantity: 2 },
    ],
  });
  const out = '<scratch>/measure';
  mkdirSync(out, { recursive: true });
  for (const locale of ['en', 'vi'] as const) {
    for (const signedIn of [false, true]) {
      customer.session = signedIn
        ? {
            status: 'signed-in',
            user: {
              id: '00000000-0000-4000-8000-000000000003',
              email: 'guest-0123456789abcdef@sandbox.invalid',
              name: 'Demo guest',
              phone: null,
              role: 'CUSTOMER',
              locale,
              sandboxId: '00000000-0000-4000-8000-000000000502',
            },
          }
        : { status: 'signed-out' };
      const html = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <MemoryRouter initialEntries={['/']}>
            <Header />
          </MemoryRouter>
        </I18nProvider>,
      );
      writeFileSync(`${out}/${locale}-${signedIn ? 'in' : 'out'}.html`, html);
    }
  }
  expect(true).toBe(true);
});
