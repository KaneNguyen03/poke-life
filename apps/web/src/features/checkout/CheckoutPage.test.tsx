import type { MeResponse, PlaceOrderBody } from '@poke-life/contracts';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../shared/api/api-error.js';
import type { SessionState } from '../../shared/api/client.js';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import type { Locale } from '../../shared/i18n/messages.js';
import {
  EDAMAME,
  INGREDIENTS,
  MATCHA_MOCHI,
  MISO_SOUP,
  RICE,
  SALMON,
  SHOYU,
} from '../bowl-builder/test-catalog.js';
import type { CartLine } from '../cart/cart-store.js';
import { createAttempts, type Attempts, type Stale } from './attempts.js';
import {
  attemptsFor,
  CheckoutView,
  EDITING,
  EmptyCheckout,
  shownState,
  type CheckoutState,
} from './CheckoutPage.js';
import { headingsOfLevelOne, orderView, solidActions } from './test-orders.js';

const CATALOG = { ingredients: INGREDIENTS, products: [MISO_SOUP, MATCHA_MOCHI] };
const BOWL: CartLine = {
  kind: 'CUSTOM_BOWL',
  selection: [RICE, SALMON, EDAMAME, SHOYU].map(({ id }) => ({ ingredientId: id, portions: 1 })),
  quantity: 1,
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
const CUSTOMER: MeResponse = {
  ...GUEST,
  id: '00000000-0000-4000-8000-000000000005',
  email: 'customer@example.invalid',
  name: 'Test customer',
  phone: '0901 234 567',
  sandboxId: null,
};
const signedIn = (user: MeResponse): SessionState => ({ status: 'signed-in', user });
const noop = () => undefined;

function render({
  session,
  lines = [BOWL],
  state = EDITING,
  locale = 'en',
}: {
  session: SessionState;
  lines?: CartLine[];
  state?: CheckoutState;
  locale?: Locale;
}) {
  return renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>
      <MemoryRouter>
        <CheckoutView
          lines={lines}
          catalog={CATALOG}
          session={session}
          state={state}
          onPlace={noop}
          onConfirm={noop}
          onFormChange={noop}
          onSignIn={() => Promise.resolve()}
        />
      </MemoryRouter>
    </I18nProvider>,
  );
}

const input = (html: string, name: string) =>
  new RegExp(`<input[^>]*name="${name}"[^>]*>`).exec(html)?.[0] ?? 'no such input';
const valueOf = (html: string, name: string) => /value="([^"]*)"/.exec(input(html, name))?.[1];
const textOf = (html: string, attribute: string) =>
  new RegExp(`${attribute}[^>]*>([^<]*)<`).exec(html)?.[1];
const button = (html: string, action: string) =>
  new RegExp(`<button[^>]*data-action="${action}"[^>]*>([^<]*)<`).exec(html)?.[0] ?? 'no button';

describe('who can check out', () => {
  it('offers the demo, a sign-in form and the cart summary to a visitor who is signed out', () => {
    const html = render({ session: { status: 'signed-out' } });

    expect(html).toContain('>Try the demo</button>');
    expect([input(html, 'email'), input(html, 'password')]).toEqual([
      expect.stringContaining('type="email"'),
      expect.stringContaining('type="password"'),
    ]);
    expect(textOf(html, 'data-testid="checkout-total"')).toBe('115,000\u00a0₫');
    expect(html).not.toContain('data-testid="checkout-form"');
  });

  it('pre-fills fictional contact data for a sandbox guest, with a notice', () => {
    const html = render({ session: signedIn(GUEST) });

    expect(['contactName', 'phone', 'address'].map((name) => valueOf(html, name))).toEqual([
      'Demo guest',
      '0900 000 000',
      '1 Demo Street, District 1, Ho Chi Minh City',
    ]);
    expect(textOf(html, 'data-testid="sandbox-notice"')).toBe(
      'This is a demo: the contact details below are fictional. Do not enter real personal data.',
    );
  });

  it('gives a real account its own name and phone, no address and no notice', () => {
    const html = render({ session: signedIn(CUSTOMER) });

    expect(['contactName', 'phone', 'address'].map((name) => valueOf(html, name))).toEqual([
      'Test customer',
      '0901 234 567',
      '',
    ]);
    expect(html).not.toContain('data-testid="sandbox-notice"');
  });

  it('shows subtotal, delivery fee, total and kcal', () => {
    const html = render({ session: signedIn(GUEST), locale: 'vi' });
    expect([...html.matchAll(/<dd[^>]*>([^<]*)<\/dd>/g)].map((m) => m[1])).toEqual([
      '100.000\u00a0₫',
      '15.000\u00a0₫',
      '115.000\u00a0₫',
      '525\u00a0kcal',
    ]);
  });
});

