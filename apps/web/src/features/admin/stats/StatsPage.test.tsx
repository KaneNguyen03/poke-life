import type { StatsView } from '@poke-life/contracts';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../../shared/api/api-error.js';
import { I18nProvider } from '../../../shared/i18n/i18n.js';
import type { Locale } from '../../../shared/i18n/messages.js';
import { solidActions } from '../../checkout/test-orders.js';
import { StatsScreen } from './StatsPage.js';

const NBSP = '\u00a0';
const RANGE = { from: '2026-12-01', to: '2026-12-03' };
const STATS: StatsView = {
  revenueByDay: [
    { day: '2026-12-01', revenueVnd: 115_000 },
    { day: '2026-12-02', revenueVnd: 0 },
    { day: '2026-12-03', revenueVnd: 230_000 },
  ],
  ordersByStatus: {
    CANCELLED: 1,
    DELIVERED: 3,
    OUT_FOR_DELIVERY: 0,
    PREPARING: 0,
    PLACED: 1,
    AWAITING_PAYMENT: 0,
  },
  averageOrderVnd: 115_000,
  topProducts: [
    {
      id: '00000000-0000-4000-8000-000000000001',
      nameEn: 'Miso soup',
      nameVi: 'Súp miso',
      count: 3,
    },
    {
      id: '00000000-0000-4000-8000-000000000002',
      nameEn: 'Vegetable gyoza',
      nameVi: 'Há cảo chay',
      count: 1,
    },
  ],
  topIngredients: [
    { id: '00000000-0000-4000-8000-000000000003', nameEn: 'Salmon', nameVi: 'Cá hồi', count: 4 },
    { id: '00000000-0000-4000-8000-000000000004', nameEn: 'Shoyu', nameVi: 'Shoyu', count: 1 },
  ],
  averageBowlKcal: 645,
};
const EMPTY: StatsView = {
  ...STATS,
  revenueByDay: STATS.revenueByDay.map(({ day }) => ({ day, revenueVnd: 0 })),
  ordersByStatus: {
    AWAITING_PAYMENT: 0,
    PLACED: 0,
    PREPARING: 0,
    OUT_FOR_DELIVERY: 0,
    DELIVERED: 0,
    CANCELLED: 0,
  },
  averageOrderVnd: null,
  topProducts: [],
  topIngredients: [],
  averageBowlKcal: null,
};

const render = ({
  stats,
  error,
  range = RANGE,
  locale = 'en',
}: {
  stats?: StatsView;
  error?: unknown;
  range?: { from: string; to: string };
  locale?: Locale;
}) =>
  renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>
      <StatsScreen range={range} stats={stats} error={error} onShow={() => undefined} />
    </I18nProvider>,
  );

const STATES = {
  loading: render({}),
  'with data': render({ stats: STATS }),
  'empty range': render({ stats: EMPTY }),
  error: render({ error: new ApiError(500, 'INTERNAL') }),
};
const figures = (html: string) =>
  [...html.matchAll(/<dt[^>]*>([^<]*)<\/dt><dd[^>]*>([^<]*)<\/dd>/g)].map(
    ([, label = '', value = '']) => `${label}: ${value}`,
  );
const rows = (html: string, heading: string) => {
  const section = new RegExp(`<h3[^>]*>${heading}</h3>(.*?)</section>`, 's').exec(html)?.[1] ?? '';
  return [...section.matchAll(/<span>([^<]*)<\/span><span[^>]*>([^<]*)<\/span>/g)].map(
    ([, label = '', value = '']) => `${label} ${value}`,
  );
};

