import { orderSchema, type OrderEventView, type OrderView } from '@poke-life/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useState } from 'react';
import { Link, useParams } from 'react-router';
import { clientFor } from '../../shared/api/browser.js';
import { formatDateTime, formatKcal, formatVnd } from '../../shared/i18n/format.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { useSession } from '../auth/session.js';
import { localName } from '../bowl-builder/violations.js';
import {
  afterRefetch,
  CANCEL_IDLE,
  cancelRefusalOf,
  orderMovedUnderneath,
  ownerCanCancel,
  type CancelState,
} from './order-cancel.js';
import { followOrder } from './order-live.js';
import { isOrderMissing, OrderPending, orderQuery, viewerOf } from './OrderPlacedPage.js';
import { SignInFirst } from './SignInFirst.js';

export interface CancelControls {
  state: CancelState;
  onAsk: () => void;
  onKeep: () => void;
  onConfirm: () => void;
}

function CancelControl({
  status,
  state,
  onAsk,
  onKeep,
  onConfirm,
}: CancelControls & {
  status: OrderView['status'];
}) {
  const { t } = useI18n();
  const askId = useId();
  const shown = ownerCanCancel(status) && !state.refused;
  const sending = state.step === 'sending';
  if (!shown && !state.notice) return null;
  return (
    <div className="flex flex-col items-start gap-2">
      {shown && state.step === 'idle' ? (
        <button type="button" data-action="cancel" className={buttonClass('quiet')} onClick={onAsk}>
          {t('order.cancel')}
        </button>
      ) : null}
      {shown && state.step !== 'idle' ? (
        <div role="group" aria-labelledby={askId} className="flex flex-wrap items-center gap-3">
          <p id={askId}>{t('order.cancelAsk')}</p>
          <button
            type="button"
            data-action="confirm-cancel"
            className={buttonClass()}
            disabled={sending}
            onClick={onConfirm}
          >
            {t(sending ? 'order.cancelling' : 'order.cancelYes')}
          </button>
          <button
            type="button"
            data-action="keep"
            className={buttonClass('quiet')}
            disabled={sending}
            autoFocus
            onClick={onKeep}
          >
            {t('order.cancelNo')}
          </button>
        </div>
      ) : null}
      {state.notice ? (
        <p role="alert" data-testid="cancel-notice" className="text-sm text-danger">
          {t(state.notice)}
        </p>
      ) : null}
    </div>
  );
}

