import type { OrderView } from '@poke-life/contracts';
import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Parser } from '../../../shared/api/client.js';
import { I18nProvider } from '../../../shared/i18n/i18n.js';
import type { Locale } from '../../../shared/i18n/messages.js';
import { orderView, solidActions } from '../../checkout/test-orders.js';
import { boardQuery, type BoardState, type Move } from './board-live.js';
import { adminMoves, BoardView, reasonFrom } from './OrdersBoard.js';

const STATUSES = ['PLACED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'] as const;

const card = (status: OrderView['status'], number: number) =>
  orderView({
    id: `00000000-0000-4000-8000-0000000009${String(number).padStart(2, '0')}`,
    number,
    status,
    lines: [
      {
        id: `00000000-0000-4000-8000-000000000a${String(number).padStart(2, '0')}`,
        kind: 'PRODUCT',
        productId: '00000000-0000-4000-8000-000000000b01',
        nameEn: 'Miso soup',
        nameVi: 'Súp miso',
        unitPriceVnd: 25000,
        unitKcal: 80,
        quantity: 2,
        ingredients: [],
      },
    ],
  });

const render = (
  board: readonly (readonly OrderView[])[] | undefined,
  {
    error = null,
    locale = 'en',
    stale = false,
    moving = [],
    failures = {},
  }: {
    error?: unknown;
    locale?: Locale;
    stale?: boolean;
    moving?: string[];
    failures?: BoardState['failures'];
  } = {},
) =>
  renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>
      <BoardView
        board={board}
        error={error}
        stale={stale}
        state={{ moving, failures, focus: null }}
        onMove={() => Promise.resolve()}
        onFocused={() => undefined}
      />
    </I18nProvider>,
  ).replaceAll('<!-- -->', '');

const oneOf = (status: OrderView['status']) =>
  STATUSES.map((column) => (column === status ? [card(status, 7)] : []));

const cardOf = (html: string) => /<li data-order-id="[^"]*"[^>]*>.*<\/li>/s.exec(html)?.[0] ?? '';
const buttons = (html: string) =>
  [
    ...cardOf(html)
      .replace(/<dialog.*<\/dialog>/s, '')
      .matchAll(/<button[^>]*type="button"[^>]*>([^<]*)<\/button>/g),
  ].map(([, label]) => label);

describe('the orders board', () => {
  it('a PLACED card shows exactly "Start preparing" and "Cancel"', () => {
    expect(buttons(render(oneOf('PLACED')))).toEqual(['Start preparing', 'Cancel']);
  });

  it('offers only the legal next statuses on each card, and none once delivered or cancelled', () => {
    expect(STATUSES.map((status) => buttons(render(oneOf(status))))).toEqual([
      ['Start preparing', 'Cancel'],
      ['Send out for delivery', 'Cancel'],
      ['Mark delivered', 'Cancel'],
      [],
      [],
    ]);
    expect(adminMoves('AWAITING_PAYMENT')).toEqual([]);
  });

  it('labels the moves in Vietnamese', () => {
    expect(buttons(render(oneOf('PLACED'), { locale: 'vi' }))).toEqual(['Bắt đầu chuẩn bị', 'Hủy']);
  });

  it('asks before every cancel, and an OUT_FOR_DELIVERY cancel needs a reason: its dialog alone requires one, and a blank reason is refused', () => {
    const asks = (status: OrderView['status']) => {
      const html = cardOf(render(oneOf(status)));
      const field = /<dialog[^>]*>.*<label[^>]*>([^<]*)<\/label><input([^>]*)>/s.exec(html);
      return {
        opensDialog: /aria-haspopup="dialog"[^>]*>Cancel</.test(html),
        label: field?.[1],
        required: field?.[2]?.includes('required=""'),
      };
    };
    expect([asks('PLACED'), asks('PREPARING'), asks('OUT_FOR_DELIVERY')]).toEqual([
      { opensDialog: true, label: 'Reason (optional)', required: false },
      { opensDialog: true, label: 'Reason (optional)', required: false },
      { opensDialog: true, label: 'Reason', required: true },
    ]);
    const form = (reason: string) => {
      const data = new FormData();
      data.set('reason', reason);
      return data;
    };
    expect([form(''), form('   '), form(' The rider fell ill ')].map(reasonFrom)).toEqual([
      null,
      null,
      'The rider fell ill',
    ]);
  });

  it('puts each order in its status column, with its number, time, lines, total and a badge that wraps', () => {
    const html = render(oneOf('OUT_FOR_DELIVERY'));
    expect(
      [...html.matchAll(/<section data-status="(\w+)"[^>]*><h3[^>]*>([^<]*)</g)].map(
        ([, status, title]) => `${status ?? ''} ${title ?? ''}`,
      ),
    ).toEqual([
      'PLACED Placed',
      'PREPARING Preparing',
      'OUT_FOR_DELIVERY Out for delivery',
      'DELIVERED Delivered',
      'CANCELLED Cancelled',
    ]);
    expect(html.match(/No orders/g)).toHaveLength(4);
    const shown = cardOf(html);
    expect(shown).toContain('>#7</h4>');
    expect(shown).toContain('<time dateTime="2026-12-04T00:00:00.000Z"');
    expect(shown).toContain('<li>Miso soup × 2</li>');
    expect(shown).toContain('>115,000\u00a0₫</p>');
    const badge = /<span data-field="status" class="([^"]*)">Out for delivery</.exec(shown)?.[1];
    expect(badge?.split(' ')).toContain('whitespace-normal');
    expect(badge?.split(' ')).not.toContain('whitespace-nowrap');
  });

  it('says it is loading, and shows a failed load as an alert', () => {
    expect(render(undefined)).toContain('role="status" class="text-muted">Loading the orders…<');
    expect(render(undefined, { error: new Error('offline') })).toMatch(
      /role="alert"[^>]*>Something went wrong\. Try again\.</,
    );
  });

  it('asks the API for each column by its status', async () => {
    const asked: string[] = [];
    const client = {
      request: <T,>(path: string, parser: Parser<T>) => {
        asked.push(path);
        return Promise.resolve(parser.parse([]));
      },
    };
    const query = boardQuery(client, 'admin');
    await query.queryFn?.({} as never);
    expect(asked).toEqual(STATUSES.map((status) => `/admin/orders?status=${status}`));
  });
});

