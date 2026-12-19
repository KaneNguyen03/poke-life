import type { OrderEventView, OrderView } from '@poke-life/contracts';
import type * as Domain from '@poke-life/domain';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/api-error.js';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import type { Locale } from '../../shared/i18n/messages.js';
import { event, headingsOfLevelOne, orderView, solidActions } from '../checkout/test-orders.js';
import {
  afterRefetch,
  CANCEL_IDLE,
  cancelRefusalOf,
  orderMovedUnderneath,
  type CancelState,
} from './order-cancel.js';
import { OrderDetail, OrderScreen } from './OrderPage.js';

const domain = vi.hoisted(() => ({
  table: null as ((from: string, to: string, actor: string) => boolean) | null,
}));

vi.mock('@poke-life/domain', async (importOriginal) => {
  const real = await importOriginal<typeof Domain>();
  return {
    ...real,
    canTransition: (...args: Parameters<typeof real.canTransition>) =>
      domain.table ? domain.table(...args) : real.canTransition(...args),
  };
});

const STATUSES: OrderView['status'][] = [
  'AWAITING_PAYMENT',
  'PLACED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
];

const at = (
  to: OrderEventView['to'],
  by: OrderEventView['by'],
  time: string,
  reason: string | null = null,
): OrderEventView => ({ from: null, to, by, reason, at: time });

const BOWL_LINE = {
  id: '00000000-0000-4000-8000-000000000a01',
  kind: 'CUSTOM_BOWL' as const,
  productId: null,
  nameEn: 'Custom bowl',
  nameVi: 'Bát tự chọn',
  unitPriceVnd: 100000,
  unitKcal: 525,
  quantity: 1,
  ingredients: [],
};

function render(
  order: OrderView | undefined,
  {
    state = CANCEL_IDLE,
    error = null,
    locale = 'en',
  }: { state?: CancelState; error?: unknown; locale?: Locale } = {},
) {
  const noop = () => undefined;
  return renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>
      <MemoryRouter>
        <OrderScreen
          order={order}
          error={error}
          cancel={{ state, onAsk: noop, onKeep: noop, onConfirm: noop }}
        />
      </MemoryRouter>
    </I18nProvider>,
  ).replaceAll('<!-- -->', '');
}

const field = (html: string, name: string) =>
  new RegExp(`data-field="${name}"[^>]*>([^<]*)<`).exec(html)?.[1];
const all = (html: string, name: string) =>
  [...html.matchAll(new RegExp(`data-field="${name}"[^>]*>([^<]*)<`, 'g'))].map((m) => m[1]);
const buttons = (html: string) =>
  [...html.matchAll(/<button([^>]*)>([^<]*)<\/button>/g)].map(
    ([, attributes = '', label]) =>
      `${label ?? ''}${attributes.includes(' disabled=""') ? ' (disabled)' : ''}`,
  );
const alert = (html: string) => /role="alert"[^>]*>([^<]*)</.exec(html)?.[1];