describe('the statistics dashboard (design §7.3)', () => {
  it('keeps one main action, "Show", in each state: loading, with data, an empty range and an error', () => {
    expect(Object.values(STATES).map(solidActions)).toEqual([
      ['Show'],
      ['Show'],
      ['Show'],
      ['Show'],
    ]);
  });

  it('says what each state is: loading, no orders, and an error that keeps the API’s message', () => {
    expect(STATES.loading).toMatch(/<p role="status"[^>]*>Loading the statistics…<\/p>/);
    expect(STATES['empty range']).toContain('No orders between these dates.');
    expect(STATES['empty range']).not.toContain('<svg');
    expect(STATES.error).toMatch(/<p role="alert"[^>]*>Something went wrong. Try again.<\/p>/);
  });

  it('keeps a refused range in the form under the API’s message', () => {
    const html = render({
      range: { from: '2026-12-03', to: '2026-12-01' },
      error: new ApiError(400, 'VALIDATION_FAILED'),
    });
    expect(html).toMatch(/<p role="alert"[^>]*>Check the fields and try again.<\/p>/);
    expect(
      [...html.matchAll(/<input [^>]*name="(from|to)"[^>]*value="([^"]*)"/g)].map(
        ([, name = '', value = '']) => `${name}=${value}`,
      ),
    ).toEqual(['from=2026-12-03', 'to=2026-12-01']);
  });

  it('shows the range’s revenue, its average order and its average custom bowl, in each language', () => {
    expect(figures(STATES['with data'])).toEqual([
      `Revenue: 345,000${NBSP}₫`,
      `Average order: 115,000${NBSP}₫`,
      `Average custom bowl: 645${NBSP}kcal`,
    ]);
    expect(figures(render({ stats: STATS, locale: 'vi' }))).toEqual([
      `Doanh thu: 345.000${NBSP}₫`,
      `Giá trị đơn trung bình: 115.000${NBSP}₫`,
      `Bát tự chọn trung bình: 645${NBSP}kcal`,
    ]);
    expect(
      figures(render({ stats: { ...STATS, averageOrderVnd: null, averageBowlKcal: null } })),
    ).toEqual([
      `Revenue: 345,000${NBSP}₫`,
      'Average order: None yet',
      'Average custom bowl: None yet',
    ]);
  });

  it('lists every status in the order of the state machine, the top products and ingredients by name, and says when a list is empty', () => {
    expect(rows(STATES['with data'], 'Orders by status')).toEqual([
      'Awaiting payment 0',
      'Placed 1',
      'Preparing 0',
      'Out for delivery 0',
      'Delivered 3',
      'Cancelled 1',
    ]);
    expect(rows(STATES['with data'], 'Top 5 menu items')).toEqual([
      'Miso soup 3 sold',
      'Vegetable gyoza 1 sold',
    ]);
    const vi = render({ stats: STATS, locale: 'vi' });
    expect(rows(vi, '5 món bán chạy nhất')).toEqual(['Súp miso Đã bán 3', 'Há cảo chay Đã bán 1']);
    expect(rows(STATES['with data'], 'Top 5 custom-bowl ingredients')).toEqual([
      'Salmon 4 portions',
      'Shoyu 1 portion',
    ]);
    expect(rows(vi, '5 nguyên liệu được chọn nhiều nhất')).toEqual([
      'Cá hồi 4 phần',
      'Shoyu 1 phần',
    ]);
    const noProducts = render({ stats: { ...STATS, topProducts: [] } });
    expect(noProducts).toMatch(/<h3[^>]*>Top 5 menu items<\/h3><p[^>]*>None yet<\/p>/);
  });

  it('draws revenue per day as bars scaled to the best day, at least 30 days wide, hidden from assistive technology, with a table that reads the same figures', () => {
    const html = STATES['with data'];
    expect(html).toMatch(/<svg aria-hidden="true" viewBox="0 0 300 100"/);
    expect([...html.matchAll(/<rect [^>]*height="([^"]*)"/g)].map(([, h]) => Number(h))).toEqual([
      50, 0, 100,
    ]);
    const table = /<div class="sr-only"><table>(.*?)<\/table><\/div>/s.exec(html)?.[1] ?? '';
    expect(table).toContain('<caption>Revenue per day</caption>');
    expect(
      [...table.matchAll(/<th scope="row">([^<]*)<\/th><td>([^<]*)<\/td>/g)].map(
        ([, day = '', vnd = '']) => `${day} ${vnd}`,
      ),
    ).toEqual([`Dec 1 115,000${NBSP}₫`, `Dec 2 0${NBSP}₫`, `Dec 3 230,000${NBSP}₫`]);
  });

  it('lets long figures and the date fields shrink on a narrow phone, so the page never scrolls sideways', () => {
    const html = STATES['with data'];
    expect(/<dd class="([^"]*)"/.exec(html)?.[1]?.split(' ')).toContain('wrap-anywhere');
    for (const [, classes = ''] of html.matchAll(/<input [^>]*class="([^"]*)"/g))
      expect(classes.split(' ')).toEqual(expect.arrayContaining(['w-full', 'min-w-0']));
  });
});
