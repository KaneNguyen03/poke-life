import type { OrderView } from '@poke-life/contracts';
import type * as ReactQuery from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/api-error.js';
import { clientFor } from '../../shared/api/browser.js';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import type * as Session from '../auth/session.js';
import { afterPayRefetch, payStateOf, simulateFailureOf } from './pay-state.js';
import { PayPage, PayView } from './PayPage.js';
import { event, headingsOfLevelOne, orderView, solidActions } from './test-orders.js';

const fetched = vi.hoisted((): { error: unknown } => ({ error: null }));

vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof ReactQuery>()),
  useQuery: () => ({ data: undefined, error: fetched.error }),
  useQueryClient: () => ({}),
}));

vi.mock('../auth/session.js', async (importOriginal) => ({
  ...(await importOriginal<typeof Session>()),
  useSession: () => ({ status: 'unknown' }),
}));

const card = (
  status: OrderView['status'],
  paymentStatus: OrderView['paymentStatus'],
  by: 'system' | 'owner' | 'admin',
) =>
  orderView({
    status,
    paymentStatus,
    paymentMethod: 'SIMULATED_CARD',
    events: [event('AWAITING_PAYMENT', 'system'), event(status, by)],
  });

const TABLE = [
  ['AWAITING_PAYMENT', 'PENDING', 'SIMULATED_CARD', 'system', 'payable'],
  ['PLACED', 'SUCCEEDED', 'SIMULATED_CARD', 'system', 'paid'],
  ['PREPARING', 'SUCCEEDED', 'SIMULATED_CARD', 'admin', 'paid'],
  ['CANCELLED', 'FAILED', 'SIMULATED_CARD', 'system', 'declined'],
  ['CANCELLED', 'VOIDED', 'SIMULATED_CARD', 'system', 'expired'],
  ['CANCELLED', 'VOIDED', 'SIMULATED_CARD', 'owner', 'cancelled'],
  ['CANCELLED', 'REFUNDED', 'SIMULATED_CARD', 'owner', 'refunded'],
  ['CANCELLED', 'REFUNDED', 'SIMULATED_CARD', 'admin', 'refunded'],
  ['PLACED', 'PENDING', 'CASH_ON_DELIVERY', 'system', 'cash'],
  ['CANCELLED', 'VOIDED', 'CASH_ON_DELIVERY', 'owner', 'cancelled'],
] as const;

const render = (order: OrderView, locale: 'en' | 'vi' = 'en') =>
  renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>
      <MemoryRouter>
        <PayView order={order} busy={false} notice={null} onSimulate={() => undefined} />
      </MemoryRouter>
    </I18nProvider>,
  );

