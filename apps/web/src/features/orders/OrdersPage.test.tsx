import type { OrderView } from '@poke-life/contracts';
import { QueryClient } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../shared/api/api-error.js';
import type { Parser } from '../../shared/api/client.js';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import type { Locale } from '../../shared/i18n/messages.js';
import { orderView, solidActions } from '../checkout/test-orders.js';
import { historyQuery, OrdersView } from './OrdersPage.js';
import { SignInFirst } from './SignInFirst.js';

const numbered = (number: number) =>
  orderView({ id: `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`, number });

function render(
  orders: OrderView[],
  {
    hasMore = false,
    loadingMore = false,
    loadFailed = false,
    locale = 'en',
  }: { hasMore?: boolean; loadingMore?: boolean; loadFailed?: boolean; locale?: Locale } = {},
) {
  return renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>
      <MemoryRouter>
        <OrdersView
          orders={orders}
          hasMore={hasMore}
          loadingMore={loadingMore}
          loadFailed={loadFailed}
          onLoadMore={() => undefined}
        />
      </MemoryRouter>
    </I18nProvider>,
  ).replaceAll('<!-- -->', '');
}

const rows = (html: string) =>
  [...html.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map(([, row = '']) =>
    [...row.matchAll(/<(?:a|time|span)([^>]*)>([^<]*)</g)].map(([, attributes = '', text = '']) => {
      const href = /href="([^"]*)"/.exec(attributes)?.[1];
      return href ? `${text} → ${href}` : text;
    }),
  );

describe('the order history', () => {
  it('asks for the next page with the last number of the page as cursor, and stops after a short page', async () => {
    const asked: string[] = [];
    const pages = [
      Array.from({ length: 20 }, (_, index) => numbered(70 - index)),
      [numbered(50), numbered(49), numbered(48)],
    ];
    const client = {
      request: <T,>(path: string, parser: Parser<T>) => {
        asked.push(path);
        return Promise.resolve(parser.parse(pages.shift() ?? []));
      },
    };
    const history = await new QueryClient().infiniteQuery({
      ...historyQuery(client, 'viewer'),
      pages: 3,
    });

    expect(asked).toEqual(['/orders?limit=20', '/orders?limit=20&cursor=51']);
    expect(history.pages.flat().map((order) => order.number)).toEqual([
      ...Array.from({ length: 20 }, (_, index) => 70 - index),
      50,
      49,
      48,
    ]);
  });

  it('lists each order as the API sends it, newest first, with number, time, status, total and payment status, and a pay link while awaiting payment', () => {
    const html = render([
      numbered(43),
      orderView({
        status: 'AWAITING_PAYMENT',
        paymentMethod: 'SIMULATED_CARD',
        createdAt: '2026-12-03T23:00:00.000Z',
      }),
    ]);
    expect(rows(html)).toEqual([
      [
        '#43 → /orders/00000000-0000-4000-8000-000000000043',
        'Dec 4, 2026, 7:00 AM GMT+7',
        'Placed',
        '115,000 ₫',
        'Not paid yet',
      ],
      [
        '#42 → /orders/00000000-0000-4000-8000-000000000901',
        'Dec 4, 2026, 6:00 AM GMT+7',
        'Awaiting payment',
        '115,000 ₫',
        'Not paid yet',
        'Pay now → /pay/00000000-0000-4000-8000-000000000901',
      ],
    ]);
    expect(rows(render([numbered(43)], { locale: 'vi' }))[0]?.slice(1, 3)).toEqual([
      '07:00 GMT+7 4 thg 12, 2026',
      'Đã đặt',
    ]);
  });

  it('offers Load more only while there may be more, disabled while it loads', () => {
    const more = (hasMore: boolean, loadingMore: boolean) =>
      /<button[^>]*data-action="load-more"[^>]*>/.exec(
        render([numbered(43)], { hasMore, loadingMore }),
      )?.[0];
    expect(more(false, false)).toBeUndefined();
    expect(more(true, false)).not.toContain('disabled=""');
    expect(more(true, true)).toContain('disabled=""');
  });

  it('says so when Load more fails, keeping the loaded orders and Load more for a retry', () => {
    const html = render([numbered(43)], { hasMore: true, loadFailed: true });
    expect(/role="alert"[^>]*>([^<]*)</.exec(html)?.[1]).toBe('Something went wrong. Try again.');
    expect(html).toContain('data-order-id="00000000-0000-4000-8000-000000000043"');
    expect(/<button[^>]*data-action="load-more"[^>]*>/.exec(html)?.[0]).not.toContain(
      'disabled=""',
    );
  });

  it('retries a page only after a server error or a lost answer, as the order page does', () => {
    const { retry } = historyQuery(
      { request: () => Promise.reject(new Error('unused')) },
      'viewer',
    );
    const failures = [
      new ApiError(500, 'INTERNAL'),
      new ApiError(503, 'UNAVAILABLE'),
      new TypeError('Failed to fetch'),
      new ApiError(404, 'NOT_FOUND'),
      new ApiError(429, 'RATE_LIMITED'),
      ApiError.unauthenticated(),
    ];
    if (typeof retry !== 'function') throw new Error(`retry is ${String(retry)}`);
    expect(failures.map((failure) => retry(0, failure))).toEqual([
      true,
      true,
      true,
      false,
      false,
      false,
    ]);
    expect(retry(3, new ApiError(500, 'INTERNAL'))).toBe(false);
  });

  it('says an empty history is empty and links to the menu', () => {
    const html = render([]);
    expect(/data-testid="orders-empty"[^>]*>([^<]*)</.exec(html)?.[1]).toBe(
      'You have no orders yet.',
    );
    expect(html).toMatch(/href="\/"[^>]*>See the menu</);
  });
});

