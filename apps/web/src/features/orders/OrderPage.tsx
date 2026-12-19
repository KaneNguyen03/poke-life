import { orderSchema, type OrderView } from '@poke-life/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { clientFor } from '../../shared/api/browser.js';
import { formatKcal, formatVnd } from '../../shared/i18n/format.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import { cardClass, panelClass, priceClass, statusBadgeClass } from '../../shared/ui/classes.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { StatusTimeline, useArrivedEvent } from '../../shared/ui/StatusTimeline.js';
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
import {
  ERROR_LINE,
  isOrderMissing,
  OrderPending,
  orderQuery,
  viewerOf,
} from './OrderPlacedPage.js';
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
    <div className="mt-4.5 flex flex-col items-start gap-2">
      {shown && state.step === 'idle' ? (
        <button
          type="button"
          data-action="cancel"
          className={`${buttonClass('danger-quiet')} w-full before:size-4 md:w-auto`}
          onClick={onAsk}
        >
          {t('order.cancel')}
        </button>
      ) : null}
      {shown && state.step !== 'idle' ? (
        <div role="group" aria-labelledby={askId} className="flex flex-wrap items-center gap-3">
          <p id={askId}>{t('order.cancelAsk')}</p>
          <button
            type="button"
            data-action="confirm-cancel"
            className={buttonClass('danger-quiet')}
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
        <p role="alert" data-testid="cancel-notice" className={ERROR_LINE}>
          {t(state.notice)}
        </p>
      ) : null}
    </div>
  );
}

const SUMMARY_PANEL = `${cardClass()} px-5 py-5.5 lg:p-7`;
const AMOUNT = 'pl-4 text-right whitespace-nowrap tabular-nums';
const TOTAL_ROW = 'mt-1 border-t border-line pt-3';

function Detail({ term, field, children }: { term: string; field: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-muted">{term}</dt>
      <dd data-field={field} className="mt-0.75 break-words">
        {children}
      </dd>
    </div>
  );
}

export function OrderDetail({ order, cancel }: { order: OrderView; cancel: CancelControls }) {
  const { t, locale } = useI18n();
  const arrived = useArrivedEvent(order.events);
  const [loadedStatus] = useState(order.status);
  return (
    <section
      data-testid="order"
      data-order-id={order.id}
      data-status={order.status}
      className="-mt-3 flex flex-col wrap-break-word lg:mt-2"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <h1 className="text-3xl lg:text-4xl">
          {t('order.title', { number: String(order.number) })}
        </h1>
        <span
          data-field="status"
          className={`${statusBadgeClass(order.status, { wrap: true })} min-h-8.5 before:size-4`}
        >
          {t(`order.status.${order.status}`)}
        </span>
        {order.status === 'AWAITING_PAYMENT' ? (
          <Link className={buttonClass()} to={`/pay/${order.id}`}>
            {t('orderPlaced.toPay')}
          </Link>
        ) : null}
      </div>
      <p aria-live="polite" className="sr-only">
        {order.status === loadedStatus ? '' : t(`order.status.${order.status}`)}
      </p>
      <CancelControl status={order.status} {...cancel} />
      <div className="mt-7 grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
        <section className={SUMMARY_PANEL}>
          <h2 className="text-xl">{t('order.timeline')}</h2>
          <div className="mt-3.5">
            <StatusTimeline events={order.events} arrived={arrived} />
          </div>
        </section>
        <section className={`${SUMMARY_PANEL} lg:col-start-2 lg:row-span-2 lg:row-start-1`}>
          <h2 className="text-xl">{t('order.items')}</h2>
          <ul className="mt-2.5">
            {order.lines.map((line) => (
              <li
                key={line.id}
                className="flex items-baseline justify-between gap-4 border-b border-line py-3"
              >
                <span data-field="line" className="min-w-0">
                  {localName(line, locale)} × {line.quantity}
                </span>
                <span className="whitespace-nowrap tabular-nums">
                  {formatVnd(line.unitPriceVnd * line.quantity, locale)}
                </span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-y-2">
            <dt className="text-muted">{t('cart.subtotal')}</dt>
            <dd data-field="subtotal" className={AMOUNT}>
              {formatVnd(order.subtotalVnd, locale)}
            </dd>
            <dt className="text-muted">{t('checkout.deliveryFee')}</dt>
            <dd data-field="delivery" className={AMOUNT}>
              {formatVnd(order.deliveryFeeVnd, locale)}
            </dd>
            <dt className={`${TOTAL_ROW} font-display text-xl font-semibold`}>
              {t('checkout.total')}
            </dt>
            <dd data-field="total" className={`${TOTAL_ROW} pl-4 text-right ${priceClass()}`}>
              {formatVnd(order.totalVnd, locale)}
            </dd>
            <dt className="text-muted">{t('checkout.kcal')}</dt>
            <dd data-field="kcal" className={AMOUNT}>
              {formatKcal(order.totalKcal, locale)}
            </dd>
          </dl>
        </section>
        <dl
          className={`${panelClass} grid gap-x-6 gap-y-4 px-5 py-5.5 sm:grid-cols-2 lg:gap-y-5 lg:p-7`}
        >
          <Detail term={t('checkout.payment')} field="payment">
            {t(`payment.${order.paymentMethod}`)}
          </Detail>
          <Detail term={t('order.paymentStatus')} field="payment-status">
            {t(`order.paymentStatus.${order.paymentStatus}`)}
          </Detail>
          <Detail term={t('checkout.name')} field="contact-name">
            {order.contactName}
          </Detail>
          <Detail term={t('checkout.phone')} field="phone">
            {order.phone}
          </Detail>
          <Detail term={t('checkout.address')} field="address">
            {order.address}
          </Detail>
          {order.note ? (
            <Detail term={t('order.note')} field="note">
              {order.note}
            </Detail>
          ) : null}
        </dl>
      </div>
    </section>
  );
}

const LOADING_ORDER = 'max-lg:min-h-svh';

export function OrderScreen({
  order,
  error,
  cancel,
}: {
  order: OrderView | undefined;
  error: unknown;
  cancel: CancelControls;
}) {
  if (!order || isOrderMissing(error))
    return (
      <div className={error ? undefined : LOADING_ORDER}>
        <OrderPending error={error} />
      </div>
    );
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
  const { t } = useI18n();
  const { orderId = '' } = useParams();
  const session = useSession(clientFor('customer'));
  if (session.status === 'signed-out')
    return (
      <section className="flex flex-col gap-6 wrap-break-word">
        <h1>{t('orders.title')}</h1>
        <SignInFirst session={session} intro="orders.signInIntro" />
      </section>
    );
  if (session.status === 'unknown')
    return (
      <section className={`${LOADING_ORDER} flex flex-col gap-4`}>
        <h1>{t('order.heading')}</h1>
        <SignInFirst session={session} intro="orders.signInIntro" />
      </section>
    );
  const viewer = viewerOf(session);
  return <OrderFlow key={`${viewer}:${orderId}`} viewer={viewer} orderId={orderId} />;
}