describe('the Cancel button', () => {
  afterEach(() => {
    domain.table = null;
  });

  it('shows for AWAITING_PAYMENT and PLACED, and not for PREPARING, OUT_FOR_DELIVERY, DELIVERED or CANCELLED', () => {
    const shown = STATUSES.map((status) => [status, buttons(render(orderView({ status })))]);
    expect(shown).toEqual([
      ['AWAITING_PAYMENT', ['Cancel order']],
      ['PLACED', ['Cancel order']],
      ['PREPARING', []],
      ['OUT_FOR_DELIVERY', []],
      ['DELIVERED', []],
      ['CANCELLED', []],
    ]);
  });

  it("follows the domain table's owner -> CANCELLED rule, not a list of its own", () => {
    const asked: string[][] = [];
    domain.table = (from, to, actor) => {
      asked.push([from, to, actor]);
      return from === 'PREPARING';
    };
    const shown = STATUSES.filter((status) =>
      buttons(render(orderView({ status }))).includes('Cancel order'),
    );
    expect(shown).toEqual(['PREPARING']);
    expect(asked).toContainEqual(['PLACED', 'CANCELLED', 'owner']);
  });

  it('asks once, then disables both answers while the request is in flight', () => {
    const order = orderView();
    expect(buttons(render(order, { state: { ...CANCEL_IDLE, step: 'asking' } }))).toEqual([
      'Yes, cancel it',
      'Keep it',
    ]);
    expect(buttons(render(order, { state: { ...CANCEL_IDLE, step: 'sending' } }))).toEqual([
      'Cancelling… (disabled)',
      'Keep it (disabled)',
    ]);
  });

  it('after 409 ORDER_INVALID_TRANSITION, hides Cancel and says the order can no longer be cancelled, in both locales', () => {
    const refused = cancelRefusalOf(new ApiError(409, 'ORDER_INVALID_TRANSITION'));
    const shown = (['en', 'vi'] as const).map((locale) => {
      const html = render(orderView(), { state: refused, locale });
      return [buttons(html), alert(html)];
    });
    expect(shown).toEqual([
      [[], 'This order can no longer be cancelled.'],
      [[], 'Đơn hàng này không thể hủy được nữa.'],
    ]);
  });

  it('after 409 ORDER_CONFLICT or ORDER_INVALID_TRANSITION, says what the order fetched again is now', () => {
    const conflict = new ApiError(409, 'ORDER_CONFLICT');
    const refused = new ApiError(409, 'ORDER_INVALID_TRANSITION');
    const fetchedAgain = (failure: ApiError, status: OrderView['status']) => {
      const refusal = cancelRefusalOf(failure);
      const html = render(orderView({ status }), {
        state: afterRefetch(refusal, refusal, status),
      });
      return [buttons(html), alert(html)];
    };
    expect(
      [conflict, refused, new ApiError(500, 'INTERNAL'), new TypeError('Failed to fetch')].map(
        orderMovedUnderneath,
      ),
    ).toEqual([true, true, false, false]);
    expect([
      fetchedAgain(conflict, 'CANCELLED'),
      fetchedAgain(conflict, 'PREPARING'),
      fetchedAgain(conflict, 'PLACED'),
      fetchedAgain(refused, 'CANCELLED'),
      fetchedAgain(refused, 'PREPARING'),
    ]).toEqual([
      [[], 'This order was cancelled.'],
      [[], 'This order can no longer be cancelled.'],
      [['Cancel order'], 'We could not confirm that the order was cancelled. Try again.'],
      [[], 'This order was cancelled.'],
      [[], 'This order can no longer be cancelled.'],
    ]);
  });

  it('keeps a newer cancel request when the order fetched after a conflict arrives', () => {
    const refusal = cancelRefusalOf(new ApiError(409, 'ORDER_CONFLICT'));
    const pressedAgain: CancelState = { ...refusal, step: 'sending' };
    expect(afterRefetch(pressedAgain, refusal, 'PLACED')).toBe(pressedAgain);
    expect(
      buttons(render(orderView(), { state: afterRefetch(pressedAgain, refusal, 'PLACED') })),
    ).toEqual(['Cancelling… (disabled)', 'Keep it (disabled)']);
  });

  it('links an unpaid card order to its pay page, and no other order', () => {
    const payLinks = (order: OrderView) =>
      [...render(order).matchAll(/<a[^>]*href="(\/pay\/[^"]*)"[^>]*>([^<]*)</g)].map(
        ([, href, text]) => `${text ?? ''} → ${href ?? ''}`,
      );
    expect([
      payLinks(orderView({ status: 'AWAITING_PAYMENT', paymentMethod: 'SIMULATED_CARD' })),
      payLinks(orderView()),
      payLinks(orderView({ paymentMethod: 'SIMULATED_CARD', paymentStatus: 'SUCCEEDED' })),
    ]).toEqual([['Pay now → /pay/00000000-0000-4000-8000-000000000901'], [], []]);
  });

  it('after any other failure, keeps the order and Cancel as they were and says so', () => {
    const failures = [
      new ApiError(500, 'INTERNAL'),
      new ApiError(429, 'RATE_LIMITED'),
      new TypeError('Failed to fetch'),
    ];
    const shown = failures.map((failure) => {
      const html = render(orderView(), { state: cancelRefusalOf(failure) });
      return [field(html, 'status'), buttons(html), alert(html)];
    });
    expect(shown).toEqual(
      failures.map(() => [
        'Placed',
        ['Cancel order'],
        'We could not confirm that the order was cancelled. Try again.',
      ]),
    );
  });
});

