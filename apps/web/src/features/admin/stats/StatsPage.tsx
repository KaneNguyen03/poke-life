import type { StatsQuery, StatsView as Stats } from '@poke-life/contracts';
import { ORDER_STATUSES } from '@poke-life/domain';
import { useQuery } from '@tanstack/react-query';
import type { SubmitEvent } from 'react';
import { useSearchParams } from 'react-router';
import { clientFor } from '../../../shared/api/browser.js';
import { formatKcal, formatVnd } from '../../../shared/i18n/format.js';
import { useI18n } from '../../../shared/i18n/i18n.js';
import type { Locale } from '../../../shared/i18n/messages.js';
import { cardClass } from '../../../shared/ui/classes.js';
import { buttonClass, Field, inputClass } from '../../../shared/ui/Field.js';
import { formText } from '../../auth/AuthForm.js';
import { errorMessageKey } from '../../auth/error-message.js';
import { useSession } from '../../auth/session.js';
import { ERROR_LINE, viewerOf } from '../../orders/OrderPlacedPage.js';
import { rangeOf, statsQuery } from './stats.js';

const SECTION = `${cardClass()} flex min-w-0 flex-col gap-4 p-5`;
const BAR_TRACK = 'h-2 w-full overflow-hidden rounded-full bg-surface-muted';
const MIN_CHART_DAYS = 30;

const formatDay = (day: string, locale: Locale) =>
  new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(day),
  );