describe('a CART_STALE response', () => {
  const KEY = '00000000-0000-4000-8000-00000000b001';
  const BODY: PlaceOrderBody = {
    paymentMethod: 'CASH_ON_DELIVERY',
    contactName: 'Demo guest',
    phone: '0900000000',
    address: '1 Demo Street, District 1, Ho Chi Minh City',
    lines: [{ kind: 'PRODUCT', productId: MISO_SOUP.id, quantity: 2 }],
    expectedTotalVnd: 64000,
  };
  const problem = new Response(
    JSON.stringify({
      type: 'urn:poke-life:problem:cart-stale',
      title: 'Prices changed',
      status: 409,
      code: 'CART_STALE',
      detail: 'Prices changed since the cart was filled.',
      totals: { subtotalVnd: 50000, deliveryFeeVnd: 15000, totalVnd: 65000, totalKcal: 80 },
      traceId: 'trace-1',
    }),
    { status: 409, headers: { 'content-type': 'application/problem+json' } },
  );

  it('shows the new total and asks to confirm, and confirming sends the same key and body with that total', async () => {
    const failure = await ApiError.from(problem);
    const sent: { key: string; body: PlaceOrderBody }[] = [];
    const keys = [KEY, '00000000-0000-4000-8000-00000000b002'];
    const attempts = createAttempts(
      (key, body) => {
        sent.push({ key, body });
        return sent.length === 1 ? Promise.reject(failure) : Promise.resolve(orderView());
      },
      () => keys.shift() ?? 'no key left',
    );

    const outcome = await attempts.press(BODY);
    if (outcome.kind !== 'stale') throw new Error(`expected CART_STALE, got ${outcome.kind}`);
    const stale: Stale = outcome;
    const shown = (locale: Locale) =>
      render({
        session: signedIn(GUEST),
        state: { kind: 'stale', ...stale, notice: null },
        locale,
      });

    expect(textOf(shown('en'), 'data-field="new-total"')).toBe('65,000\u00a0₫');
    expect(textOf(shown('vi'), 'data-field="new-total"')).toBe('65.000\u00a0₫');
    expect(button(shown('en'), 'confirm')).toContain('>Confirm and place order<');
    expect(shown('en')).not.toContain('data-action="place-order"');

    await attempts.confirm(stale);
    expect(sent).toEqual([
      { key: KEY, body: BODY },
      { key: KEY, body: { ...BODY, expectedTotalVnd: 65000 } },
    ]);
  });
});

describe('a cart that cannot be ordered whole', () => {
  it('renders "Place order" disabled, with a link to the cart, while a product is unavailable', () => {
    const lines: CartLine[] = [BOWL, { kind: 'PRODUCT', productId: MATCHA_MOCHI.id, quantity: 1 }];
    const html = render({ session: signedIn(GUEST), lines });

    expect(button(html, 'place-order')).toContain('disabled=""');
    expect(html).toMatch(/data-field="cart-problem"[^>]*>[^<]*<a[^>]*href="\/cart"/);
  });

  it('locks the contact fields and disables "Place order" while an order is being sent', () => {
    const sending = render({ session: signedIn(GUEST), state: { kind: 'sending' } });
    const editing = render({ session: signedIn(GUEST) });
    expect([sending, editing].map((html) => html.includes('<fieldset disabled=""'))).toEqual([
      true,
      false,
    ]);
    expect(button(sending, 'place-order')).toContain('disabled=""');
  });

  it('labels "Place order" in Vietnamese', () => {
    expect(button(render({ session: signedIn(GUEST), locale: 'vi' }), 'place-order')).toContain(
      '>Đặt hàng<',
    );
  });

  it('renders "Place order" enabled for a whole cart', () => {
    expect(button(render({ session: signedIn(GUEST) }), 'place-order')).not.toContain(
      'disabled=""',
    );
  });
});