describe('the order page', () => {
  const order = orderView({
    note: 'No onion',
    lines: [BOWL_LINE],
    events: [
      at('CANCELLED', 'owner', '2026-12-04T00:05:00.000Z'),
      at('PLACED', 'system', '2026-12-04T00:00:00.000Z'),
    ],
    status: 'CANCELLED',
    paymentStatus: 'VOIDED',
  });

  it('shows the committed order: number, status, lines, totals, kcal, payment and contact', () => {
    const html = render(order);
    expect(html).toContain('>Order #42</h1>');
    expect(
      ['status', 'line', 'subtotal', 'delivery', 'total', 'kcal', 'payment', 'payment-status'].map(
        (name) => field(html, name),
      ),
    ).toEqual([
      'Cancelled',
      'Custom bowl × 1',
      '100,000 ₫',
      '15,000 ₫',
      '115,000 ₫',
      '525 kcal',
      'Cash on delivery',
      'Not charged',
    ]);
    expect(['contact-name', 'phone', 'address', 'note'].map((name) => field(html, name))).toEqual([
      'Demo guest',
      '0900000000',
      '1 Demo Street, District 1, Ho Chi Minh City',
      'No onion',
    ]);
    expect(field(render(order, { locale: 'vi' }), 'line')).toBe('Bát tự chọn × 1');
  });

  it('shows the timeline oldest first, with who moved the order and the reason', () => {
    const delivered = orderView({
      status: 'CANCELLED',
      events: [
        at('CANCELLED', 'admin', '2026-12-04T01:00:00.000Z', 'Delivery failed'),
        at('OUT_FOR_DELIVERY', 'admin', '2026-12-04T00:30:00.000Z'),
        at('PLACED', 'system', '2026-12-04T00:00:00.000Z'),
      ],
    });
    const html = render(delivered);
    expect([all(html, 'event-status'), all(html, 'event-by'), all(html, 'event-reason')]).toEqual([
      ['Placed', 'Out for delivery', 'Cancelled'],
      ['automatically', 'by the restaurant', 'by the restaurant'],
      ['Reason: Delivery failed'],
    ]);
  });

  it("writes each event's time in the visitor's locale", () => {
    expect(all(render(order), 'event-at')).toEqual([
      'Dec 4, 2026, 7:00 AM GMT+7',
      'Dec 4, 2026, 7:05 AM GMT+7',
    ]);
    expect(all(render(order, { locale: 'vi' }), 'event-at')).toEqual([
      '07:00 GMT+7 4 thg 12, 2026',
      '07:05 GMT+7 4 thg 12, 2026',
    ]);
  });

  it('shows "not found" and no field of any order for a 404, even with an earlier order cached', () => {
    const missing = new ApiError(404, 'NOT_FOUND');
    const nothingCached = render(undefined, { error: missing });
    expect(alert(nothingCached)).toBe('We cannot find this order.');
    expect(render(order, { error: missing })).toBe(nothingCached);
  });
});

describe('the one main action of each order-detail state (design §7.4.1)', () => {
  it('is "Pay now" while awaiting payment, and none otherwise, while asking to cancel included', () => {
    const awaiting = orderView({ status: 'AWAITING_PAYMENT', paymentMethod: 'SIMULATED_CARD' });
    const asking: CancelState = { ...CANCEL_IDLE, step: 'asking' };
    expect([
      solidActions(render(awaiting)),
      solidActions(render(awaiting, { state: asking })),
      solidActions(render(orderView())),
      solidActions(render(orderView(), { state: asking })),
      solidActions(render(orderView({ status: 'DELIVERED', paymentStatus: 'SUCCEEDED' }))),
    ]).toEqual([['Pay now'], ['Pay now'], [], [], []]);
  });

  it('draws "Cancel order" and "Yes, cancel it" danger-quiet and "Keep it" quiet', () => {
    const looks = (html: string) =>
      Object.fromEntries(
        [...html.matchAll(/<button [^>]*class="([^"]*)"[^>]*>([^<]*)</g)].map(
          ([, classes = '', label = '']) => [
            label,
            classes.split(' ').includes('text-danger') ? 'danger-quiet' : 'quiet',
          ],
        ),
      );
    expect([
      looks(render(orderView())),
      looks(render(orderView(), { state: { ...CANCEL_IDLE, step: 'asking' } })),
    ]).toEqual([
      { 'Cancel order': 'danger-quiet' },
      { 'Yes, cancel it': 'danger-quiet', 'Keep it': 'quiet' },
    ]);
  });
});

