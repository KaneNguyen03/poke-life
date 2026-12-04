import type { OrderView } from '@poke-life/contracts';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../shared/api/api-error.js';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import { payStateOf, simulateFailureOf } from './pay-state.js';
import { PayView } from './PayPage.js';
import { event, orderView } from './test-orders.js';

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

const render = (order: OrderView) =>
  renderToStaticMarkup(
    <I18nProvider initialLocale="en">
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
      card('CANCELLED', 'REFUNDED', 'admin'),
      orderView(),
    ].map(render);

    expect(buttons(payable)).toEqual(['Pay', 'Decline']);
    expect(/data-testid="pay-amount"[^>]*>([^<]*)</.exec(payable)?.[1]).toBe('115,000\u00a0₫');
    expect(others.map(buttons)).toEqual([[], [], [], []]);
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
    [new ApiError(500, 'INTERNAL'), { kind: 'error', message: 'errors.generic' }],
  ])('%s: %o', (failure, expected) => {
    expect(simulateFailureOf(failure)).toEqual(expected);
  });
});