describe('the attempts of each customer', () => {
  it('keep an unknown key across a sign-out and sign-in of the same customer, and give another customer its own', async () => {
    const sent: string[] = [];
    let made = 0;
    const create = () => {
      made += 1;
      const prefix = String(made);
      let next = 0;
      return createAttempts(
        (key) => {
          sent.push(key);
          return Promise.reject(new ApiError(500, 'INTERNAL'));
        },
        () => `00000000-0000-4000-8000-0000000c${prefix}00${String((next += 1))}`,
      );
    };
    const stores = new Map<string, Attempts>();
    const body = {
      paymentMethod: 'CASH_ON_DELIVERY' as const,
      contactName: 'Demo guest',
      phone: '0900000000',
      address: '1 Demo Street, District 1, Ho Chi Minh City',
      lines: [{ kind: 'PRODUCT' as const, productId: MISO_SOUP.id, quantity: 1 }],
      expectedTotalVnd: 40000,
    };

    await attemptsFor(stores, GUEST.id, create).press(body);
    attemptsFor(stores, 'signed-out', create);
    await attemptsFor(stores, GUEST.id, create).press(body);
    await attemptsFor(stores, CUSTOMER.id, create).press(body);

    expect(sent).toEqual([
      '00000000-0000-4000-8000-0000000c1001',
      '00000000-0000-4000-8000-0000000c1001',
      '00000000-0000-4000-8000-0000000c3001',
    ]);
  });
});

describe('the state shown while the cart changes in another tab', () => {
  const before: CartLine[] = [BOWL];
  const after: CartLine[] = [BOWL, { kind: 'PRODUCT', productId: MISO_SOUP.id, quantity: 1 }];
  const stale: CheckoutState = {
    kind: 'stale',
    attempt: {
      key: '00000000-0000-4000-8000-00000000d001',
      body: {
        paymentMethod: 'CASH_ON_DELIVERY',
        contactName: 'Demo guest',
        phone: '0900000000',
        address: '1 Demo Street, District 1, Ho Chi Minh City',
        lines: [{ kind: 'PRODUCT', productId: MISO_SOUP.id, quantity: 1 }],
        expectedTotalVnd: 40000,
      },
    },
    totals: { subtotalVnd: 26000, deliveryFeeVnd: 15000, totalVnd: 41000, totalKcal: 40 },
    notice: null,
  };

  it('keeps "sending", and "Place order" disabled, when a side is added in another tab while the order is sent', () => {
    const state = shownState({ lines: before, state: { kind: 'sending' } }, after);

    expect(state).toEqual({ kind: 'sending' });
    expect(
      button(render({ session: signedIn(GUEST), lines: after, state }), 'place-order'),
    ).toContain('disabled=""');
  });

  it('drops a confirmation that belonged to the cart before the change, and keeps it while the cart is the same', () => {
    expect([
      shownState({ lines: before, state: stale }, after),
      shownState({ lines: before, state: stale }, before),
    ]).toEqual([EDITING, stale]);
  });
});

describe('the one main action of each checkout state (design §7.4.1)', () => {
  it('is "Try the demo" without a session, with the sign-in form\'s "Sign in" quiet', () => {
    expect(solidActions(render({ session: { status: 'signed-out' } }))).toEqual(['Try the demo']);
  });

  it('is "Place order" signed in, and "Confirm and place order" while the CART_STALE panel shows', () => {
    const stale: CheckoutState = {
      kind: 'stale',
      attempt: { key: '00000000-0000-4000-8000-00000000b001', body: BODY_FOR_STALE },
      totals: { subtotalVnd: 100000, deliveryFeeVnd: 15000, totalVnd: 115000, totalKcal: 525 },
      notice: null,
    };
    expect([
      solidActions(render({ session: signedIn(GUEST) })),
      solidActions(render({ session: signedIn(GUEST), state: stale })),
    ]).toEqual([['Place order'], ['Confirm and place order']]);
    expect(
      /data-testid="cart-stale"[^>]*class="([^"]*)"/
        .exec(render({ session: signedIn(GUEST), state: stale }))?.[1]
        ?.split(' '),
    ).toContain('bg-highlight');
  });

  it('is "Build a bowl" with an empty cart', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <MemoryRouter>
          <EmptyCheckout />
        </MemoryRouter>
      </I18nProvider>,
    );
    expect(solidActions(html)).toEqual(['Build a bowl']);
  });
});