describe('a visitor who is not signed in', () => {
  it('is offered the demo and a sign-in form, as at checkout', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <SignInFirst session={{ status: 'signed-out' }} intro="orders.signInIntro" />
      </I18nProvider>,
    );
    expect(html).toContain('Start a demo or sign in to see your orders.');
    expect(html).toContain('>Try the demo</button>');
    expect(html).toMatch(/<input[^>]*name="email"/);
    expect(html).toMatch(/<input[^>]*name="password"/);
  });
});

describe('the one main action of each orders state (design §7.4.1)', () => {
  it('is "Try the demo" without a session on /orders and /orders/:id, with the sign-in form\'s "Sign in" quiet', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <SignInFirst session={{ status: 'signed-out' }} intro="orders.signInIntro" />
      </I18nProvider>,
    );
    expect(solidActions(html)).toEqual(['Try the demo']);
  });

  it('is none with orders, each "Pay now" quiet, and "See the menu" with none yet', () => {
    const unpaid = orderView({ status: 'AWAITING_PAYMENT', paymentMethod: 'SIMULATED_CARD' });
    expect([solidActions(render([numbered(43), unpaid])), solidActions(render([]))]).toEqual([
      [],
      ['See the menu'],
    ]);
  });
});

describe('the badges and the classes of /orders', () => {
  it('let every status badge wrap between words but never inside one, and no class ends in !', () => {
    const html = render([orderView({ status: 'OUT_FOR_DELIVERY' }), numbered(41)]);
    const badges = [...html.matchAll(/<span data-field="status" class="([^"]*)"/g)].map(
      ([, list = '']) => list.split(' '),
    );
    const classes = [...html.matchAll(/class="([^"]*)"/g)].flatMap(([, list = '']) =>
      list.split(' '),
    );
    expect(badges).toHaveLength(2);
    for (const badge of badges) {
      expect(badge).toContain('whitespace-normal');
      expect(badge).not.toContain('whitespace-nowrap');
      expect(badge).not.toContain('wrap-anywhere');
    }
    expect(classes.filter((name) => name.endsWith('!'))).toEqual([]);
  });
});