type Node = ReactElement<{
  children?: unknown;
  order?: OrderView;
  onClick?: () => void;
  onConfirm?: (reason?: string) => void;
}>;

const nodes = (node: unknown): Node[] =>
  Array.isArray(node)
    ? node.flatMap(nodes)
    : isValidElement<Node['props']>(node)
      ? [node, ...nodes(node.props.children)]
      : [];

function cardTree(order: OrderView, onMove: Move): Node[] {
  let tree: Node[] = [];
  function Probe() {
    const view = BoardView({
      board: STATUSES.map((column) => (column === order.status ? [order] : [])),
      error: null,
      stale: false,
      state: { moving: [], failures: {}, focus: null },
      onMove,
      onFocused: () => undefined,
    });
    const shown = nodes(view).find((node) => node.props.order?.id === order.id);
    if (shown && typeof shown.type === 'function')
      tree = nodes((shown.type as (props: Node['props']) => ReactNode)(shown.props));
    return null;
  }
  renderToStaticMarkup(
    <I18nProvider initialLocale="en">
      <Probe />
    </I18nProvider>,
  );
  return tree;
}

describe("a card's requests", () => {
  it('sends a move from its button, and a cancel with the reason typed in its dialog', () => {
    const calls: unknown[][] = [];
    const onMove: Move = (...move) => {
      calls.push(move);
      return Promise.resolve();
    };
    const order = card('OUT_FOR_DELIVERY', 7);
    const tree = cardTree(order, onMove);
    tree
      .find((node) => node.type === 'button' && node.props.children === 'Mark delivered')
      ?.props.onClick?.();
    tree.find((node) => node.props.onConfirm)?.props.onConfirm?.('The rider fell ill');
    expect(calls).toEqual([
      [order, 'DELIVERED'],
      [order, 'CANCELLED', 'The rider fell ill'],
    ]);
  });

  it('sends nothing when Cancel is pressed on a Placed or Preparing card: it only opens the dialog', () => {
    const calls: unknown[][] = [];
    const onMove: Move = (...move) => {
      calls.push(move);
      return Promise.resolve();
    };
    for (const status of ['PLACED', 'PREPARING'] as const)
      cardTree(card(status, 7), onMove)
        .find((node) => node.type === 'button' && node.props.children === 'Cancel')
        ?.props.onClick?.();
    expect(calls).toEqual([]);
  });

  it("disables a card's buttons while its move is in flight, and only that card's", () => {
    const moving = card('PLACED', 1);
    const html = render(
      STATUSES.map((status, index) => [card(status, index + 1)]),
      { moving: [moving.id] },
    );
    const disabled = html
      .split('<li data-order-id="')
      .slice(1)
      .map((row) => [
        row.slice(34, 36),
        [...row.matchAll(/<button type="button" aria-describedby[^>]*>/g)].map(([button]) =>
          button.includes('disabled=""'),
        ),
      ]);
    expect(disabled.filter(([, buttons]) => (buttons as boolean[]).length > 0)).toEqual([
      ['01', [true, true]],
      ['02', [false, false]],
      ['03', [false, false]],
    ]);
  });

  it('names its dialog after the order it cancels', () => {
    const dialog = /<dialog aria-labelledby="([^"]*)"[^>]*>.*?<h2 id="([^"]*)"[^>]*>([^<]*)</s.exec(
      render(oneOf('PLACED')),
    );
    expect([dialog?.[1] === dialog?.[2], dialog?.[3]]).toEqual([true, 'Cancel order #7?']);
  });
});

