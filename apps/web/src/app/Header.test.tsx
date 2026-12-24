import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MISO_SOUP, PLAN_BOWL } from '../features/bowl-builder/test-catalog.js';
import type * as CartStore from '../features/cart/cart-store.js';
import { useCart } from '../features/cart/cart-store.js';
import type { SessionState } from '../shared/api/client.js';
import { I18nProvider } from '../shared/i18n/i18n.js';
import { BowlMark, LetterMark } from '../shared/ui/Icon.js';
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

  it('shows Orders only to a signed-in customer', () => {
    const signedOut = renderHeader('/');
    customer.session = {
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
    const signedIn = renderHeader('/');
    customer.session = { status: 'signed-out' };
    expect(
      [signedOut, signedIn].map((html) => /href="\/orders"[^>]*>([^<]*)</.exec(html)?.[1]),
    ).toEqual([undefined, 'Orders']);
  });

  it('shows the signed-in name alone, keeps "Signed in as" for screen readers, and shows no email', () => {
    customer.session = {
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
    const html = renderHeader('/');
    customer.session = { status: 'signed-out' };
    const user = /data-testid="current-user">(.*?)<\/span><button/.exec(html)?.[1] ?? '';

    expect({
      spoken: /class="sr-only">([^<]*)</.exec(user)?.[1],
      shown: /aria-hidden="true">([^<]*)</.exec(user)?.[1],
      email: html.includes('guest-1@sandbox.invalid'),
    }).toEqual({ spoken: 'Signed in as Demo guest', shown: 'Demo guest', email: false });
  });

  it('cuts the signed-in name with an ellipsis at the caps measured for one row: 5.75rem from 1200 px, 8.25rem from 77.5rem', () => {
    customer.session = {
      status: 'signed-in',
      user: {
        id: '00000000-0000-4000-8000-000000000003',
        email: 'guest-1@sandbox.invalid',
        name: 'Nguyễn Thị Minh Khai',
        phone: null,
        role: 'CUSTOMER',
        locale: 'vi',
        sandboxId: '00000000-0000-4000-8000-000000000502',
      },
    };
    const html = renderHeader('/');
    customer.session = { status: 'signed-out' };
    const classes = (
      /<span class="([^"]*)" data-testid="current-user"/.exec(html)?.[1] ?? ''
    ).split(' ');
    expect(
      ['min-w-0', 'truncate', 'xl:max-w-[5.75rem]', 'min-[77.5rem]:max-w-[8.25rem]'].filter(
        (name) => classes.includes(name),
      ),
    ).toEqual(['min-w-0', 'truncate', 'xl:max-w-[5.75rem]', 'min-[77.5rem]:max-w-[8.25rem]']);
  });

  it('holds the Sign in pill’s place, unseen, while the session is checked', () => {
    customer.session = { status: 'unknown' };
    const html = renderHeader('/');
    customer.session = { status: 'signed-out' };
    expect({
      spoken: /class="sr-only">([^<]*)</.exec(html)?.[1],
      held: /<span aria-hidden="true" class="([^"]*)">Sign in<\/span>/
        .exec(html)?.[1]
        ?.split(' ')
        .includes('invisible'),
    }).toEqual({ spoken: 'Checking your session…', held: true });
  });

  it('shows no Build a bowl or Cart link to an admin client', () => {
    const html = renderHeader('/admin');
    expect([html.includes('cart-count'), html.includes('href="/build"')]).toEqual([false, false]);
  });

  it('keeps the wordmark link text only, and the cart count as the cart link’s one element', () => {
    const html = renderHeader('/');
    const contentOf = (href: string) =>
      new RegExp(`<a [^>]*href="${href}"[^>]*>(.*?)</a>`).exec(html)?.[1];
    expect([
      contentOf('/'),
      contentOf('/cart')?.replace(/<span [^>]*data-testid="cart-count">/, '<count>'),
    ]).toEqual(['Poke Life', 'Cart<count>3</span>']);
  });

  it('draws the letter mark, not the bowl mark, right before the Poke Life link (design §7.4.11)', () => {
    const html = renderHeader('/');
    const letter = renderToStaticMarkup(<LetterMark className="size-8 lg:size-9" />);
    const bowl = renderToStaticMarkup(<BowlMark className="size-8 lg:size-9" />);
    const afterLetter = html.split(letter)[1] ?? '';
    expect({
      bowl: html.includes(bowl),
      next: /^<a [^>]*href="\/"[^>]*>(.*?)<\/a>/.exec(afterLetter)?.[1],
    }).toEqual({ bowl: false, next: 'Poke Life' });
  });

  it('keeps aria-live and aria-atomic on the cart link, and lang and aria-pressed on each language button', () => {
    const html = renderHeader('/');
    const cartTag = /<a [^>]*href="\/cart"[^>]*>/.exec(html)?.[0] ?? '';
    const languageButton = (code: string) =>
      new RegExp(`<button [^>]*>${code}</button>`).exec(html)?.[0] ?? '';
    expect({
      cart: [cartTag.includes('aria-live="polite"'), cartTag.includes('aria-atomic="true"')],
      languages: ['en', 'vi'].map((code) => [
        languageButton(code).includes(`lang="${code}"`),
        /aria-pressed="(true|false)"/.exec(languageButton(code))?.[1],
      ]),
    }).toEqual({
      cart: [true, true],
      languages: [
        [true, 'true'],
        [true, 'false'],
      ],
    });
  });
});