export function oldestFirst(events: readonly OrderEventView[]): OrderEventView[] {
  return events.toSorted((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

function Timeline({ events }: { events: readonly OrderEventView[] }) {
  const { t, locale } = useI18n();
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">{t('order.timeline')}</h2>
      <ol data-testid="timeline" className="flex flex-col gap-2 border-l-2 border-line pl-4">
        {oldestFirst(events).map((event) => (
          <li key={`${event.at}:${event.to}`} data-status={event.to} className="flex flex-col">
            <span>
              <strong data-field="event-status">{t(`order.status.${event.to}`)}</strong>{' '}
              <span data-field="event-by">{t(`order.by.${event.by}`)}</span>
            </span>
            {event.reason ? (
              <span data-field="event-reason">{t('order.reason', { reason: event.reason })}</span>
            ) : null}
            <time data-field="event-at" dateTime={event.at} className="text-sm text-muted">
              {formatDateTime(event.at, locale)}
            </time>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function OrderDetail({ order, cancel }: { order: OrderView; cancel: CancelControls }) {
  const { t, locale } = useI18n();
  return (
    <section
      data-testid="order"
      data-order-id={order.id}
      data-status={order.status}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-semibold">
          {t('order.title', { number: String(order.number) })}
        </h1>
        <span data-field="status" className="rounded-full bg-surface-muted px-3 py-1 text-sm">
          {t(`order.status.${order.status}`)}
        </span>
        {order.status === 'AWAITING_PAYMENT' ? (
          <Link className={buttonClass()} to={`/pay/${order.id}`}>
            {t('orderPlaced.toPay')}
          </Link>
        ) : null}
      </div>
      <CancelControl status={order.status} {...cancel} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Timeline events={order.events} />
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{t('order.items')}</h2>
          <ul className="flex flex-col gap-1 text-sm">
            {order.lines.map((line) => (
              <li key={line.id} className="flex justify-between gap-3">
                <span data-field="line">
                  {localName(line, locale)} × {line.quantity}
                </span>
                <span>{formatVnd(line.unitPriceVnd * line.quantity, locale)}</span>
              </li>
            ))}
          </ul>
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
            <dt>{t('cart.subtotal')}</dt>
            <dd data-field="subtotal">{formatVnd(order.subtotalVnd, locale)}</dd>
            <dt>{t('checkout.deliveryFee')}</dt>
            <dd data-field="delivery">{formatVnd(order.deliveryFeeVnd, locale)}</dd>
            <dt className="font-semibold">{t('checkout.total')}</dt>
            <dd data-field="total" className="font-semibold">
              {formatVnd(order.totalVnd, locale)}
            </dd>
            <dt>{t('checkout.kcal')}</dt>
            <dd data-field="kcal">{formatKcal(order.totalKcal, locale)}</dd>
          </dl>
        </section>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted">{t('checkout.payment')}</dt>
          <dd data-field="payment">{t(`payment.${order.paymentMethod}`)}</dd>
          <dt className="text-muted">{t('order.paymentStatus')}</dt>
          <dd data-field="payment-status">{t(`order.paymentStatus.${order.paymentStatus}`)}</dd>
          <dt className="text-muted">{t('checkout.name')}</dt>
          <dd data-field="contact-name">{order.contactName}</dd>
          <dt className="text-muted">{t('checkout.phone')}</dt>
          <dd data-field="phone">{order.phone}</dd>
          <dt className="text-muted">{t('checkout.address')}</dt>
          <dd data-field="address">{order.address}</dd>
          {order.note ? (
            <>
              <dt className="text-muted">{t('order.note')}</dt>
              <dd data-field="note">{order.note}</dd>
            </>
          ) : null}
        </dl>
      </div>
    </section>
  );
}

export function OrderScreen({
  order,
  error,
  cancel,
}: {
  order: OrderView | undefined;
  error: unknown;
  cancel: CancelControls;
}) {
  if (!order || isOrderMissing(error)) return <OrderPending error={error} />;
  return <OrderDetail order={order} cancel={cancel} />;
}

function OrderFlow({ viewer, orderId }: { viewer: string; orderId: string }) {
  const customer = clientFor('customer');
  const query = orderQuery(customer, viewer, orderId);
  const order = useQuery(query);
  const queryClient = useQueryClient();
  const [cancel, setCancel] = useState(CANCEL_IDLE);
  useEffect(
    () => followOrder(customer, queryClient, viewer, orderId),
    [customer, queryClient, viewer, orderId],
  );

  const confirm = async () => {
    setCancel({ ...CANCEL_IDLE, step: 'sending' });
    try {
      const answer = await customer.request(
        `/orders/${encodeURIComponent(orderId)}/cancel`,
        orderSchema,
        { method: 'POST' },
      );
      await queryClient.cancelQueries({ queryKey: query.queryKey });
      queryClient.setQueryData(query.queryKey, answer);
      setCancel(CANCEL_IDLE);
    } catch (failure) {
      const refusal = cancelRefusalOf(failure);
      setCancel(refusal);
      if (!orderMovedUnderneath(failure)) return;
      const fetched = await order.refetch();
      if (fetched.isSuccess)
        setCancel((current) => afterRefetch(current, refusal, fetched.data.status));
    }
  };

  return (
    <OrderScreen
      order={order.data}
      error={order.error}
      cancel={{
        state: cancel,
        onAsk: () => {
          setCancel({ ...CANCEL_IDLE, step: 'asking' });
        },
        onKeep: () => {
          setCancel(CANCEL_IDLE);
        },
        onConfirm: () => {
          void confirm();
        },
      }}
    />
  );
}

export function OrderPage() {
  const { orderId = '' } = useParams();
  const session = useSession(clientFor('customer'));
  if (session.status !== 'signed-in')
    return <SignInFirst session={session} intro="orders.signInIntro" />;
  const viewer = viewerOf(session);
  return <OrderFlow key={`${viewer}:${orderId}`} viewer={viewer} orderId={orderId} />;
}