const BODY_FOR_STALE: PlaceOrderBody = {
  paymentMethod: 'CASH_ON_DELIVERY',
  contactName: 'Demo guest',
  phone: '0900000000',
  address: '1 Demo Street, District 1, Ho Chi Minh City',
  lines: [{ kind: 'PRODUCT', productId: MISO_SOUP.id, quantity: 2 }],
  expectedTotalVnd: 64000,
};

describe('a contact field the checkout refuses', () => {
  const html = render({
    session: signedIn(GUEST),
    state: { ...EDITING, issues: ['phone', 'address', 'note'] },
  });
  const message = (text: string) => {
    const found = new RegExp(`<p id="([^"]+)" class="([^"]*)">${text}</p>`).exec(html);
    return { id: found?.[1] ?? 'no message', classes: found?.[2]?.split(' ') ?? [] };
  };
  const describedBy = (control: string, name: string) =>
    new RegExp(`<${control}[^>]*name="${name}"[^>]*>`)
      .exec(html)?.[0]
      .match(/aria-describedby="([^"]*)"/)?.[1]
      ?.split(' ') ?? [];

  it('shows each message as the field’s error, in danger with the info icon and linked to its field, and keeps the phone’s hint as a hint', () => {
    const fields = [
      ['input', 'phone', 'Enter a Vietnamese mobile number, such as 0901 234 567.'],
      ['input', 'address', 'Enter a delivery address, up to 300 characters.'],
      ['textarea', 'note', 'Keep the note under 500 characters.'],
    ] as const;
    expect(
      fields.map(([control, name, text]) => {
        const { id, classes } = message(text);
        return {
          name,
          error: classes.includes('text-danger') && classes.includes('icon-info'),
          linked: describedBy(control, name).includes(id),
        };
      }),
    ).toEqual([
      { name: 'phone', error: true, linked: true },
      { name: 'address', error: true, linked: true },
      { name: 'note', error: true, linked: true },
    ]);
    const hint = message('A Vietnamese mobile number, such as 0901 234 567.');
    expect({
      classes: hint.classes,
      linked: describedBy('input', 'phone').includes(hint.id),
    }).toEqual({
      classes: ['text-xs', 'text-muted'],
      linked: true,
    });
  });
});

describe('the payment-method choice cards', () => {
  const html = render({ session: signedIn(GUEST) });
  const radios = [...html.matchAll(/<input type="radio"([^>]*)>/g)].map(
    ([, attributes = '']) => attributes,
  );
  const textOf = (id: string) => {
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`id="${escaped}"[^>]*>([^<]*)<`).exec(html)?.[1] ?? `no element ${id}`;
  };
  const referenced = (attributes: string, name: string) =>
    new RegExp(`${name}="([^"]+)"`).exec(attributes)?.[1]?.split(' ').map(textOf).join(' ');

  it('checks Cash on delivery by default', () => {
    expect(
      radios.map(
        (attributes) =>
          `${/value="(\w+)"/.exec(attributes)?.[1] ?? 'no value'}${attributes.includes('checked=""') ? ' checked' : ''}`,
      ),
    ).toEqual(['CASH_ON_DELIVERY checked', 'SIMULATED_CARD']);
  });

  it('names each radio exactly by its method, with its note as the description', () => {
    expect(
      radios.map((attributes) => ({
        name: referenced(attributes, 'aria-labelledby') ?? 'the whole label, note included',
        description: referenced(attributes, 'aria-describedby'),
      })),
    ).toEqual([
      { name: 'Cash on delivery', description: 'Pay the rider when your order arrives.' },
      { name: 'Card (simulated)', description: 'A practice payment: no real card is charged.' },
    ]);
  });
});

describe('the headings of checkout signed out', () => {
  it('gives the sign-in form beside the demo an h2, so the page’s title stays its one h1', () => {
    const html = render({ session: { status: 'signed-out' } });
    expect({ h1: headingsOfLevelOne(html), h2: /<h2[^>]*>Sign in<\/h2>/.test(html) }).toEqual({
      h1: [],
      h2: true,
    });
  });
});
