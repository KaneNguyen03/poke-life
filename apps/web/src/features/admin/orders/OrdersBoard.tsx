import type { OrderStatusView, OrderView } from '@poke-life/contracts';
import { ORDER_TRANSITIONS } from '@poke-life/domain';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from 'react';
import { clientFor } from '../../../shared/api/browser.js';
import { formatDateTime, formatVnd } from '../../../shared/i18n/format.js';
import { useI18n } from '../../../shared/i18n/i18n.js';
import type { MessageKey } from '../../../shared/i18n/messages.js';
import { cardClass, priceClass, statusBadgeClass } from '../../../shared/ui/classes.js';
import { buttonClass, Field } from '../../../shared/ui/Field.js';
import { formText } from '../../auth/AuthForm.js';
import { errorMessageKey } from '../../auth/error-message.js';
import { useSession } from '../../auth/session.js';
import { localName } from '../../bowl-builder/violations.js';
import { ERROR_LINE, viewerOf } from '../../orders/OrderPlacedPage.js';
import {
  BOARD_COLUMNS,
  boardQuery,
  createBoard,
  type BoardState,
  type Move,
} from './board-live.js';

const MOVE_LABELS: Partial<Record<OrderStatusView, MessageKey>> = {
  PREPARING: 'admin.orders.startPreparing',
  OUT_FOR_DELIVERY: 'admin.orders.sendOut',
  DELIVERED: 'admin.orders.markDelivered',
  CANCELLED: 'admin.orders.cancel',
};

export interface AdminMove {
  to: OrderStatusView;
  label: MessageKey;
  needsReason: boolean;
}

export function adminMoves(status: OrderStatusView): AdminMove[] {
  return ORDER_TRANSITIONS.flatMap(({ from, to, actors, reasonRequired }) => {
    const label = MOVE_LABELS[to];
    return from === status && actors.includes('admin') && label
      ? [{ to, label, needsReason: reasonRequired }]
      : [];
  });
}

export function reasonFrom(form: FormData): string | null {
  return formText(form, 'reason').trim() || null;
}

const DIALOG =
  'm-auto w-[calc(100%-2rem)] max-w-(--container-prose) rounded-xl bg-surface p-6 text-ink shadow-(--shadow-lg) backdrop:bg-canvas/80';

function ReasonDialog({
  order,
  required,
  dialog,
  onConfirm,
}: {
  order: OrderView;
  required: boolean;
  dialog: RefObject<HTMLDialogElement | null>;
  onConfirm: (reason: string | undefined) => void;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const [missing, setMissing] = useState(false);
  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className={DIALOG}
      onClose={() => {
        setMissing(false);
      }}
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const reason = reasonFrom(new FormData(form));
          const field = form.elements.namedItem('reason');
          if (reason === null && required) {
            setMissing(true);
            if (field instanceof HTMLInputElement) field.focus();
            return;
          }
          form.reset();
          dialog.current?.close();
          onConfirm(reason ?? undefined);
        }}
      >
        <h2 id={titleId} className="text-xl">
          {t('admin.orders.cancelTitle', { number: String(order.number) })}
        </h2>
        <Field
          label={t(required ? 'admin.orders.reason' : 'admin.orders.reasonOptional')}
          name="reason"
          required={required}
          maxLength={500}
          {...(missing ? { error: t('admin.orders.reasonMissing') } : {})}
        />
        <div className="flex flex-wrap gap-3">
          <button type="submit" className={`${buttonClass('danger-quiet')} max-[400px]:w-full`}>
            {t('order.cancel')}
          </button>
          <button
            type="button"
            className={`${buttonClass('quiet')} max-[400px]:w-full`}
            onClick={() => {
              dialog.current?.close();
            }}
          >
            {t('order.cancelNo')}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function BoardCard({
  order,
  moving,
  failure,
  focus,
  onMove,
  onFocused,
}: {
  order: OrderView;
  moving: boolean;
  failure: MessageKey | undefined;
  focus: boolean;
  onMove: Move;
  onFocused: () => void;
}) {
  const { t, locale } = useI18n();
  const numberId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!focus) return;
    heading.current?.focus();
    onFocused();
  }, [focus, onFocused]);
  const moves = adminMoves(order.status);
  const cancel = moves.find((move) => move.to === 'CANCELLED');
  return (
    <li
      data-order-id={order.id}
      data-status={order.status}
      className={`${cardClass()} flex flex-col gap-3 p-4`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col">
          <h4
            ref={heading}
            id={numberId}
            tabIndex={-1}
            className="font-display text-xl font-semibold tabular-nums"
          >
            #{order.number}
          </h4>
          <time dateTime={order.createdAt} className="text-sm text-muted">
            {formatDateTime(order.createdAt, locale)}
          </time>
        </div>
        <span
          data-field="status"
          className={`${statusBadgeClass(order.status, { wrap: true })} wrap-anywhere`}
        >
          {t(`order.status.${order.status}`)}
        </span>
      </div>
      <ul className="text-sm">
        {order.lines.map((line) => (
          <li key={line.id}>
            {localName(line, locale)} × {line.quantity}
          </li>
        ))}
      </ul>
      <p className={priceClass('lg')}>{formatVnd(order.totalVnd, locale)}</p>
      {moves.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {moves.map((move) => (
            <button
              key={move.to}
              type="button"
              aria-describedby={numberId}
              aria-haspopup={move === cancel ? 'dialog' : undefined}
              disabled={moving}
              className={`${buttonClass(move.to === 'CANCELLED' ? 'danger-quiet' : 'quiet')} wrap-anywhere`}
              onClick={() => {
                if (move === cancel) dialog.current?.showModal();
                else void onMove(order, move.to);
              }}
            >
              {t(move.label)}
            </button>
          ))}
        </div>
      ) : null}
      {failure ? (
        <p role="alert" className={ERROR_LINE}>
          {t(failure)}
        </p>
      ) : null}
      {cancel ? (
        <ReasonDialog
          order={order}
          required={cancel.needsReason}
          dialog={dialog}
          onConfirm={(reason) => {
            void onMove(order, cancel.to, reason);
          }}
        />
      ) : null}
    </li>
  );
}

