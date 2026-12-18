import type { OrderView } from '@poke-life/contracts';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../shared/api/api-error.js';
import type { SessionState } from '../../shared/api/client.js';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import { headingsOfLevelOne, orderView, solidActions } from '../checkout/test-orders.js';
import {
  OrderPending,
  OrderPlacedScreen,
  OrderPlacedView,
  orderQuery,
  viewerOf,
} from './OrderPlacedPage.js';

const render = (order: OrderView, locale: 'en' | 'vi' = 'en') =>
  renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>
      <MemoryRouter>
        <OrderPlacedView order={order} />
      </MemoryRouter>
    </I18nProvider>,
  );

const fields = (html: string) =>
  Object.fromEntries(
    [...html.matchAll(/data-field="(\w+)"[^>]*>([^<]*)</g)].map(
      ([, name = '', text = '']): [string, string] => [name, text],
    ),
  );

describe('the order-placed confirmation', () => {
  it('shows a cash order PLACED with payment PENDING as placed, with its number, total, kcal and method', () => {
    const html = render(orderView());

    expect(html).toContain(
      'data-testid="order-placed" data-order-id="00000000-0000-4000-8000-000000000901" data-status="PLACED"',
    );
    expect(html).toContain('>Order placed</h1>');
    expect(fields(html)).toEqual({
      number: '#42',
      total: '115,000\u00a0₫',
      kcal: '525\u00a0kcal',
      payment: 'Cash on delivery',
    });
    expect(html).toMatch(
      /href="\/orders\/00000000-0000-4000-8000-000000000901"[^>]*>See this order</,
    );
  });

  it('titles the confirmation in Vietnamese', () => {
    expect(render(orderView(), 'vi')).toContain('>Đã đặt hàng</h1>');
  });

  it('links an unpaid card order to its pay page, and says a cancelled one was cancelled', () => {
    const awaiting = render(
      orderView({ status: 'AWAITING_PAYMENT', paymentMethod: 'SIMULATED_CARD' }),
    );
    const cancelled = render(orderView({ status: 'CANCELLED', paymentStatus: 'VOIDED' }));

    expect(awaiting).toMatch(/href="\/pay\/00000000-0000-4000-8000-000000000901"[^>]*>Pay now</);
    expect(cancelled).toContain('>This order was cancelled.</h1>');
    expect([fields(awaiting), fields(cancelled)]).toEqual([{}, {}]);
  });

  it('keys a cached order by the signed-in customer, and waits while the session is unknown', () => {
    const client = { request: () => Promise.reject(new Error('not called')) };
    const id = '00000000-0000-4000-8000-000000000901';
    const customer = (userId: string) => ({
      status: 'signed-in' as const,
      user: {
        id: userId,
        email: 'guest@sandbox.invalid',
        name: 'Demo guest',
        phone: null,
        role: 'CUSTOMER' as const,
        locale: 'en' as const,
        sandboxId: null,
      },
    });
    const a = orderQuery(client, viewerOf(customer('00000000-0000-4000-8000-00000000000a')), id);
    const b = orderQuery(client, viewerOf(customer('00000000-0000-4000-8000-00000000000b')), id);
    const unknown = orderQuery(client, viewerOf({ status: 'unknown' }), id);

    expect([a.queryKey, b.queryKey]).toEqual([
      ['order', '00000000-0000-4000-8000-00000000000a', id],
      ['order', '00000000-0000-4000-8000-00000000000b', id],
    ]);
    expect([a.enabled, unknown.enabled]).toEqual([true, false]);
  });

  it('says not found for a 404 or a malformed id', () => {
    const shown = [new ApiError(404, 'NOT_FOUND'), new ApiError(400, 'VALIDATION_FAILED')].map(
      (error) =>
        renderToStaticMarkup(
          <I18nProvider initialLocale="en">
            <OrderPending error={error} />
          </I18nProvider>,
        ),
    );
    expect(shown.map((html) => /role="alert"[^>]*>([^<]*)</.exec(html)?.[1])).toEqual([
      'We cannot find this order.',
      'We cannot find this order.',
    ]);
  });
});

describe('the one main action of each order-placed state (design §7.4.1)', () => {
  const guest: SessionState = {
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
  const screen = (session: SessionState, order: OrderView | undefined, error: unknown = null) =>
    renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <MemoryRouter>
          <OrderPlacedScreen session={session} order={order} error={error} />
        </MemoryRouter>
      </I18nProvider>,
    );

  it('is "Try the demo" without a session', () => {
    expect(
      solidActions(screen({ status: 'signed-out' }, undefined, ApiError.unauthenticated())),
    ).toEqual(['Try the demo']);
  });

  it('is "Pay now" while awaiting payment, and none otherwise ("Open admin view" stays quiet)', () => {
    expect(
      [
        orderView({ status: 'AWAITING_PAYMENT', paymentMethod: 'SIMULATED_CARD' }),
        orderView(),
        orderView({ status: 'CANCELLED', paymentStatus: 'VOIDED' }),
      ].map((order) => solidActions(screen(guest, order))),
    ).toEqual([['Pay now'], [], []]);
  });
});

describe('the order-placed page before its order shows', () => {
  it('has exactly one h1 while loading and on an error, not found or another', () => {
    const screen = (error: unknown) =>
      renderToStaticMarkup(
        <I18nProvider initialLocale="en">
          <MemoryRouter>
            <OrderPlacedScreen session={{ status: 'signed-out' }} order={undefined} error={error} />
          </MemoryRouter>
        </I18nProvider>,
      );
    expect(
      [null, new ApiError(404, 'NOT_FOUND'), new ApiError(500, 'INTERNAL')].map((error) =>
        headingsOfLevelOne(screen(error)),
      ),
    ).toEqual([['Your order'], ['Your order'], ['Your order']]);
  });
});
