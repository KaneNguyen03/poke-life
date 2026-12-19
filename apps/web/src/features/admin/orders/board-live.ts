import {
  ORDER_UPDATED,
  orderSchema,
  orderUpdatedSchema,
  transitionBodySchema,
  type OrderStatusView,
  type OrderView,
} from '@poke-life/contracts';
import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { ApiError } from '../../../shared/api/api-error.js';
import type { ApiClient } from '../../../shared/api/client.js';
import type { MessageKey } from '../../../shared/i18n/messages.js';
import { subscribe } from '../../../shared/realtime/realtime.js';
import { errorMessageKey } from '../../auth/error-message.js';
import { retryOnlyServerErrors } from '../../orders/OrderPlacedPage.js';

export const BOARD_COLUMNS = [
  'PLACED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
] as const satisfies readonly OrderStatusView[];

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

const MOVED_MEANWHILE: ReadonlySet<string> = new Set([
  'ORDER_INVALID_TRANSITION',
  'ORDER_CONFLICT',
]);

export function moveFailureKey(error: unknown): MessageKey {
  return error instanceof ApiError && MOVED_MEANWHILE.has(error.code)
    ? 'admin.orders.movedMeanwhile'
    : errorMessageKey(error);
}

export interface BoardState {
  moving: readonly string[];
  failures: Readonly<Record<string, MessageKey | undefined>>;
  focus: string | null;
  socketDown: boolean;
}

export type Move = (order: OrderView, to: OrderStatusView, reason?: string) => Promise<void>;

export function createBoard(client: ApiClient, queryClient: QueryClient, viewer: string) {
  const { queryKey } = boardQuery(client, viewer);
  const listeners = new Set<() => void>();
  let state: BoardState = { moving: [], failures: {}, focus: null, socketDown: false };
  const set = (change: Partial<BoardState>) => {
    state = { ...state, ...change };
    for (const listener of listeners) listener();
  };
  const fetchAgain = () =>
    queryClient.cancelQueries({ queryKey }).then(() => queryClient.invalidateQueries({ queryKey }));
  const move: Move = async (order, to, reason) => {
    if (state.moving.includes(order.id)) return;
    set({
      moving: [...state.moving, order.id],
      failures: { ...state.failures, [order.id]: undefined },
    });
    let failure: MessageKey | undefined;
    try {
      await client.request(
        `/admin/orders/${encodeURIComponent(order.id)}/transition`,
        orderSchema,
        {
          method: 'POST',
          body: JSON.stringify(transitionBodySchema.parse({ to, reason })),
        },
      );
    } catch (error) {
      failure = moveFailureKey(error);
    }
    await fetchAgain();
    set({
      moving: state.moving.filter((id) => id !== order.id),
      failures: { ...state.failures, [order.id]: failure },
      focus: failure ? state.focus : order.id,
    });
  };
  return {
    getState: () => state,
    listen: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    follow: () =>
      subscribe(client, ORDER_UPDATED, orderUpdatedSchema, {
        onEvent: () => {
          void fetchAgain();
        },
        onConnect: () => {
          void fetchAgain().then(() => {
            set({ socketDown: false });
          });
        },
        onDisconnect: () => {
          set({ socketDown: true });
        },
      }),
    move,
    isStale: () => queryClient.getQueryState(queryKey)?.status === 'error' || state.socketDown,
    focused: () => {
      set({ focus: null });
    },
  };
}