export function BoardView({
  board,
  error,
  stale,
  state,
  onMove,
  onFocused,
}: {
  board: readonly (readonly OrderView[])[] | undefined;
  error: unknown;
  stale: boolean;
  state: Pick<BoardState, 'moving' | 'failures' | 'focus'>;
  onMove: Move;
  onFocused: () => void;
}) {
  const { t } = useI18n();
  if (!board)
    return error ? (
      <p role="alert" className={ERROR_LINE}>
        {t(errorMessageKey(error))}
      </p>
    ) : (
      <p role="status" className="text-muted">
        {t('admin.orders.loading')}
      </p>
    );
  return (
    <>
      {stale ? (
        <p role="alert" className={ERROR_LINE}>
          {t('admin.orders.stale')}
        </p>
      ) : null}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {BOARD_COLUMNS.map((status, column) => {
          const orders = board[column] ?? [];
          return (
            <section key={status} data-status={status} className="flex flex-col gap-3">
              <h3 className="text-lg font-semibold">{t(`order.status.${status}`)}</h3>
              {orders.length === 0 ? (
                <p className="text-sm text-muted">{t('admin.orders.none')}</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {orders.map((order) => (
                    <BoardCard
                      key={order.id}
                      order={order}
                      moving={state.moving.includes(order.id)}
                      failure={state.failures[order.id]}
                      focus={state.focus === order.id}
                      onMove={onMove}
                      onFocused={onFocused}
                    />
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}

export function OrdersBoard() {
  const { t } = useI18n();
  const admin = clientFor('admin');
  const viewer = viewerOf(useSession(admin));
  const queryClient = useQueryClient();
  const live = useMemo(() => createBoard(admin, queryClient, viewer), [admin, queryClient, viewer]);
  const state = useSyncExternalStore(live.listen, live.getState, live.getState);
  const orders = useQuery(boardQuery(admin, viewer));
  useEffect(() => live.follow(), [live]);
  return (
    <section className="flex flex-col gap-5 wrap-break-word">
      <h2 className="text-2xl">{t('admin.orders.title')}</h2>
      <BoardView
        board={orders.data}
        error={orders.error}
        stale={orders.isError || state.socketDown}
        state={state}
        onMove={live.move}
        onFocused={live.focused}
      />
    </section>
  );
}
