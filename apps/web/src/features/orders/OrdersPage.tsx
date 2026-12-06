import { orderSchema, type OrderView } from '@poke-life/contracts';
import { infiniteQueryOptions, useInfiniteQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { clientFor } from '../../shared/api/browser.js';
import type { ApiClient } from '../../shared/api/client.js';
import { formatDateTime, formatVnd } from '../../shared/i18n/format.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { errorMessageKey } from '../auth/error-message.js';
import { useSession } from '../auth/session.js';
import { retryOnlyServerErrors, viewerOf } from './OrderPlacedPage.js';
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
      <div className="flex flex-wrap items-center gap-3">
        <p data-testid="orders-empty" className="text-muted">
          {t('orders.empty')}
        </p>
        <Link className={buttonClass()} to="/">
          {t('orders.toMenu')}
        </Link>
      </div>
    );
  return (
    <>
      <ul data-testid="orders" className="flex flex-col divide-y divide-line">
        {orders.map((order) => (
          <li
            key={order.id}
            data-order-id={order.id}
            data-status={order.status}
            className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3"
          >
            <Link
              data-field="number"
              className="font-semibold text-brand-strong underline"
              to={`/orders/${order.id}`}
            >
              #{order.number}
            </Link>
            <time data-field="time" dateTime={order.createdAt} className="text-sm text-muted">
              {formatDateTime(order.createdAt, locale)}
            </time>
            <span data-field="status">{t(`order.status.${order.status}`)}</span>
            <span data-field="total">{formatVnd(order.totalVnd, locale)}</span>
            <span data-field="payment-status" className="text-sm text-muted">
              {t(`order.paymentStatus.${order.paymentStatus}`)}
            </span>
            {order.status === 'AWAITING_PAYMENT' ? (
              <Link className={buttonClass()} to={`/pay/${order.id}`}>
                {t('orderPlaced.toPay')}
              </Link>
            ) : null}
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
        <p role="alert" className="text-sm text-danger">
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
      <p role="status" className="text-muted">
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
    <section className="flex flex-col gap-4">
      <h1 className="text-4xl font-semibold tracking-tight">{t('orders.title')}</h1>
      {session.status === 'signed-in' ? (
        <History key={viewerOf(session)} viewer={viewerOf(session)} />
      ) : (
        <SignInFirst session={session} intro="orders.signInIntro" />
      )}
    </section>
  );
}