function Bars({ rows }: { rows: { key: string; label: string; value: string; share: number }[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {rows.map(({ key, label, value, share }) => (
        <li key={key} className="flex flex-col gap-1">
          <p className="flex flex-wrap justify-between gap-x-3">
            <span>{label}</span>
            <span className="font-semibold tabular-nums">{value}</span>
          </p>
          <div aria-hidden="true" className={BAR_TRACK}>
            <div className="h-full rounded-full bg-brand" style={{ width: `${String(share)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function RevenueChart({ days }: { days: Stats['revenueByDay'] }) {
  const { t, locale } = useI18n();
  const peak = Math.max(1, ...days.map((day) => day.revenueVnd));
  return (
    <section className={SECTION}>
      <h3 className="text-xl">{t('admin.stats.revenueByDay')}</h3>
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${String(Math.max(days.length, MIN_CHART_DAYS) * 10)} 100`}
        preserveAspectRatio="none"
        className="h-40 w-full"
      >
        {days.map(({ day, revenueVnd }, index) => {
          const height = (revenueVnd / peak) * 100;
          return (
            <rect
              key={day}
              x={index * 10 + 1.5}
              y={100 - height}
              width={7}
              height={height}
              className="fill-brand"
            />
          );
        })}
      </svg>
      <p aria-hidden="true" className="flex justify-between gap-3 text-sm text-muted">
        <span>{formatDay(days[0]?.day ?? '', locale)}</span>
        <span>{formatDay(days.at(-1)?.day ?? '', locale)}</span>
      </p>
      <div className="sr-only">
        <table>
          <caption>{t('admin.stats.revenueByDay')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('admin.stats.day')}</th>
              <th scope="col">{t('admin.stats.revenue')}</th>
            </tr>
          </thead>
          <tbody>
            {days.map(({ day, revenueVnd }) => (
              <tr key={day}>
                <th scope="row">{formatDay(day, locale)}</th>
                <td>{formatVnd(revenueVnd, locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Ranked({
  title,
  rows,
  unit,
}: {
  title: string;
  rows: Stats['topProducts'];
  unit: 'sold' | 'portions';
}) {
  const { t, locale } = useI18n();
  const top = Math.max(1, ...rows.map((row) => row.count));
  return (
    <section className={SECTION}>
      <h3 className="text-xl">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">{t('admin.stats.noValue')}</p>
      ) : (
        <Bars
          rows={rows.map(({ id, nameEn, nameVi, count }) => ({
            key: id,
            label: locale === 'vi' ? nameVi : nameEn,
            value: t(count === 1 ? `admin.stats.${unit}.one` : `admin.stats.${unit}`, {
              count: new Intl.NumberFormat(locale).format(count),
            }),
            share: (count / top) * 100,
          }))}
        />
      )}
    </section>
  );
}

function StatsView({ stats, error }: { stats: Stats | undefined; error: unknown }) {
  const { t, locale } = useI18n();
  if (!stats)
    return error ? (
      <p role="alert" className={ERROR_LINE}>
        {t(errorMessageKey(error))}
      </p>
    ) : (
      <p role="status" className="text-muted">
        {t('admin.stats.loading')}
      </p>
    );
  const statuses = ORDER_STATUSES.map((status) => [status, stats.ordersByStatus[status]] as const);
  const orders = statuses.reduce((sum, [, count]) => sum + count, 0);
  if (orders === 0) return <p className="text-muted">{t('admin.stats.empty')}</p>;
  const most = Math.max(...statuses.map(([, count]) => count));
  const figures: [string, string][] = [
    [
      t('admin.stats.revenue'),
      formatVnd(
        stats.revenueByDay.reduce((sum, day) => sum + day.revenueVnd, 0),
        locale,
      ),
    ],
    [
      t('admin.stats.averageOrder'),
      stats.averageOrderVnd === null
        ? t('admin.stats.noValue')
        : formatVnd(stats.averageOrderVnd, locale),
    ],
    [
      t('admin.stats.averageBowl'),
      stats.averageBowlKcal === null
        ? t('admin.stats.noValue')
        : formatKcal(stats.averageBowlKcal, locale),
    ],
  ];
  return (
    <>
      <dl className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-3">
        {figures.map(([label, value]) => (
          <div key={label} className={`${cardClass()} flex flex-col gap-1 p-5`}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="font-display text-xl font-semibold wrap-anywhere tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted">{t('admin.stats.deliveredOnly')}</p>
      <RevenueChart days={stats.revenueByDay} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-3">
        <section className={SECTION}>
          <h3 className="text-xl">{t('admin.stats.byStatus')}</h3>
          <Bars
            rows={statuses.map(([status, count]) => ({
              key: status,
              label: t(`order.status.${status}`),
              value: new Intl.NumberFormat(locale).format(count),
              share: (count / most) * 100,
            }))}
          />
        </section>
        <Ranked title={t('admin.stats.topProducts')} rows={stats.topProducts} unit="sold" />
        <Ranked
          title={t('admin.stats.topIngredients')}
          rows={stats.topIngredients}
          unit="portions"
        />
      </div>
    </>
  );
}

function RangeForm({ range, onShow }: { range: StatsQuery; onShow: (range: StatsQuery) => void }) {
  const { t } = useI18n();
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onShow({ from: formText(form, 'from'), to: formText(form, 'to') });
  };
  return (
    <form
      key={`${range.from}/${range.to}`}
      onSubmit={submit}
      className="flex flex-wrap items-end gap-3"
    >
      {(['from', 'to'] as const).map((name) => (
        <div key={name} className="min-w-0 grow basis-40">
          <Field
            label={t(`admin.stats.${name}`)}
            name={name}
            type="date"
            required
            defaultValue={range[name]}
            className={`${inputClass} w-full min-w-0`}
          />
        </div>
      ))}
      <button type="submit" className={buttonClass()}>
        {t('admin.stats.show')}
      </button>
    </form>
  );
}

export function StatsScreen({
  range,
  stats,
  error,
  onShow,
}: {
  range: StatsQuery;
  stats: Stats | undefined;
  error: unknown;
  onShow: (range: StatsQuery) => void;
}) {
  const { t } = useI18n();
  return (
    <section className="flex flex-col gap-6 wrap-break-word">
      <h2 className="text-2xl">{t('admin.stats.title')}</h2>
      <RangeForm range={range} onShow={onShow} />
      <StatsView stats={stats} error={error} />
    </section>
  );
}

export function StatsPage() {
  const admin = clientFor('admin');
  const [params, setParams] = useSearchParams();
  const range = rangeOf(params, new Date());
  const stats = useQuery(statsQuery(admin, viewerOf(useSession(admin)), range));
  return (
    <StatsScreen
      range={range}
      stats={stats.data}
      error={stats.error}
      onShow={(next) => {
        if (next.from === range.from && next.to === range.to) void stats.refetch();
        else setParams(next);
      }}
    />
  );
}
