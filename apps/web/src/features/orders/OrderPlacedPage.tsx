import { orderSchema, type OrderView } from '@poke-life/contracts';
import { queryOptions, useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { ApiError } from '../../shared/api/api-error.js';
import { clientFor } from '../../shared/api/browser.js';
import type { ApiClient, SessionState } from '../../shared/api/client.js';
import { formatKcal, formatVnd } from '../../shared/i18n/format.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import type { MessageKey } from '../../shared/i18n/messages.js';
import { cardClass } from '../../shared/ui/classes.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { iconClass } from '../../shared/ui/Icon.js';
import { errorMessageKey } from '../auth/error-message.js';
import { useSession } from '../auth/session.js';
import { DemoEntry } from './SignInFirst.js';

export function viewerOf(session: SessionState): string {
  return session.status === 'signed-in' ? session.user.id : session.status;
}

export const retryOnlyServerErrors = (failures: number, error: unknown) =>
  failures < 3 && !(error instanceof ApiError && error.status < 500);

export const orderQuery = (client: Pick<ApiClient, 'request'>, viewer: string, orderId: string) =>
  queryOptions({
    queryKey: ['order', viewer, orderId],
    queryFn: () => client.request(`/orders/${encodeURIComponent(orderId)}`, orderSchema),
    enabled: viewer !== 'unknown',
    retry: retryOnlyServerErrors,
  });

export function isOrderMissing(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.code === 'VALIDATION_FAILED');
}

function orderErrorKey(error: unknown): MessageKey {
  return isOrderMissing(error) ? 'order.notFound' : errorMessageKey(error);
}

export const ERROR_LINE = `${iconClass('info')} flex items-start gap-1.5 text-sm text-danger`;

export function OrderPending({ error }: { error: unknown }) {
  const { t } = useI18n();
  return (
    <section className="flex flex-col gap-4 wrap-break-word">
      <h1>{t('order.heading')}</h1>
      {error ? (
        <p role="alert" data-testid="order-error" className="text-muted">
          {t(orderErrorKey(error))}
        </p>
      ) : (
        <p role="status" className="text-muted">
          {t('order.loading')}
        </p>
      )}
    </section>
  );
}

function PlacedDetail({
  term,
  field,
  children,
}: {
  term: string;
  field: string;
  children: ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-muted">{term}</dt>
      <dd data-field={field} className="mt-0.75">
        {children}
      </dd>
    </div>
  );
}

export function OrderPlacedView({ order }: { order: OrderView }) {
  const { t, locale } = useI18n();
  const toOrder = (
    <Link
      className={`${buttonClass('quiet')} ${iconClass('arrow', 'after')}`}
      to={`/orders/${order.id}`}
    >
      {t('orderPlaced.toOrder')}
    </Link>
  );
  return (
    <section
      data-testid="order-placed"
      data-order-id={order.id}
      data-status={order.status}
      className="flex flex-col items-start gap-6 wrap-break-word"
    >
      {order.status === 'CANCELLED' ? (
        <>
          <h1>{t('orderPlaced.cancelled')}</h1>
          {toOrder}
        </>
      ) : order.status === 'AWAITING_PAYMENT' ? (
        <>
          <h1>{t('orderPlaced.awaitingPayment')}</h1>
          <div className="flex flex-wrap gap-3">
            <Link className={buttonClass()} to={`/pay/${order.id}`}>
              {t('orderPlaced.toPay')}
            </Link>
            {toOrder}
          </div>
        </>
      ) : (
        <>
          <span
            aria-hidden="true"
            className={`${iconClass('check')} grid size-14 place-items-center rounded-full bg-brand-soft text-brand-strong before:size-7`}
          />
          <h1 className="-mt-2">{t('orderPlaced.title')}</h1>
          <dl
            className={`${cardClass()} grid w-full max-w-(--container-prose) grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-x-6 gap-y-4 p-5 lg:p-7`}
          >
            <PlacedDetail term={t('orderPlaced.number')} field="number">
              #{order.number}
            </PlacedDetail>
            <PlacedDetail term={t('checkout.total')} field="total">
              {formatVnd(order.totalVnd, locale)}
            </PlacedDetail>
            <PlacedDetail term={t('checkout.kcal')} field="kcal">
              {formatKcal(order.totalKcal, locale)}
            </PlacedDetail>
            <PlacedDetail term={t('checkout.payment')} field="payment">
              {t(`payment.${order.paymentMethod}`)}
            </PlacedDetail>
          </dl>
          {toOrder}
        </>
      )}
    </section>
  );
}

export function OrderPlacedPage() {
  const { orderId = '' } = useParams();
  const customer = clientFor('customer');
  const session = useSession(customer);
  const order = useQuery(orderQuery(customer, viewerOf(session), orderId));
  return <OrderPlacedScreen session={session} order={order.data} error={order.error} />;
}

export function OrderPlacedScreen({
  session,
  order,
  error,
}: {
  session: SessionState;
  order: OrderView | undefined;
  error: unknown;
}) {
  return (
    <>
      {order ? <OrderPlacedView order={order} /> : <OrderPending error={error} />}
      <DemoEntry session={session} />
    </>
  );
}
