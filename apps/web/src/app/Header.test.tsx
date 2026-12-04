import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MISO_SOUP, PLAN_BOWL } from '../features/bowl-builder/test-catalog.js';
import type * as CartStore from '../features/cart/cart-store.js';
import { useCart } from '../features/cart/cart-store.js';
import { I18nProvider } from '../shared/i18n/i18n.js';
import { Header } from './Header.js';

vi.mock('../features/cart/cart-store.js', async (importOriginal) => {
  const real = await importOriginal<typeof CartStore>();
  const readNow = <T,>(select: (state: ReturnType<typeof real.useCart.getState>) => T) =>
    select(real.useCart.getState());
  return { ...real, useCart: Object.assign(readNow, real.useCart) };
});

vi.mock('../shared/api/browser.js', () => ({
  clientFor: (slot: string) => ({ slot, getState: () => ({ status: 'signed-out' }) }),
}));

vi.mock('../features/auth/session.js', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useSession: (client: { getState: () => unknown }) => client.getState(),
}));

const renderHeader = (path: string) =>
  renderToStaticMarkup(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={[path]}>
        <Header />
      </MemoryRouter>
    </I18nProvider>,
  );

describe('the header', () => {
  beforeEach(() => {
    useCart.setState({
      lines: [
        { kind: 'CUSTOM_BOWL', selection: PLAN_BOWL, quantity: 1 },
        { kind: 'PRODUCT', productId: MISO_SOUP.id, quantity: 2 },
      ],
    });
  });

  it('counts the sum of quantities in Cart (n) for a customer', () => {
    const html = renderHeader('/');
    expect(/data-testid="cart-count">([^<]*)</.exec(html)?.[1]).toBe('3');
    expect(html).toContain('href="/build"');
    expect(html).toContain('href="/cart"');
  });

  it('shows no Build a bowl or Cart link to an admin client', () => {
    const html = renderHeader('/admin');
    expect([html.includes('cart-count'), html.includes('href="/build"')]).toEqual([false, false]);
  });
});
