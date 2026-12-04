import type { OrderView } from '@poke-life/contracts';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../shared/api/api-error.js';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import { orderView } from '../checkout/test-orders.js';
import { OrderPending, OrderPlacedView } from './OrderPlacedPage.js';

const render = (order: OrderView) =>
  renderToStaticMarkup(
    <I18nProvider initialLocale="en">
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