describe('large text on a narrow phone', () => {
  it("lets a card's badge and buttons break inside a long word, and the dialog's buttons take the full width below 400 px", () => {
    const html = cardOf(render(oneOf('PREPARING')));
    const classes = (pattern: RegExp) =>
      [...html.matchAll(pattern)].map(([, list = '']) => list.split(' '));
    const dialogButtons = classes(/<dialog.*?<button type="(?:submit|button)" class="([^"]*)"/gs);
    expect([
      classes(/<span data-field="status" class="([^"]*)"/g).every((list) =>
        list.includes('wrap-anywhere'),
      ),
      classes(/<button type="button" aria-describedby[^>]*class="([^"]*)"/g).map((list) =>
        list.includes('wrap-anywhere'),
      ),
      [...html.matchAll(/<form[^>]*>.*?<\/form>/gs)]
        .flatMap(([form]) => [...form.matchAll(/<button [^>]*class="([^"]*)"/g)])
        .map(([, list = '']) => list.split(' ').includes('max-[400px]:w-full')),
      dialogButtons.length > 0,
    ]).toEqual([true, [true, true], [true, true], true]);
  });
});

describe('a board that is out of date', () => {
  it('says so above the columns while stale, in English and Vietnamese, and not otherwise', () => {
    const line = (html: string) =>
      /^<p role="alert"[^>]*>([^<]*)<\/p><div class="grid/.exec(html)?.[1];
    expect([
      line(render(oneOf('PLACED'), { stale: true })),
      line(render(oneOf('PLACED'), { stale: true, locale: 'vi' })),
      line(render(oneOf('PLACED'))),
    ]).toEqual([
      'This board may be out of date. It reconnects and updates by itself.',
      'Bảng này có thể chưa được cập nhật. Bảng sẽ tự kết nối lại và cập nhật.',
      undefined,
    ]);
  });

  it("shows a refused move's message on that order's card, wherever it now is", () => {
    const moved = card('PREPARING', 7);
    const html = render(oneOf('PREPARING'), {
      failures: { [moved.id]: 'admin.orders.movedMeanwhile' },
    });
    expect(/role="alert"[^>]*>([^<]*)</.exec(cardOf(html))?.[1]).toBe(
      'This order moved meanwhile: the board shows where it is now.',
    );
  });
});

describe('the one main action of each board state (design §7.4.1)', () => {
  it('is none: empty, with an order in every column, and with the reason dialog open', () => {
    const empty = render(STATUSES.map(() => []));
    const full = render(STATUSES.map((status, index) => [card(status, index + 1)]));
    const dialog = /<dialog[^>]*>.*<\/dialog>/s.exec(render(oneOf('OUT_FOR_DELIVERY')))?.[0] ?? '';
    expect([solidActions(empty), solidActions(full), solidActions(dialog)]).toEqual([[], [], []]);
    expect(dialog).toMatch(/<button type="submit" class="[^"]*text-danger[^"]*">Cancel order</);
    expect(dialog).toMatch(/<button type="button" class="[^"]*border-line-strong[^"]*">Keep it</);
    expect(cardOf(render(oneOf('PLACED')))).toMatch(
      /<button type="button" aria-describedby="[^"]*" aria-haspopup="dialog" class="[^"]*text-danger[^"]*">Cancel</,
    );
  });
});
