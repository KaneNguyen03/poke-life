import {
  ORDER_UPDATED,
  orderSchema,
  orderUpdatedSchema,
  transitionBodySchema,
  type OrderStatusView,
  type OrderView,
} from '@poke-life/contracts';
import { ORDER_TRANSITIONS } from '@poke-life/domain';
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { clientFor } from '../../../shared/api/browser.js';
import type { ApiClient } from '../../../shared/api/client.js';
import { formatDateTime, formatVnd } from '../../../shared/i18n/format.js';
import { useI18n } from '../../../shared/i18n/i18n.js';
import type { MessageKey } from '../../../shared/i18n/messages.js';
import { subscribe } from '../../../shared/realtime/realtime.js';
import { cardClass, priceClass, statusBadgeClass } from '../../../shared/ui/classes.js';
import { buttonClass, Field } from '../../../shared/ui/Field.js';
import { formText } from '../../auth/AuthForm.js';
import { errorMessageKey } from '../../auth/error-message.js';
import { useSession } from '../../auth/session.js';
import { localName } from '../../bowl-builder/violations.js';
import { ERROR_LINE, retryOnlyServerErrors, viewerOf } from '../../orders/OrderPlacedPage.js';

export const BOARD_COLUMNS = [
  'PLACED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
] as const satisfies readonly OrderStatusView[];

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

export const boardQuery = (client: Pick<ApiClient, 'request'>, viewer: string) =>
  queryOptions({
    queryKey: ['admin-orders', viewer],
    queryFn: () =>
      Promise.all(
        BOARD_COLUMNS.map((status) =>
          client.request(`/admin/orders?status=${status}`, orderSchema.array()),
        ),
      ),
    retry: retryOnlyServerErrors,
  });

export type Move = (order: OrderView, to: OrderStatusView, reason?: string) => Promise<void>;

export function reasonFrom(form: FormData): string | null {
  return formText(form, 'reason').trim() || null;
}

const DIALOG =
  'm-auto w-[calc(100%-2rem)] max-w-(--container-prose) rounded-xl bg-surface p-6 text-ink shadow-(--shadow-lg) backdrop:bg-canvas/80';

function ReasonDialog({
  order,
  dialog,
  onConfirm,
}: {
  order: OrderView;
  dialog: RefObject<HTMLDialogElement | null>;
  onConfirm: (reason: string) => void;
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
          if (reason === null) {
            setMissing(true);
            if (field instanceof HTMLInputElement) field.focus();
            return;
          }
          form.reset();
          dialog.current?.close();
          onConfirm(reason);
        }}
      >
        <h2 id={titleId} className="text-xl">
          {t('admin.orders.cancelTitle', { number: String(order.number) })}
        </h2>
        <Field
          label={t('admin.orders.reason')}
          name="reason"
          required
          maxLength={500}
          {...(missing ? { error: t('admin.orders.reasonMissing') } : {})}
        />
        <div className="flex flex-wrap gap-3">
          <button type="submit" className={buttonClass('danger-quiet')}>
            {t('order.cancel')}
          </button>
          <button
            type="button"
            className={buttonClass('quiet')}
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

function BoardCard({ order, onMove }: { order: OrderView; onMove: Move }) {
  const { t, locale } = useI18n();
  const numberId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<MessageKey | null>(null);
  const moves = adminMoves(order.status);
  const reasoned = moves.find((move) => move.needsReason);
  const run = async (to: OrderStatusView, reason?: string) => {
    setBusy(true);
    setFailure(null);
    try {
      await onMove(order, to, reason);
    } catch (error) {
      setFailure(errorMessageKey(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <li
      data-order-id={order.id}
      data-status={order.status}
      className={`${cardClass()} flex flex-col gap-3 p-4`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col">
          <h4 id={numberId} className="font-display text-xl font-semibold tabular-nums">
            #{order.number}
          </h4>
          <time dateTime={order.createdAt} className="text-sm text-muted">
            {formatDateTime(order.createdAt, locale)}
          </time>
        </div>
        <span data-field="status" className={statusBadgeClass(order.status, { wrap: true })}>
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
              aria-haspopup={move.needsReason ? 'dialog' : undefined}
              disabled={busy}
              className={buttonClass(move.to === 'CANCELLED' ? 'danger-quiet' : 'quiet')}
              onClick={() => {
                if (move.needsReason) dialog.current?.showModal();
                else void run(move.to);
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
      {reasoned ? (
        <ReasonDialog
          order={order}
          dialog={dialog}
          onConfirm={(reason) => {
            void run(reasoned.to, reason);
          }}
        />
      ) : null}
    </li>
  );
}

export function BoardView({
  board,
  error,
  onMove,
}: {
  board: readonly (readonly OrderView[])[] | undefined;
  error: unknown;
  onMove: Move;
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
                  <BoardCard key={order.id} order={order} onMove={onMove} />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

export function OrdersBoard() {
  const { t } = useI18n();
  const admin = clientFor('admin');
  const viewer = viewerOf(useSession(admin));
  const query = boardQuery(admin, viewer);
  const board = useQuery(query);
  const queryClient = useQueryClient();
  useEffect(() => {
    const fetchAgain = () => {
      void queryClient.invalidateQueries({ queryKey: boardQuery(admin, viewer).queryKey });
    };
    return subscribe(admin, ORDER_UPDATED, orderUpdatedSchema, {
      onEvent: fetchAgain,
      onConnect: fetchAgain,
    });
  }, [admin, queryClient, viewer]);

  const move: Move = async (order, to, reason) => {
    try {
      await admin.request(`/admin/orders/${encodeURIComponent(order.id)}/transition`, orderSchema, {
        method: 'POST',
        body: JSON.stringify(transitionBodySchema.parse({ to, reason })),
      });
    } finally {
      await queryClient.invalidateQueries({ queryKey: query.queryKey });
    }
  };

  return (
    <section className="flex flex-col gap-5 wrap-break-word">
      <h2 className="text-2xl">{t('admin.orders.title')}</h2>
      <BoardView board={board.data} error={board.error} onMove={move} />
    </section>
  );
}
