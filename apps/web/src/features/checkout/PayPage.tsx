import {
  orderSchema,
  simulatePaymentBodySchema,
  type OrderView,
  type SimulatePaymentBody,
} from '@poke-life/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { clientFor } from '../../shared/api/browser.js';
import { formatVnd } from '../../shared/i18n/format.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import type { MessageKey } from '../../shared/i18n/messages.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { useSession } from '../auth/session.js';
import { useCart } from '../cart/cart-store.js';
import { OrderPending, orderQuery, viewerOf } from '../orders/OrderPlacedPage.js';
import { destinationOf } from './attempts.js';
import { afterPayRefetch, payStateOf, simulateFailureOf } from './pay-state.js';

type SimulateOutcome = SimulatePaymentBody['outcome'];

export function PayView({
  order,
  busy,
  notice,
  onSimulate,
}: {
  order: OrderView;
  busy: boolean;
  notice: MessageKey | null;
  onSimulate: (outcome: SimulateOutcome) => void;
}) {
  const { t, locale } = useI18n();
  const state = payStateOf(order);
  return (
    <section data-testid="pay" data-state={state} className="flex flex-col items-start gap-4">
      <h1 className="text-4xl font-semibold tracking-tight">{t('pay.title')}</h1>
      {state === 'payable' ? (
        <>
          <p className="max-w-prose text-muted">{t('pay.intro')}</p>
          <p className="flex items-baseline gap-3 text-lg">
            {t('pay.amount')}
            <span data-testid="pay-amount" className="text-2xl font-semibold">
              {formatVnd(order.totalVnd, locale)}
            </span>
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              data-action="pay"
              className={buttonClass()}
              disabled={busy}
              onClick={() => {
                onSimulate('succeed');
              }}
            >
              {t('pay.pay')}
            </button>
            <button
              type="button"
              data-action="decline"
              className={buttonClass('quiet')}
              disabled={busy}
              onClick={() => {
                onSimulate('decline');
              }}
            >
              {t('pay.decline')}
            </button>
          </div>
        </>
      ) : (
        <p role="status" data-field="state">
          {t(`pay.state.${state}`)}
        </p>
      )}
      {state === 'paid' || state === 'cash' ? (
        <Link className={buttonClass()} to={`/order-placed/${order.id}`}>
          {t('pay.toOrder')}
        </Link>
      ) : null}
      {state === 'declined' || state === 'expired' || state === 'cancelled' ? (
        <Link className={buttonClass()} to="/checkout">
          {t('pay.tryAgain')}
        </Link>
      ) : null}
      {notice ? (
        <p role="alert" className="text-sm text-danger">
          {t(notice)}
        </p>
      ) : null}
    </section>
  );
}

export function PayPage() {
  const { orderId = '' } = useParams();
  const customer = clientFor('customer');
  const session = useSession(customer);
  const query = orderQuery(customer, viewerOf(session), orderId);
  const order = useQuery(query);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<MessageKey | null>(null);

  const simulate = async (outcome: SimulateOutcome) => {
    setBusy(true);
    setNotice(null);
    try {
      const answer = await customer.request(
        `/payments/${encodeURIComponent(orderId)}/simulate`,
        orderSchema,
        { method: 'POST', body: JSON.stringify(simulatePaymentBodySchema.parse({ outcome })) },
      );
      await queryClient.cancelQueries({ queryKey: query.queryKey });
      queryClient.setQueryData(query.queryKey, answer);
      const next = destinationOf(answer);
      if (next.kind === 'placed') {
        await navigate(next.path);
        useCart.setState({ lines: [] });
      }
    } catch (failure) {
      const next = simulateFailureOf(failure);
      if (next.kind === 'error') {
        setNotice(next.message);
        return;
      }
      const { data } = await order.refetch();
      if (!data) return;
      const after = afterPayRefetch(outcome, data);
      if (after.emptyCart) useCart.setState({ lines: [] });
      setNotice(after.notice);
    } finally {
      setBusy(false);
    }
  };

  if (!order.data) return <OrderPending error={order.error} />;
  return (
    <PayView
      order={order.data}
      busy={busy}
      notice={notice}
      onSimulate={(outcome) => {
        void simulate(outcome);
      }}
    />
  );
}