describe('the status badge', () => {
  it('shows the status word and its icon for each of the six statuses', () => {
    const badge = (status: OrderView['status']) => {
      const match = /<span data-field="status" class="([^"]*)">([^<]*)</.exec(
        render(orderView({ status })),
      );
      const icon = match?.[1]?.split(' ').find((name) => /^icon-(?!before)/.test(name));
      return `${match?.[2] ?? 'no badge'} ${icon ?? 'no icon'}`;
    };
    expect(STATUSES.map(badge)).toEqual([
      'Awaiting payment icon-card',
      'Placed icon-clock',
      'Preparing icon-pan',
      'Out for delivery icon-bike',
      'Delivered icon-check',
      'Cancelled icon-x',
    ]);
  });
});

describe('the badge and the classes of /orders/:id', () => {
  it('lets the status badge wrap, and no class ends in !', () => {
    const html = render(orderView({ status: 'OUT_FOR_DELIVERY' }));
    const badge = /<span data-field="status" class="([^"]*)"/.exec(html)?.[1]?.split(' ');
    const classes = [...html.matchAll(/class="([^"]*)"/g)].flatMap(([, list = '']) =>
      list.split(' '),
    );
    expect(badge).toContain('whitespace-normal');
    expect(badge).not.toContain('whitespace-nowrap');
    expect(classes.filter((name) => name.endsWith('!'))).toEqual([]);
  });
});

describe('the order page before its order shows', () => {
  it('has exactly one h1 while loading and on an error, not found or another', () => {
    expect(
      [undefined, new ApiError(404, 'NOT_FOUND'), new ApiError(500, 'INTERNAL')].map((error) =>
        headingsOfLevelOne(render(undefined, { error: error ?? null })),
      ),
    ).toEqual([['Your order'], ['Your order'], ['Your order']]);
  });
});

function OrderUpdates({ first, later }: { first: OrderView; later: OrderView[] }) {
  const [shown, setShown] = useState(0);
  if (shown < later.length) setShown(shown + 1);
  const noop = () => undefined;
  return OrderDetail({
    order: later[shown - 1] ?? first,
    cancel: { state: CANCEL_IDLE, onAsk: noop, onKeep: noop, onConfirm: noop },
  });
}

describe('the live region of the order page', () => {
  const placed = orderView();
  const preparing = orderView({
    status: 'PREPARING',
    events: [event('PLACED', 'system'), at('PREPARING', 'admin', '2026-12-04T00:05:00.000Z')],
  });
  const region = (locale: Locale, first: OrderView, ...later: OrderView[]) =>
    /<p aria-live="polite"[^>]*>([^<]*)<\/p>/.exec(
      renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <MemoryRouter>
            <OrderUpdates first={first} later={later} />
          </MemoryRouter>
        </I18nProvider>,
      ),
    )?.[1];

  it('is a polite paragraph with no role, so the page keeps one status region', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <MemoryRouter>
          <OrderUpdates first={placed} later={[preparing]} />
        </MemoryRouter>
      </I18nProvider>,
    );
    expect(html).toContain('<p aria-live="polite" class="sr-only">Preparing</p>');
  });

  it('is empty on the first render', () => {
    expect([region('en', placed), region('en', preparing)]).toEqual(['', '']);
  });

  it('holds the later status word after the order renders again, in English and Vietnamese', () => {
    expect([region('en', placed, preparing), region('vi', placed, preparing)]).toEqual([
      'Preparing',
      'Đang chuẩn bị',
    ]);
  });
});
