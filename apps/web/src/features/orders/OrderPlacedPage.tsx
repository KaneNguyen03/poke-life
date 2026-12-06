import { orderSchema, type OrderView } from '@poke-life/contracts';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { ApiError } from '../../shared/api/api-error.js';
import { clientFor } from '../../shared/api/browser.js';
import type { ApiClient, SessionState } from '../../shared/api/client.js';
import { formatKcal, formatVnd } from '../../shared/i18n/format.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import type { MessageKey } from '../../shared/i18n/messages.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { errorMessageKey } from '../auth/error-message.js';
import { useSession } from '../auth/session.js';
import { DemoPanel } from '../demo/DemoPanel.js';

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

export function OrderPending({ error }: { error: unknown }) {
  const { t } = useI18n();
  return error ? (
    <p role="alert" data-testid="order-error" className="text-muted">
      {t(orderErrorKey(error))}
    </p>
  ) : (
    <p role="status" className="text-muted">
      {t('order.loading')}
    </p>
  );
}

export function OrderPlacedView({ order }: { order: OrderView }) {
  const { t, locale } = useI18n();
  return (
    <section
      data-testid="order-placed"
      data-order-id={order.id}
      data-status={order.status}
      className="flex flex-col items-start gap-4"
    >
      {order.status === 'CANCELLED' ? (
        <h1 className="text-3xl font-semibold">{t('orderPlaced.cancelled')}</h1>
      ) : order.status === 'AWAITING_PAYMENT' ? (
        <>
          <h1 className="text-3xl font-semibold">{t('orderPlaced.awaitingPayment')}</h1>
          <Link className={buttonClass()} to={`/pay/${order.id}`}>
            {t('orderPlaced.toPay')}
          </Link>
        </>
      ) : (
        <>
          <h1 className="text-4xl font-semibold tracking-tight">{t('orderPlaced.title')}</h1>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="text-muted">{t('orderPlaced.number')}</dt>
            <dd data-field="number">#{order.number}</dd>
            <dt className="text-muted">{t('checkout.total')}</dt>
            <dd data-field="total">{formatVnd(order.totalVnd, locale)}</dd>
            <dt className="text-muted">{t('checkout.kcal')}</dt>
            <dd data-field="kcal">{formatKcal(order.totalKcal, locale)}</dd>
            <dt className="text-muted">{t('checkout.payment')}</dt>
            <dd data-field="payment">{t(`payment.${order.paymentMethod}`)}</dd>
          </dl>
        </>
      )}
      <Link className="font-semibold text-brand-strong underline" to={`/orders/${order.id}`}>
        {t('orderPlaced.toOrder')}
      </Link>
    </section>
  );
}

export function OrderPlacedPage() {
  const { orderId = '' } = useParams();
  const customer = clientFor('customer');
  const session = useSession(customer);
  const order = useQuery(orderQuery(customer, viewerOf(session), orderId));
  return (
    <>
      {order.data ? <OrderPlacedView order={order.data} /> : <OrderPending error={order.error} />}
      <DemoPanel session={session} />
    </>
  );
}