const buttons = (html: string) =>
  [...html.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((match) => match[1]);
const links = (html: string) =>
  [...html.matchAll(/<a[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map((m) => `${m[2]} → ${m[1]}`);

describe('the pay page states', () => {
  it.each(TABLE)('%s + %s + %s, last event by %s: %s', (status, payment, method, by, state) => {
    const order = orderView({
      status,
      paymentStatus: payment,
      paymentMethod: method,
      events: [event(status, by)],
    });
    expect(payStateOf(order)).toBe(state);
  });

  it('renders Pay and Decline with the amount only while payable', () => {
    const payable = render(card('AWAITING_PAYMENT', 'PENDING', 'system'));
    const others = [
      card('PLACED', 'SUCCEEDED', 'system'),
      card('CANCELLED', 'FAILED', 'system'),
      card('CANCELLED', 'VOIDED', 'system'),
      card('CANCELLED', 'VOIDED', 'owner'),
      card('CANCELLED', 'REFUNDED', 'admin'),
      orderView(),
    ].map((order) => render(order));

    expect(buttons(payable)).toEqual(['Pay', 'Decline']);
    expect(/data-testid="pay-amount"[^>]*>([^<]*)</.exec(payable)?.[1]).toBe('115,000\u00a0₫');
    expect(others.map(buttons)).toEqual([[], [], [], [], [], []]);
  });

  it('labels Pay and Decline in Vietnamese', () => {
    expect(buttons(render(card('AWAITING_PAYMENT', 'PENDING', 'system'), 'vi'))).toEqual([
      'Trả tiền',
      'Từ chối',
    ]);
  });

  it('sends a paid or cash order to its confirmation, and offers Try again only after a decline, expiry or cancel', () => {
    const id = '00000000-0000-4000-8000-000000000901';
    const shown = [
      card('PLACED', 'SUCCEEDED', 'system'),
      orderView(),
      card('CANCELLED', 'FAILED', 'system'),
      card('CANCELLED', 'VOIDED', 'system'),
      card('CANCELLED', 'VOIDED', 'owner'),
      card('CANCELLED', 'REFUNDED', 'owner'),
    ].map((order) => links(render(order)));

    expect(shown).toEqual([
      [`See your order → /order-placed/${id}`],
      [`See your order → /order-placed/${id}`],
      ['Try again → /checkout'],
      ['Try again → /checkout'],
      ['Try again → /checkout'],
      [],
    ]);
  });

  it('says a refunded order was cancelled and refunded', () => {
    expect(render(card('CANCELLED', 'REFUNDED', 'owner'))).toContain(
      '>This order was cancelled and refunded.<',
    );
  });
});

describe('a refused simulate call', () => {
  it.each([
    [new ApiError(409, 'ORDER_INVALID_TRANSITION'), { kind: 'fetch-again' }],
    [new ApiError(409, 'ORDER_CONFLICT'), { kind: 'fetch-again' }],
    [new ApiError(503, 'UNAVAILABLE'), { kind: 'fetch-again' }],
    [new ApiError(429, 'RATE_LIMITED'), { kind: 'error', message: 'errors.RATE_LIMITED' }],
    [ApiError.unauthenticated(), { kind: 'error', message: 'errors.UNAUTHENTICATED' }],
    [new ApiError(500, 'INTERNAL'), { kind: 'fetch-again' }],
    [new ApiError(502, 'INTERNAL'), { kind: 'fetch-again' }],
    [new TypeError('Failed to fetch'), { kind: 'fetch-again' }],
  ])('%s: %o', (failure, expected) => {
    expect(simulateFailureOf(failure)).toEqual(expected);
  });
});

describe('the order fetched again after a refused or lost simulate answer', () => {
  it.each([
    ['succeed', card('PLACED', 'SUCCEEDED', 'system'), { emptyCart: true, notice: null }],
    ['decline', card('PLACED', 'SUCCEEDED', 'system'), { emptyCart: false, notice: null }],
    [
      'succeed',
      card('AWAITING_PAYMENT', 'PENDING', 'system'),
      { emptyCart: false, notice: 'pay.notDone' },
    ],
    [
      'decline',
      card('AWAITING_PAYMENT', 'PENDING', 'system'),
      { emptyCart: false, notice: 'pay.notDone' },
    ],
    ['succeed', card('CANCELLED', 'VOIDED', 'system'), { emptyCart: false, notice: null }],
    ['decline', card('CANCELLED', 'FAILED', 'system'), { emptyCart: false, notice: null }],
  ] as const)('after this tab pressed %s, %s: %o', (outcome, order, expected) => {
    expect(afterPayRefetch(outcome, order)).toEqual(expected);
  });

  it('says to try again in both locales', () => {
    const notice = (locale: 'en' | 'vi') =>
      renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <MemoryRouter>
            <PayView
              order={card('AWAITING_PAYMENT', 'PENDING', 'system')}
              busy={false}
              notice="pay.notDone"
              onSimulate={() => undefined}
            />
          </MemoryRouter>
        </I18nProvider>,
      );
    expect(
      ['en', 'vi'].map(
        (locale) => /role="alert"[^>]*>([^<]*)</.exec(notice(locale as 'en' | 'vi'))?.[1],
      ),
    ).toEqual([
      'That did not go through. Try again.',
      'Thao tác chưa thực hiện được. Vui lòng thử lại.',
    ]);
  });
});

describe('the one main action of each pay state (design §7.4.1)', () => {
  it('is "Pay" before paying with "Decline" quiet, "See your order" once paid, "Try again" after a decline, expiry or cancel, and none once refunded', () => {
    expect(
      [
        card('AWAITING_PAYMENT', 'PENDING', 'system'),
        card('PLACED', 'SUCCEEDED', 'system'),
        orderView(),
        card('CANCELLED', 'FAILED', 'system'),
        card('CANCELLED', 'VOIDED', 'system'),
        card('CANCELLED', 'VOIDED', 'owner'),
        card('CANCELLED', 'REFUNDED', 'owner'),
      ].map((order) => solidActions(render(order))),
    ).toEqual([
      ['Pay'],
      ['See your order'],
      ['See your order'],
      ['Try again'],
      ['Try again'],
      ['Try again'],
      [],
    ]);
  });
});

describe('the pay page before its order shows', () => {
  afterAll(() => {
    clientFor('customer').close();
  });

  it('has exactly one h1 while loading and on an error, not found or another', () => {
    const page = (error: unknown) => {
      fetched.error = error;
      return renderToStaticMarkup(
        <I18nProvider initialLocale="en">
          <MemoryRouter>
            <PayPage />
          </MemoryRouter>
        </I18nProvider>,
      );
    };
    expect(
      [null, new ApiError(404, 'NOT_FOUND'), new ApiError(500, 'INTERNAL')].map((error) =>
        headingsOfLevelOne(page(error)),
      ),
    ).toEqual([['Your order'], ['Your order'], ['Your order']]);
  });
});
