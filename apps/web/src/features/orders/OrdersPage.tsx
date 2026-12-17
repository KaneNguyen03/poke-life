import { orderSchema, type OrderView } from '@poke-life/contracts';
import { infiniteQueryOptions, useInfiniteQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { clientFor } from '../../shared/api/browser.js';
import type { ApiClient } from '../../shared/api/client.js';
import { formatDateTime, formatVnd } from '../../shared/i18n/format.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import { panelClass, priceClass, statusBadgeClass } from '../../shared/ui/classes.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { iconClass } from '../../shared/ui/Icon.js';
import { errorMessageKey } from '../auth/error-message.js';
import { useSession } from '../auth/session.js';
import { ERROR_LINE, retryOnlyServerErrors, viewerOf } from './OrderPlacedPage.js';
import { SignInFirst } from './SignInFirst.js';

const HISTORY_PAGE_SIZE = 20;

export function historyPath(cursor: number | undefined): string {
  const query = new URLSearchParams({ limit: String(HISTORY_PAGE_SIZE) });
  if (cursor !== undefined) query.set('cursor', String(cursor));
  return `/orders?${query.toString()}`;
}

export function nextCursor(page: readonly Pick<OrderView, 'number'>[]): number | undefined {
  return page.length < HISTORY_PAGE_SIZE ? undefined : page.at(-1)?.number;
}

export const historyQuery = (client: Pick<ApiClient, 'request'>, viewer: string) =>
  infiniteQueryOptions({
    queryKey: ['orders', viewer],
    queryFn: ({ pageParam }) => client.request(historyPath(pageParam), orderSchema.array()),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: nextCursor,
    retry: retryOnlyServerErrors,
  });

export function OrdersView({
  orders,
  hasMore,
  loadingMore,
  loadFailed,
  onLoadMore,
}: {
  orders: readonly OrderView[];
  hasMore: boolean;
  loadingMore: boolean;
  loadFailed: boolean;
  onLoadMore: () => void;
}) {
  const { t, locale } = useI18n();
  if (orders.length === 0)
    return (
      <div
        className={`${panelClass} flex max-w-(--container-prose) flex-col items-start gap-4 p-5 lg:p-7`}
      >
        <p data-testid="orders-empty">{t('orders.empty')}</p>
        <Link className={`${buttonClass()} ${iconClass('arrow', 'after')}`} to="/">
          {t('orders.toMenu')}
        </Link>
      </div>
    );
  return (
    <>
      <ul
        data-testid="orders"
        className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 lg:gap-5 xl:grid-cols-3"
      >
        {orders.map((order) => (
          <li
            key={order.id}
            data-order-id={order.id}
            data-status={order.status}
            className="flex flex-wrap content-start items-start justify-between gap-x-3 rounded-xl bg-surface px-5 pt-3 pb-5 shadow-(--shadow-md) lg:px-6"
          >
            <div className="flex min-w-0 flex-col">
              <Link
                data-field="number"
                className="inline-flex min-h-11 min-w-11 items-center self-start font-display text-xl font-semibold text-brand-strong underline-offset-4 can-hover:underline"
                to={`/orders/${order.id}`}
              >
                #{order.number}
              </Link>
              <time data-field="time" dateTime={order.createdAt} className="text-sm text-muted">
                {formatDateTime(order.createdAt, locale)}
              </time>
            </div>
            <span
              data-field="status"
              className={`${statusBadgeClass(order.status)} mt-2 whitespace-normal!`}
            >
              {t(`order.status.${order.status}`)}
            </span>
            <div className="mt-4 flex basis-full flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-4">
              <span data-field="total" className={priceClass('lg')}>
                {formatVnd(order.totalVnd, locale)}
              </span>
              <span data-field="payment-status" className="text-sm text-muted">
                {t(`order.paymentStatus.${order.paymentStatus}`)}
              </span>
              {order.status === 'AWAITING_PAYMENT' ? (
                <Link className={`${buttonClass('quiet')} ml-auto`} to={`/pay/${order.id}`}>
                  {t('orderPlaced.toPay')}
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      {hasMore ? (
        <button
          type="button"
          data-action="load-more"
          className={`${buttonClass('quiet')} self-start`}
          disabled={loadingMore}
          onClick={onLoadMore}
        >
          {t('orders.loadMore')}
        </button>
      ) : null}
      {loadFailed ? (
        <p role="alert" className={ERROR_LINE}>
          {t('errors.generic')}
        </p>
      ) : null}
    </>
  );
}

function History({ viewer }: { viewer: string }) {
  const { t } = useI18n();
  const history = useInfiniteQuery(historyQuery(clientFor('customer'), viewer));
  if (!history.data)
    return history.isError ? (
      <p role="alert" className="text-muted">
        {t(errorMessageKey(history.error))}
      </p>
    ) : (
      <p role="status" className="min-h-svh text-muted">
        {t('orders.loading')}
      </p>
    );
  return (
    <OrdersView
      orders={history.data.pages.flat()}
      hasMore={history.hasNextPage}
      loadingMore={history.isFetchingNextPage}
      loadFailed={history.isFetchNextPageError}
      onLoadMore={() => {
        void history.fetchNextPage();
      }}
    />
  );
}

export function OrdersPage() {
  const { t } = useI18n();
  const session = useSession(clientFor('customer'));
  return (
    <section className="flex flex-col gap-6 wrap-break-word">
      <h1>{t('orders.title')}</h1>
      {session.status === 'signed-in' ? (
        <History key={viewerOf(session)} viewer={viewerOf(session)} />
      ) : (
        <SignInFirst session={session} intro="orders.signInIntro" />
      )}
    </section>
  );
}
